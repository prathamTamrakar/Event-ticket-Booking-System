import { Calendar, MapPin, Ticket } from 'lucide-react';
import type { EventItem } from '../types/api';
import { getCategoryTheme } from '../utils/categoryTheme';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const soldOut = event.seatsAvailable <= 0;
  const started = isEventPast(event.dateTime);
  const disabled = soldOut || started;
  const { bannerBg, badgeBg, badgeText, Icon } = getCategoryTheme(event.category);

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm hover:shadow-md hover:border-violet-200 transition-all">
      <div>
        <div
          className={`relative flex h-36 items-center justify-center overflow-hidden ${bannerBg} px-4`}
        >
          <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10" />
          <div className="absolute -bottom-10 -left-6 h-28 w-28 rounded-full bg-white/10" />
          <Icon className="relative h-12 w-12 text-white/85 transition-transform duration-300 group-hover:scale-105" />

          <span
            className={`absolute left-3.5 top-3.5 inline-flex items-center rounded-full ${badgeBg} px-2.5 py-1 text-xs font-semibold ${badgeText} shadow-sm`}
          >
            {event.category}
          </span>
          <span className="absolute right-3.5 top-3.5 rounded-full bg-slate-950/45 px-2.5 py-1 text-[11px] font-mono font-medium text-white backdrop-blur-sm">
            {event.eventCode}
          </span>
        </div>

        <div className="p-5 pb-4">
          <h2 className="text-lg font-bold text-slate-900 leading-snug line-clamp-1">
            {event.name}
          </h2>

          {event.description && (
            <p className="mt-1.5 text-sm text-slate-500 line-clamp-2">{event.description}</p>
          )}

          <dl className="mt-3.5 space-y-2 text-sm text-slate-600">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
              <dd className="truncate">{event.venue}</dd>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
              <dd>{formatDateTime(event.dateTime)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="px-5 pb-5 pt-2">
        <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 mb-3.5">
          <p className="text-xl font-bold text-slate-900">{formatCurrency(event.ticketPrice)}</p>
          <div className="flex items-center gap-1.5 text-xs font-medium">
            <Ticket className="h-3.5 w-3.5 text-slate-400" />
            {soldOut ? (
              <span className="text-rose-600 font-semibold">Sold out</span>
            ) : (
              <span className="text-slate-600">
                {event.seatsAvailable} {event.seatsAvailable === 1 ? 'seat' : 'seats'} left
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBookClick(event)}
          className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            disabled
              ? 'cursor-not-allowed bg-slate-100 text-slate-400'
              : 'bg-violet-600 text-white shadow-sm shadow-violet-200 hover:bg-violet-700'
          }`}
        >
          {started ? 'Event Started' : soldOut ? 'Sold Out' : 'Book Tickets'}
        </button>
      </div>
    </article>
  );
}
