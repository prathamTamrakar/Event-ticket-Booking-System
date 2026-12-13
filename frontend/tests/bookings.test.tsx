import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { bookingsApi, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../src/services/api';
import type { BookingWithEvent } from '../src/types/api';

function signInAsUser() {
  localStorage.setItem(TOKEN_STORAGE_KEY, 'user-token');
  localStorage.setItem(
    USER_STORAGE_KEY,
    JSON.stringify({
      id: 'u-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'USER',
      createdAt: new Date().toISOString(),
    }),
  );
}

function makeBooking(overrides: Partial<BookingWithEvent> = {}): BookingWithEvent {
  return {
    id: 'bk-1',
    userId: 'u-1',
    eventId: 'evt-1',
    tickets: 2,
    ticketPriceAtBooking: 250,
    totalPrice: 500,
    status: 'CONFIRMED',
    bookedAt: new Date().toISOString(),
    cancelledAt: null,
    event: {
      id: 'evt-1',
      eventCode: 'TECH-101',
      name: 'TypeScript Summit',
      description: 'Conference',
      venue: 'Bengaluru Hall',
      category: 'Technology',
      dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
      ticketPrice: 250,
      seatsAvailable: 10,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    ...overrides,
  };
}

function renderMyBookings() {
  return render(
    <MemoryRouter initialEntries={['/my-bookings']}>
      <App />
    </MemoryRouter>,
  );
}

describe('My Bookings Page', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    signInAsUser();
  });

  it('renders booking details and enforces cancellation button eligibility states', async () => {
    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([
      makeBooking({ id: 'bk-upcoming', status: 'CONFIRMED' }),
      makeBooking({
        id: 'bk-past',
        status: 'CONFIRMED',
        event: {
          ...makeBooking().event,
          id: 'evt-past',
          name: 'Past Meetup',
          dateTime: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        },
      }),
      makeBooking({
        id: 'bk-cancelled',
        status: 'CANCELLED',
        cancelledAt: new Date().toISOString(),
        event: {
          ...makeBooking().event,
          id: 'evt-can',
          name: 'Cancelled Show',
        },
      }),
    ]);

    renderMyBookings();

    await waitFor(() => {
      expect(screen.getByText('TypeScript Summit')).toBeInTheDocument();
    });

    expect(screen.getByText('Past Meetup')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Show')).toBeInTheDocument();
    expect(screen.getAllByText('CONFIRMED')).toHaveLength(2);
    expect(screen.getByText('CANCELLED')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /cancel booking/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();
  });

  it('requires confirmation and updates booking status after cancellation', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'getMyBookings').mockResolvedValue([makeBooking()]);
    const cancelSpy = vi.spyOn(bookingsApi, 'cancel').mockResolvedValue({
      id: 'bk-1',
      userId: 'u-1',
      eventId: 'evt-1',
      tickets: 2,
      ticketPriceAtBooking: 250,
      totalPrice: 500,
      status: 'CANCELLED',
      bookedAt: new Date().toISOString(),
      cancelledAt: new Date().toISOString(),
    });

    renderMyBookings();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /cancel booking/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('bk-1');
    });
    expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it('shows empty state and handles load error with retry', async () => {
    const user = userEvent.setup();
    vi.spyOn(bookingsApi, 'getMyBookings')
      .mockRejectedValueOnce(new Error('Server unavailable'))
      .mockResolvedValueOnce([]);

    renderMyBookings();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/server unavailable/i);
    });

    await user.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText(/no bookings yet/i)).toBeInTheDocument();
    });
  });
});
