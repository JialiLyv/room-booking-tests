import { test, expect, dayFromToday } from '../fixtures/test';

const tomorrow = dayFromToday(1);

test.describe('Booking a room', () => {
  test('new user sees an empty list', async ({ bookingPage }) => {
    await expect(bookingPage.emptyText).toBeVisible();
  });

  test('booking appears in My bookings', async ({ bookingPage, room }) => {
    await bookingPage.book({ roomId: room.id, date: tomorrow, start: '09:00', end: '10:00', attendees: 2 });
    await expect(bookingPage.bookings).toHaveCount(1);
    await expect(bookingPage.bookings.first()).toContainText(`${room.name}, ${tomorrow}, 09:00–10:00, 2 people`);
  });

  test('cancelled booking is removed and frees the slot', async ({ bookingPage, room }) => {
    const slot = { roomId: room.id, date: tomorrow, start: '09:00', end: '10:00', attendees: 2 };
    await bookingPage.book(slot);
    await expect(bookingPage.bookings).toHaveCount(1);
    await bookingPage.cancelFirst();
    await expect(bookingPage.bookings).toHaveCount(0);
    await bookingPage.book(slot);
    await expect(bookingPage.bookings).toHaveCount(1);
  });

  test('overlapping booking is refused', async ({ bookingPage, room }) => {
    await bookingPage.book({ roomId: room.id, date: tomorrow, start: '09:00', end: '10:00', attendees: 2 });
    await expect(bookingPage.bookings).toHaveCount(1);
    await bookingPage.book({ roomId: room.id, date: tomorrow, start: '09:30', end: '10:30', attendees: 2 });
    await expect(bookingPage.error).toHaveText('Room is already booked at that time');
    await expect(bookingPage.bookings).toHaveCount(1);
  });

  test('room dropdown shows capacity', async ({ page, bookingPage, room }) => {
    await page.getByLabel('Room').selectOption(room.id);
    const option = page.getByRole('combobox', { name: 'Room' }).getByRole('option', { selected: true });
    await expect(option).toContainText(`up to ${room.capacity}`);
  });

  test('multiple bookings are all visible', async ({ bookingPage, room }) => {
    await bookingPage.book({ roomId: room.id, date: tomorrow, start: '09:00', end: '10:00', attendees: 2 });
    await expect(bookingPage.bookings).toHaveCount(1);
    await bookingPage.book({ roomId: room.id, date: tomorrow, start: '10:00', end: '11:00', attendees: 1 });
    await expect(bookingPage.bookings).toHaveCount(2);
    await expect(bookingPage.bookings.nth(0)).toContainText('09:00');
    await expect(bookingPage.bookings.nth(1)).toContainText('10:00');
  });

  const invalid = [
    { name: 'end before start', change: { start: '10:00', end: '09:00' }, error: 'End must be after start' },
    { name: 'too many people', change: { attendees: 5 }, error: 'Room holds 4 people' },
    { name: 'past date', change: { date: dayFromToday(-1) }, error: 'Date is in the past' },
    { name: 'outside opening hours', change: { start: '07:00', end: '08:00' }, error: 'Rooms are open 08:00 to 18:00' },
  ];
  for (const { name, change, error } of invalid) {
    test(`shows an error for ${name}`, async ({ bookingPage, room }) => {
      await bookingPage.book({ roomId: room.id, date: tomorrow, start: '09:00', end: '10:00', attendees: 2, ...change });
      await expect(bookingPage.error).toHaveText(error);
      await expect(bookingPage.bookings).toHaveCount(0);
    });
  }
});
