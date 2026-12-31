import type { Locator, Page } from '@playwright/test';

export type BookingForm = { roomId: string; date: string; start: string; end: string; attendees: number };

export class BookingPage {
  readonly heading: Locator;
  readonly error: Locator;
  readonly bookings: Locator;
  readonly emptyText: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Book a room' });
    this.error = page.getByRole('alert');
    this.bookings = page.getByRole('list', { name: 'My bookings' }).getByRole('listitem');
    this.emptyText = page.getByText('No bookings yet');
  }

  async book(form: BookingForm) {
    await this.page.getByLabel('Room').selectOption(form.roomId);
    await this.page.getByLabel('Date').fill(form.date);
    await this.page.getByLabel('Start').fill(form.start);
    // exact: otherwise 'End' also matches the "Attendees" label.
    await this.page.getByLabel('End', { exact: true }).fill(form.end);
    await this.page.getByLabel('Attendees').fill(String(form.attendees));
    await this.page.getByRole('button', { name: 'Book room' }).click();
  }

  async cancelFirst() {
    await this.bookings.first().getByRole('button', { name: 'Cancel' }).click();
  }

  async signOut() {
    await this.page.getByRole('button', { name: 'Sign out' }).click();
  }
}
