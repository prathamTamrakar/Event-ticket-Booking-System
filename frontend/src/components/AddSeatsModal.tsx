import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useToast } from '../hooks/useToast';
import { eventsApi } from '../services/api';
import type { EventItem } from '../types/api';
import { getErrorMessage } from '../utils/errors';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onUpdated: (updated: EventItem) => void;
}

export function AddSeatsModal({ event, onClose, onUpdated }: AddSeatsModalProps) {
  const { showToast } = useToast();
  const [seatsInput, setSeatsInput] = useState('10');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setSeatsInput('10');
    setError(null);
    setIsSubmitting(false);
  }, [event]);

  if (!event) {
    return null;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }
    setError(null);

    const parsed = Number(seatsInput);
    if (seatsInput.trim() === '' || !Number.isInteger(parsed) || parsed < 1) {
      setError('Additional seats must be a positive whole number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await eventsApi.addSeats(event.id, parsed);
      showToast(`Added ${parsed} seats to "${updated.name}".`, 'success');
      onUpdated(updated);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to add seats.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="add-seats-title" className="text-lg font-bold text-slate-900">
              Add Seats
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {event.name} · Current seats: <strong>{event.seatsAvailable}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close add seats modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="add-seats-input" className="block text-sm font-medium text-slate-700">
              Additional seats
            </label>
            <input
              id="add-seats-input"
              type="number"
              min={1}
              step={1}
              value={seatsInput}
              onChange={(e) => {
                setError(null);
                setSeatsInput(e.target.value);
              }}
              className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-violet-200 hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : 'Confirm Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
