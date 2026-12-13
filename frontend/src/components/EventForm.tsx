import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { EventFormPayload } from '../services/api';
import type { EventItem } from '../types/api';

interface EventFormProps {
  mode: 'create' | 'edit';
  initialEvent?: EventItem;
  submitLabel: string;
  onSubmit: (payload: EventFormPayload) => Promise<void>;
}

const SUGGESTED_CATEGORIES = ['Technology', 'Music', 'Workshop', 'Arts', 'Conference'];

function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  const local = new Date(date.getTime() - offsetMs);
  return local.toISOString().slice(0, 16);
}

export function EventForm({ mode, initialEvent, submitLabel, onSubmit }: EventFormProps) {
  const [eventCode, setEventCode] = useState(initialEvent?.eventCode ?? '');
  const [name, setName] = useState(initialEvent?.name ?? '');
  const [description, setDescription] = useState(initialEvent?.description ?? '');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [category, setCategory] = useState(initialEvent?.category ?? 'Technology');
  const [dateTimeLocal, setDateTimeLocal] = useState(
    initialEvent ? toDateTimeLocalValue(initialEvent.dateTime) : '',
  );
  const [ticketPrice, setTicketPrice] = useState(
    initialEvent !== undefined ? String(initialEvent.ticketPrice) : '',
  );
  const [seatsAvailable, setSeatsAvailable] = useState(
    initialEvent !== undefined ? String(initialEvent.seatsAvailable) : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }
    setError(null);

    if (eventCode.trim().length < 2) {
      setError('Event code must be at least 2 characters.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Event name must be at least 2 characters.');
      return;
    }
    if (venue.trim().length < 2) {
      setError('Venue must be at least 2 characters.');
      return;
    }
    if (category.trim().length < 2) {
      setError('Category must be at least 2 characters.');
      return;
    }

    const parsedDate = new Date(dateTimeLocal);
    if (!dateTimeLocal || Number.isNaN(parsedDate.getTime())) {
      setError('Please provide a valid date and time.');
      return;
    }
    if (mode === 'create' && parsedDate.getTime() <= Date.now()) {
      setError('Event date and time must be in the future.');
      return;
    }

    const parsedPrice = Number(ticketPrice);
    if (ticketPrice.trim() === '' || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError('Ticket price must be zero or a positive number.');
      return;
    }

    const parsedSeats = Number(seatsAvailable);
    if (
      seatsAvailable.trim() === '' ||
      !Number.isInteger(parsedSeats) ||
      parsedSeats < 0
    ) {
      setError('Available seats must be a non-negative whole number.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        eventCode: eventCode.trim(),
        name: name.trim(),
        description: description.trim() || undefined,
        venue: venue.trim(),
        category: category.trim(),
        dateTime: parsedDate.toISOString(),
        ticketPrice: parsedPrice,
        seatsAvailable: parsedSeats,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="event-code" className="block text-sm font-medium text-slate-700">
            Event code
          </label>
          <input
            id="event-code"
            type="text"
            value={eventCode}
            onChange={(e) => setEventCode(e.target.value)}
            placeholder="EVT-2026"
            className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="event-category" className="block text-sm font-medium text-slate-700">
            Category
          </label>
          <input
            id="event-category"
            type="text"
            list="eventora-categories"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Technology"
            className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <datalist id="eventora-categories">
            {SUGGESTED_CATEGORIES.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </div>
      </div>

      <div>
        <label htmlFor="event-name" className="block text-sm font-medium text-slate-700">
          Event name
        </label>
        <input
          id="event-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Cloud Native Summit"
          className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      </div>

      <div>
        <label htmlFor="event-description" className="block text-sm font-medium text-slate-700">
          Description <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <textarea
          id="event-description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Brief overview of speakers, schedule, or highlights..."
          className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="event-venue" className="block text-sm font-medium text-slate-700">
            Venue
          </label>
          <input
            id="event-venue"
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Bengaluru Convention Centre"
            className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="event-datetime" className="block text-sm font-medium text-slate-700">
            Date and time
          </label>
          <input
            id="event-datetime"
            type="datetime-local"
            value={dateTimeLocal}
            onChange={(e) => setDateTimeLocal(e.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="event-price" className="block text-sm font-medium text-slate-700">
            Ticket price
          </label>
          <input
            id="event-price"
            type="number"
            min={0}
            step="0.01"
            value={ticketPrice}
            onChange={(e) => setTicketPrice(e.target.value)}
            placeholder="499.00"
            className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="event-seats" className="block text-sm font-medium text-slate-700">
            Available seats
          </label>
          <input
            id="event-seats"
            type="number"
            min={0}
            step={1}
            value={seatsAvailable}
            onChange={(e) => setSeatsAvailable(e.target.value)}
            placeholder="100"
            className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
        <Link
          to="/admin"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 transition-colors"
        >
          {isSubmitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
