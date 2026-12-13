import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { eventsApi, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../src/services/api';
import type { EventItem } from '../src/types/api';

function signInAsAdmin() {
  localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-token');
  localStorage.setItem(
    USER_STORAGE_KEY,
    JSON.stringify({
      id: 'a-1',
      name: 'Admin User',
      email: 'admin@eventora.local',
      role: 'ADMIN',
      createdAt: new Date().toISOString(),
    }),
  );
}

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'CONF-101',
    name: 'Cloud Summit',
    description: 'Annual conference',
    venue: 'Bengaluru Hall',
    category: 'Technology',
    dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 499,
    seatsAvailable: 40,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function renderAdminAt(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  );
}

describe('Admin Dashboard & Event Management UI', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    signInAsAdmin();
  });

  it('displays upcoming and past indicators, adds seats, and deletes events', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'list').mockResolvedValue([
      makeEvent({ id: 'evt-up', name: 'Upcoming Summit', seatsAvailable: 20 }),
      makeEvent({
        id: 'evt-past',
        eventCode: 'OLD-1',
        name: 'Past Meetup',
        dateTime: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        seatsAvailable: 0,
      }),
    ]);
    const addSeatsSpy = vi
      .spyOn(eventsApi, 'addSeats')
      .mockResolvedValue(makeEvent({ id: 'evt-up', name: 'Upcoming Summit', seatsAvailable: 35 }));
    const removeSpy = vi.spyOn(eventsApi, 'remove').mockResolvedValue();

    renderAdminAt('/admin');

    await waitFor(() => {
      expect(screen.getByText('Upcoming Summit')).toBeInTheDocument();
    });
    expect(screen.getByText('Past Meetup')).toBeInTheDocument();
    expect(screen.getByText('Upcoming', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('Past', { selector: 'span' })).toBeInTheDocument();

    // Add seats flow
    const addSeatsButtons = screen.getAllByRole('button', { name: /add seats/i });
    await user.click(addSeatsButtons[0]);

    const seatsInput = screen.getByLabelText(/additional seats/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '15');
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }));

    await waitFor(() => {
      expect(addSeatsSpy).toHaveBeenCalledWith('evt-up', 15);
    });
    expect(screen.getByText('35')).toBeInTheDocument();

    // Delete flow
    const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
    await user.click(deleteButtons[1]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /yes, delete event/i }));

    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledWith('evt-past');
    });
    expect(screen.queryByText('Past Meetup')).not.toBeInTheDocument();
  });

  it('creates a new event and redirects back to Admin Dashboard', async () => {
    const user = userEvent.setup();
    const createSpy = vi
      .spyOn(eventsApi, 'create')
      .mockResolvedValue(makeEvent({ id: 'evt-new', name: 'New Workshop' }));
    vi.spyOn(eventsApi, 'list').mockResolvedValue([]);

    renderAdminAt('/admin/events/new');

    await user.type(screen.getByLabelText(/event code/i), 'WRK-900');
    await user.type(screen.getByLabelText(/event name/i), 'New Workshop');
    await user.type(screen.getByLabelText(/venue/i), 'Tech Hub');

    const futureLocal = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString().slice(0, 16);
    await user.type(screen.getByLabelText(/date and time/i), futureLocal);
    await user.type(screen.getByLabelText(/ticket price/i), '199');
    await user.type(screen.getByLabelText(/available seats/i), '50');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: 'WRK-900',
          name: 'New Workshop',
          venue: 'Tech Hub',
          ticketPrice: 199,
          seatsAvailable: 50,
        }),
      );
    });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
    });
  });

  it('loads and updates an existing event on EditEventPage', async () => {
    const user = userEvent.setup();
    const existing = makeEvent({ id: 'evt-edit', name: 'Old Title', ticketPrice: 100 });
    vi.spyOn(eventsApi, 'list').mockResolvedValue([existing]);
    const updateSpy = vi
      .spyOn(eventsApi, 'update')
      .mockResolvedValue({ ...existing, name: 'Updated Title' });

    renderAdminAt('/admin/events/evt-edit/edit');

    await waitFor(() => {
      expect(screen.getByDisplayValue('Old Title')).toBeInTheDocument();
    });

    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Updated Title');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        'evt-edit',
        expect.objectContaining({ name: 'Updated Title' }),
      );
    });
  });
});
