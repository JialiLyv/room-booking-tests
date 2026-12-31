# Exploratory Testing Session

**App:** Room Booking  
**Date:** 31 Dec 2026  
**Duration:** About 90 minutes  

## What I did

I started by testing the app through the API with `curl` and the web UI in a browser. When I found something suspicious, I looked at the source to understand the root cause. I went through the booking form field by field and asked myself "what would happen if I put something weird in here?"

Found 4 bugs. Fixed 2 of them, filed all of them as GitHub Issues.

## Areas I tested

### 1. Usernames with extra spaces

**Why I thought of it:** Registration doesn't have any visible rules about whitespace. What if someone types a space at the end by accident?

**What I tried:**
- Registered `jolie` → worked
- Registered `jolie ` (with a trailing space) → also worked, created a second account

**Bug:** Two accounts with almost the same name, one invisible space apart. The person who registered as `jolie ` would have to type that exact space every time they log in. → [Issue #3](https://github.com/JialiLyv/room-booking-tests/issues/3), fixed.

### 2. Blank and weird usernames

**Why:** If trailing spaces are a problem, what about empty strings or just spaces?

**What I tried:**
- Empty string `""` → 400, correctly rejected
- Just spaces `"   "` → 400, correctly rejected
- Very long name (128 chars) → accepted, seems fine
- `<script>alert(1)</script>` → stored as text, displayed safely, no XSS

**Result:** All good here.

### 3. Booking in the past

**Why:** The form lets you pick any date. What if I pick today but choose a time that's already gone?

**What I tried:**
- Yesterday's date → 400 "Date is in the past" (correct)
- Today, start time 2 hours ago → 201 Created (bug!)
- Tomorrow → 201 (correct)

**Bug:** The server only checks the date, not the time. You can book a room at 8am when it's already 3pm. → [Issue #2](https://github.com/JialiLyv/room-booking-tests/issues/2), still open.

### 4. Timezone confusion

**Why:** While testing bug #3 (past-time booking), I noticed the error message said "Date is in the past" but only triggered for yesterday, not for earlier today. That made me wonder — what counts as "today"? If the server uses UTC and I'm in Sydney (UTC+11), we'd disagree on the date for 11 hours.

**What I found:** At midnight in Sydney, UTC is still the previous day. So a Sydney user could book a room for a date that's already yesterday for them, because the server thinks it's still "today."

The gap is up to 13 hours for someone in New Zealand during daylight saving (NZDT is UTC+13). More than half the working day where the server and user disagree on what date it is.

**Bug:** → [Issue #5](https://github.com/JialiLyv/room-booking-tests/issues/5), still open.

### 5. Booking list order

**Why:** I booked 10:00 first, then 09:00. Looked at "My bookings" and they were in the order I created them, not by time. That felt wrong.

**Bug:** Bookings returned in insertion order instead of chronological. → [Issue #4](https://github.com/JialiLyv/room-booking-tests/issues/4), fixed.

### 6. Attendees: zero, negative, fractional

**Why:** Number fields are always worth testing at the boundaries.

**What I tried:**
- `0` → 400 (correct)
- `-1` → 400 (correct)
- `2.5` → 400, integer check catches it
- `5` in a room that holds 4 → 400 "Room holds 4 people"
- `4` (exactly at capacity) → 201

**Result:** All handled correctly.

### 7. Cross-user isolation

**Why:** Basic security — can user A see or mess with user B's bookings?

**What I tried:**
- User A books a room → User B lists bookings → empty (correct, can't see A's)
- User B tries to cancel A's booking → 403 (correct)
- After the 403, A's booking is still there (confirmed)
- No auth token at all → 401 on all three endpoints (GET, POST, DELETE)

**Result:** Isolation works properly.

## Summary

| Bug | Severity | Status |
|-----|----------|--------|
| Trailing space creates duplicate username | Medium | Fixed |
| Bookings not sorted by time | Low | Fixed |
| Can book past time slots on today's date | Low | Open |
| UTC date check vs user's local timezone | Medium | Open |

## What I'd look at next

- **Race condition:** Two people booking the last slot at the exact same time. The server uses an in-memory Map with no locking.
- **Session lifetime:** Tokens never expire. What happens if the server restarts? (Everything's in memory, so all sessions and bookings are gone.)
- **Room capacity validation:** The test API lets you create rooms with any capacity. What about 0 or -1?
- **Midnight-spanning bookings:** Can you book 23:00–01:00? The time regex and "end after start" rule should block it, but worth confirming.
