import { test as base, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { LoginPage } from '../pages/LoginPage';
import { BookingPage } from '../pages/BookingPage';

type User = { username: string; password: string };
type Room = { id: string; name: string; capacity: number };
type Fixtures = { user: User; room: Room; loginPage: LoginPage; bookingPage: BookingPage };

// Every test gets its own user and its own room, so tests can run in parallel in any order.
export const test = base.extend<Fixtures>({
  user: async ({ request }, use) => {
    const user = { username: `user-${randomUUID()}`, password: 'Passw0rd!' };
    expect((await request.post('/api/users', { data: user })).status()).toBe(201);
    await use(user);
  },
  room: async ({ request }, use) => {
    const res = await request.post('/api/test/rooms', { data: { name: `Room ${randomUUID().slice(0, 8)}`, capacity: 4 } });
    expect(res.status()).toBe(201);
    await use(await res.json());
  },
  loginPage: async ({ page }, use) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await use(loginPage);
  },
  // Already signed in. Depends on `room` so the room exists before the page loads the list.
  bookingPage: async ({ page, loginPage, user, room }, use) => {
    await loginPage.signIn(user.username, user.password);
    const bookingPage = new BookingPage(page);
    await expect(bookingPage.heading).toBeVisible();
    await use(bookingPage);
  },
});

export { expect };

/** YYYY-MM-DD, counted from today in UTC (the app also uses UTC). */
export function dayFromToday(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}
