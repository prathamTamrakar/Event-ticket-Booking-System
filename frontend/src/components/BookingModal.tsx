import { Calendar, MapPin, Minus, Plus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useToast } from '../hooks/useToast';
import { bookingsApi } from '../services/api';
import type { Booking, EventItem } from '../types/api';
import { getErrorMessage } from '../utils/errors';
import { formatCurrency, formatDateTime } from '../utils/format';
import { CategoryThumbnail } from './CategoryVisual';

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <h2 id="booking-modal-title" className="text-lg font-bold text-slate-900">
            Book Tickets
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close booking modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <CategoryThumbnail category={event.category} />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate font-bold text-slate-900">{event.name}</p>
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{event.venue}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>{formatDateTime(event.dateTime)}</span>
            </div>
            <p className="text-xs font-semibold text-violet-700">
              {formatCurrency(event.ticketPrice)} per ticket · {event.seatsAvailable} left
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="booking-tickets" className="text-sm font-semibold text-slate-700">
              Number of tickets
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={isSubmitting || parsedNumber <= 1}
                aria-label="Decrease tickets"
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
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
                className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-center text-sm font-semibold text-slate-900 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={isSubmitting || parsedNumber >= event.seatsAvailable}
                aria-label="Increase tickets"
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-sm font-semibold text-slate-700">Total Amount</span>
            <span className="text-xl font-bold text-slate-900" data-testid="booking-total">
              {formatCurrency(estimatedTotal)}
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-200 hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60 transition-colors"
            >
              {isSubmitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
