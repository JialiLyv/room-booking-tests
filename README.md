# Room Booking: Test Automation Framework

[![Tests](https://github.com/JialiLyv/room-booking-tests/actions/workflows/tests.yml/badge.svg)](https://github.com/JialiLyv/room-booking-tests/actions/workflows/tests.yml)

Automated web and API tests for a small room-booking app, run by GitHub Actions on every pull request.

![App screenshot](app-screenshot.png)

| Folder | What it holds |
|---|---|
| `app/` | The app under test: a small Node.js server and web page, no dependencies |
| `web-tests/` | Playwright + TypeScript, with page objects and fixtures |
| `api-tests/` | C# / .NET 10 + NUnit, using HttpClient |

## Run it

You need Node.js 22 and the .NET 10 SDK.

```bash
# Web tests (starts the app for you)
cd web-tests
npm ci
npx playwright install chromium
npm test

# API tests: start the app in one terminal, from the project root...
# macOS / Linux
ENABLE_TEST_API=1 node app/server.js
# Windows PowerShell
$env:ENABLE_TEST_API=1; node app/server.js

# ...then run the tests in another
dotnet test api-tests
```

## Test breakdown

### Web tests (14 · Playwright + TypeScript)

| Area | Tests | What they check |
|---|---|---|
| Sign in | 4 | Valid login, wrong password, session persistence, sign out |
| Booking | 6 | Empty list, create booking, cancel and rebook, overlap rejected, room capacity in dropdown, multiple bookings visible |
| Validation UI | 4 | End before start, too many people, past date, outside opening hours — each shows the right error message |

### API tests (36 · C# / .NET 10 + NUnit)

| Area | Tests | What they check |
|---|---|---|
| Auth | 11 | Wrong password, password length boundary (7/8 chars), duplicate username, blank/whitespace username (empty + spaces), nonexistent user, whitespace-trimmed username is duplicate, unauthenticated booking/cancel/list |
| Booking rules | 5+6+4+2+1 | Opening hours boundary (5), capacity boundary (4), overlap with edge-touching (6), bad dates (2), invalid time format (1) |
| Booking lifecycle | 5 | Save and retrieve, cancel removes it, cancel frees the slot, same time in different rooms, returned in chronological order |
| Isolation | 2 | User can't see another's bookings, user can't cancel another's booking (booking survives) |

## Design choices

- **Rules are tested at the API level.** Opening hours, capacity and overlapping times are checked there on both sides of each limit, because API tests are faster and more stable. Web tests cover the main user flows and error messages.
- **Every test makes its own user and room.** Tests can run in parallel and in any order. The room comes from a test-only endpoint that is off unless `ENABLE_TEST_API=1`.
- **No fixed waits.** Web tests use role and label locators with retrying assertions.

## Not covered

Mobile, performance, and browsers other than Chromium.
