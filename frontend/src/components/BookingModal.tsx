import { Calendar, MapPin, Minus, Plus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useToast } from '../hooks/useToast';
import { bookingsApi } from '../services/api';
import type { Booking, EventItem } from '../types/api';
import { getErrorMessage } from '../utils/errors';
import { formatCurrency, formatDateTime } from '../utils/format';

interface BookingModalProps {
  event: EventItem | null;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
}

export function BookingModal({ event, onClose, onBooked }: BookingModalProps) {
  const { showToast } = useToast();
  const [quantityInput, setQuantityInput] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setQuantityInput('1');
    setError(null);
    setIsSubmitting(false);
  }, [event]);

  if (!event) {
    return null;
  }

  const parsedNumber = Number(quantityInput);
  const isValidPositiveInteger =
    quantityInput.trim() !== '' &&
    Number.isInteger(parsedNumber) &&
    parsedNumber >= 1 &&
    parsedNumber <= event.seatsAvailable;

  const estimatedTotal = isValidPositiveInteger ? parsedNumber * event.ticketPrice : 0;

  const validateQuantity = (): number | null => {
    if (quantityInput.trim() === '' || Number.isNaN(parsedNumber)) {
      setError('Please enter a valid ticket quantity.');
      return null;
    }
    if (!Number.isInteger(parsedNumber) || parsedNumber < 1) {
      setError('Ticket quantity must be a positive whole number.');
      return null;
    }
    if (parsedNumber > event.seatsAvailable) {
      setError(`Only ${event.seatsAvailable} seats are available for this event.`);
      return null;
    }
    return parsedNumber;
  };

  const handleStep = (delta: number) => {
    setError(null);
    const current = Number.isInteger(parsedNumber) && parsedNumber >= 1 ? parsedNumber : 1;
    const next = Math.max(1, Math.min(event.seatsAvailable, current + delta));
    setQuantityInput(String(next));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }
    setError(null);

    const tickets = validateQuantity();
    if (tickets === null) {
      return;
    }

    setIsSubmitting(true);
    try {
      const booking = await bookingsApi.book(event.id, tickets);
      showToast(
        `Confirmed ${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'} for ${event.name}.`,
        'success',
      );
      onBooked(booking);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to complete booking.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
              {event.category}
            </p>
            <h2 id="booking-modal-title" className="mt-1 text-xl font-semibold text-slate-900">
              {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close booking modal"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-1.5 rounded-lg bg-slate-50 p-3.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
            <span>{formatDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
            <span>{event.venue}</span>
          </div>
          <p className="pt-1 text-xs text-slate-500">
            {formatCurrency(event.ticketPrice)} per ticket · {event.seatsAvailable} seats available
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <div>
            <label htmlFor="booking-tickets" className="block text-sm font-medium text-slate-700">
              Number of tickets
            </label>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={isSubmitting || parsedNumber <= 1}
                aria-label="Decrease tickets"
                className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                id="booking-tickets"
                type="number"
                min={1}
                max={event.seatsAvailable}
                step={1}
                value={quantityInput}
                onChange={(e) => {
                  setError(null);
                  setQuantityInput(e.target.value);
                }}
                className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-center text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={isSubmitting || parsedNumber >= event.seatsAvailable}
                aria-label="Increase tickets"
                className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <span className="text-sm font-medium text-slate-700">Total price</span>
            <span className="text-xl font-semibold text-slate-900" data-testid="booking-total">
              {formatCurrency(estimatedTotal)}
            </span>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 transition-colors"
            >
              {isSubmitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
