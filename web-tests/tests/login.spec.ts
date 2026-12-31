import { test, expect } from '../fixtures/test';
import { BookingPage } from '../pages/BookingPage';

test.describe('Sign in', () => {
  test('valid user reaches the booking page', async ({ page, loginPage, user }) => {
    await loginPage.signIn(user.username, user.password);
    await expect(new BookingPage(page).heading).toBeVisible();
  });

  test('wrong password shows an error', async ({ loginPage, user }) => {
    await loginPage.signIn(user.username, 'not-the-password');
    await expect(loginPage.error).toHaveText('Wrong username or password');
    await expect(loginPage.heading).toBeVisible();
  });

  test('session survives a page reload', async ({ page, bookingPage }) => {
    await page.reload();
    await expect(bookingPage.heading).toBeVisible();
  });

  test('sign out returns to the sign-in form', async ({ page, loginPage, bookingPage }) => {
    await bookingPage.signOut();
    await expect(loginPage.heading).toBeVisible();
    await page.reload();
    await expect(loginPage.heading).toBeVisible();
  });
});
