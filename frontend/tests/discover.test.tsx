import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { bookingsApi, eventsApi, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../src/services/api';
import type { EventItem } from '../src/types/api';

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

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'TECH-101',
    name: 'TypeScript Conf',
    description: 'Deep dive into strict TypeScript.',
    venue: 'Bengaluru Hall',
    category: 'Technology',
    dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 500,
    seatsAvailable: 12,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function renderDiscover() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  );
}

describe('Discover Events & Booking Modal', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    signInAsUser();
  });

  it('shows loading skeleton, then renders upcoming, sold-out, and past event states', async () => {
    let resolveList!: (value: EventItem[]) => void;
    vi.spyOn(eventsApi, 'list').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        }),
    );

    renderDiscover();
    expect(screen.getByLabelText(/loading events/i)).toBeInTheDocument();

    resolveList([
      makeEvent({ id: 'evt-open', name: 'Open Summit', seatsAvailable: 8 }),
      makeEvent({ id: 'evt-sold', eventCode: 'SOLD-1', name: 'Sold Out Show', seatsAvailable: 0 }),
      makeEvent({
        id: 'evt-past',
        eventCode: 'PAST-1',
        name: 'Started Meetup',
        dateTime: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        seatsAvailable: 5,
      }),
    ]);

    await waitFor(() => {
      expect(screen.getByText('Open Summit')).toBeInTheDocument();
    });
    expect(screen.getByText('Sold Out Show')).toBeInTheDocument();
    expect(screen.getByText('Started Meetup')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Book Tickets' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Sold Out' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Event Started' })).toBeDisabled();
  });

  it('shows empty state when no events are returned and error state with retry on failure', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(eventsApi, 'list')
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([]);

    renderDiscover();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/network error/i);
    });

    await user.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getByText(/no events found/i)).toBeInTheDocument();
    });
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('submits search filters and validates inverted price range before calling API', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'list').mockResolvedValue([makeEvent()]);
    const searchSpy = vi.spyOn(eventsApi, 'search').mockResolvedValue([]);

    renderDiscover();
    await waitFor(() => {
      expect(screen.getByText('TypeScript Conf')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/min price/i), '500');
    await user.type(screen.getByLabelText(/max price/i), '100');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      /minimum price cannot exceed maximum price/i,
    );
    expect(searchSpy).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/min price/i));
    await user.clear(screen.getByLabelText(/max price/i));
    await user.type(screen.getByLabelText(/event name/i), 'TypeScript');
    await user.selectOptions(screen.getByLabelText(/category/i), 'Technology');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'TypeScript',
          category: 'Technology',
        }),
      );
    });
  });

  it('validates booking ticket quantity, updates total, and reduces seats after booking', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'list').mockResolvedValue([
      makeEvent({ id: 'evt-1', name: 'TypeScript Conf', ticketPrice: 250, seatsAvailable: 5 }),
    ]);
    const bookSpy = vi.spyOn(bookingsApi, 'book').mockResolvedValue({
      id: 'bk-1',
      userId: 'u-1',
      eventId: 'evt-1',
      tickets: 2,
      ticketPriceAtBooking: 250,
      totalPrice: 500,
      status: 'CONFIRMED',
      bookedAt: new Date().toISOString(),
      cancelledAt: null,
    });

    renderDiscover();
    await waitFor(() => {
      expect(screen.getByText('TypeScript Conf')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '0');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/positive whole number/i);
    expect(bookSpy).not.toHaveBeenCalled();

    await user.clear(qtyInput);
    await user.type(qtyInput, '9');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/only 5 seats/i);
    expect(bookSpy).not.toHaveBeenCalled();

    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('500.00');

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith('evt-1', 2);
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText(/3 seats left/i)).toBeInTheDocument();
  });
});
