import { Calendar, MapPin, Ticket } from 'lucide-react';
import type { EventItem } from '../types/api';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const soldOut = event.seatsAvailable <= 0;
  const started = isEventPast(event.dateTime);
  const disabled = soldOut || started;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-300 transition-colors">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
            {event.category}
          </span>
          <span className="text-xs font-mono text-slate-500">{event.eventCode}</span>
        </div>

        <h2 className="mt-3 text-lg font-semibold text-slate-900 leading-snug">{event.name}</h2>

        {event.description && (
          <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">{event.description}</p>
        )}

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
            <dd>{formatDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
            <dd className="truncate">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-slate-400 shrink-0" />
            <dd>
              {soldOut ? (
                <span className="font-medium text-rose-600">Sold out</span>
              ) : (
                <span>
                  <strong className="font-medium text-slate-900">{event.seatsAvailable}</strong>{' '}
                  {event.seatsAvailable === 1 ? 'seat' : 'seats'} left
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs text-slate-500">Ticket price</p>
          <p className="text-lg font-semibold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </p>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBookClick(event)}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            disabled
              ? 'cursor-not-allowed bg-slate-100 text-slate-500'
              : 'bg-indigo-600 text-white hover:bg-indigo-700'
          }`}
        >
          {started ? 'Event Started' : soldOut ? 'Sold Out' : 'Book Tickets'}
        </button>
      </div>
    </article>
  );
}
