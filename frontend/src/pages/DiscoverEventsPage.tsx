import { CalendarX2, MapPin, RotateCcw, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { Layout } from '../components/Layout';
import { EventGridSkeleton } from '../components/LoadingSkeleton';
import { eventsApi, type EventSearchParams } from '../services/api';
import type { Booking, EventItem } from '../types/api';
import { getErrorMessage } from '../utils/errors';

const DEFAULT_CATEGORIES = ['Technology', 'Music', 'Workshop', 'Arts', 'Conference'];

const INITIAL_FILTERS: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function DiscoverEventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [knownCategories, setKnownCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [filters, setFilters] = useState<EventSearchParams>(INITIAL_FILTERS);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const hasActiveFilters = useMemo(
    () => Object.values(filters).some((value) => Boolean(value && value.trim() !== '')),
    [filters],
  );

  const loadEvents = useCallback(async (activeFilters?: EventSearchParams) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const hasParams =
        activeFilters &&
        Object.values(activeFilters).some((value) => Boolean(value && value.trim() !== ''));
      const data = hasParams ? await eventsApi.search(activeFilters!) : await eventsApi.list();
      setEvents(data);
      if (!hasParams) {
        setKnownCategories((prev) => {
          const merged = new Set([...prev, ...data.map((e) => e.category)]);
          return Array.from(merged).sort();
        });
      }
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Failed to load events.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const validateFilters = (candidate: EventSearchParams): string | null => {
    if (candidate.minPrice && Number(candidate.minPrice) < 0) {
      return 'Minimum price cannot be negative.';
    }
    if (candidate.maxPrice && Number(candidate.maxPrice) < 0) {
      return 'Maximum price cannot be negative.';
    }
    if (
      candidate.minPrice &&
      candidate.maxPrice &&
      Number(candidate.minPrice) > Number(candidate.maxPrice)
    ) {
      return 'Minimum price cannot exceed maximum price.';
    }
    if (candidate.startDate && candidate.endDate && candidate.startDate > candidate.endDate) {
      return 'Start date cannot be after end date.';
    }
    return null;
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const validationMessage = validateFilters(filters);
    if (validationMessage) {
      setFilterError(validationMessage);
      return;
    }
    setFilterError(null);
    void loadEvents(filters);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    setFilterError(null);
    void loadEvents();
  };

  const handleBooked = (booking: Booking) => {
    setEvents((prev) =>
      prev.map((item) =>
        item.id === booking.eventId
          ? { ...item, seatsAvailable: Math.max(0, item.seatsAvailable - booking.tickets) }
          : item,
      ),
    );
    setSelectedEvent(null);
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Discover Events
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {!isLoading && !loadError
                ? `${events.length} ${events.length === 1 ? 'upcoming event' : 'upcoming events'}`
                : 'Browse upcoming conferences, concerts, and workshops near you.'}
            </p>
          </div>
        </div>

        <section
          aria-label="Search and filter events"
          className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm"
        >
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="search-name" className="block text-xs font-medium text-slate-600">
                  Event name
                </label>
                <div className="relative mt-1">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="search-name"
                    type="text"
                    value={filters.name ?? ''}
                    onChange={(e) => setFilters((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Search events..."
                    className="block w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="search-venue" className="block text-xs font-medium text-slate-600">
                  Venue
                </label>
                <div className="relative mt-1">
                  <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="search-venue"
                    type="text"
                    value={filters.venue ?? ''}
                    onChange={(e) => setFilters((prev) => ({ ...prev, venue: e.target.value }))}
                    placeholder="City or venue..."
                    className="block w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="search-category"
                  className="block text-xs font-medium text-slate-600"
                >
                  Category
                </label>
                <select
                  id="search-category"
                  value={filters.category ?? ''}
                  onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                >
                  <option value="">All categories</option>
                  {knownCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="search-start-date"
                  className="block text-xs font-medium text-slate-600"
                >
                  From date
                </label>
                <input
                  id="search-start-date"
                  type="date"
                  value={filters.startDate ?? ''}
                  onChange={(e) => setFilters((prev) => ({ ...prev, startDate: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="search-end-date"
                  className="block text-xs font-medium text-slate-600"
                >
                  To date
                </label>
                <input
                  id="search-end-date"
                  type="date"
                  value={filters.endDate ?? ''}
                  onChange={(e) => setFilters((prev) => ({ ...prev, endDate: e.target.value }))}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="search-min-price"
                  className="block text-xs font-medium text-slate-600"
                >
                  Min price
                </label>
                <input
                  id="search-min-price"
                  type="number"
                  min={0}
                  step="any"
                  value={filters.minPrice ?? ''}
                  onChange={(e) => setFilters((prev) => ({ ...prev, minPrice: e.target.value }))}
                  placeholder="0"
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="search-max-price"
                  className="block text-xs font-medium text-slate-600"
                >
                  Max price
                </label>
                <input
                  id="search-max-price"
                  type="number"
                  min={0}
                  step="any"
                  value={filters.maxPrice ?? ''}
                  onChange={(e) => setFilters((prev) => ({ ...prev, maxPrice: e.target.value }))}
                  placeholder="Any"
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                />
              </div>
            </div>

            {filterError && (
              <p role="alert" className="text-sm font-medium text-rose-600">
                {filterError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset filters
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-violet-200 hover:bg-violet-700 transition-colors"
              >
                <Search className="h-4 w-4" />
                Apply filters
              </button>
            </div>
          </form>
        </section>

        {isLoading ? (
          <EventGridSkeleton />
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center"
          >
            <p className="text-sm font-medium text-rose-900">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadEvents(hasActiveFilters ? filters : undefined)}
              className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Try again
            </button>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <CalendarX2 className="mx-auto h-10 w-10 text-violet-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">No events found</h2>
            <p className="mt-1 text-sm text-slate-600">
              {hasActiveFilters
                ? 'Try adjusting or clearing your search filters.'
                : 'No upcoming events are scheduled right now.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBookClick={setSelectedEvent} />
            ))}
          </div>
        )}
      </div>

      <BookingModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBooked={handleBooked}
      />
    </Layout>
  );
}
