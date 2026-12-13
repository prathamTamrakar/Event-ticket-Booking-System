import { Calendar, CalendarCheck2, Clock, Edit3, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { SmallEventThumbnail } from '../components/CategoryVisual';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Layout } from '../components/Layout';
import { ListSkeleton } from '../components/LoadingSkeleton';
import { useToast } from '../hooks/useToast';
import { eventsApi } from '../services/api';
import type { EventItem } from '../types/api';
import { getErrorMessage } from '../utils/errors';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

export function AdminDashboardPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [seatsEvent, setSeatsEvent] = useState<EventItem | null>(null);
  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadAllEvents = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await eventsApi.list(true);
      setEvents(data);
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Failed to load events for administration.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  const handleSeatsUpdated = (updated: EventItem) => {
    setEvents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setSeatsEvent(null);
  };

  const handleConfirmDelete = async () => {
    if (!eventToDelete || isDeleting) {
      return;
    }
    setIsDeleting(true);
    try {
      await eventsApi.remove(eventToDelete.id);
      setEvents((prev) => prev.filter((item) => item.id !== eventToDelete.id));
      showToast(`Deleted "${eventToDelete.name}".`, 'success');
      setEventToDelete(null);
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to delete event.'), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const upcomingCount = events.filter((e) => !isEventPast(e.dateTime)).length;
  const pastCount = events.length - upcomingCount;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create, update, and manage event capacity across upcoming and past schedules.
            </p>
          </div>
          <Link
            to="/admin/events/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-200 hover:bg-violet-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
        </div>

        {!isLoading && !loadError && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Calendar className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900 leading-none">{events.length}</p>
                <p className="mt-1 text-xs font-medium text-slate-500">Total Events</p>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CalendarCheck2 className="h-5 w-5" />
              </div>
              <div>
                <p className="mt-1 text-2xl font-bold text-slate-900 leading-none">
                  {upcomingCount}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-500">Upcoming</p>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="mt-1 text-2xl font-bold text-slate-900 leading-none">{pastCount}</p>
                <p className="mt-1 text-xs font-medium text-slate-500">Past</p>
              </div>
            </div>
          </div>
        )}

        {isLoading ? (
          <ListSkeleton />
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center"
          >
            <p className="text-sm font-medium text-rose-900">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadAllEvents()}
              className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Try again
            </button>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Calendar className="mx-auto h-10 w-10 text-violet-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">No events created yet</h2>
            <p className="mt-1 text-sm text-slate-600">
              Create your first event to open ticket bookings.
            </p>
            <Link
              to="/admin/events/new"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-200 hover:bg-violet-700"
            >
              <Plus className="h-4 w-4" />
              Create Event
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Date & Venue</th>
                    <th className="px-4 py-3.5">Price</th>
                    <th className="px-4 py-3.5">Seats</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((event) => {
                    const past = isEventPast(event.dateTime);
                    return (
                      <tr key={event.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <SmallEventThumbnail category={event.category} />
                            <div>
                              <p className="font-semibold text-slate-900">{event.name}</p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                <span className="font-mono">{event.eventCode}</span> ·{' '}
                                {event.category}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              past ? 'bg-slate-100 text-slate-600' : 'bg-violet-50 text-violet-700'
                            }`}
                          >
                            {past ? 'Past' : 'Upcoming'}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          <p>{formatDateTime(event.dateTime)}</p>
                          <p className="text-xs text-slate-500">{event.venue}</p>
                        </td>
                        <td className="px-4 py-4 font-semibold text-slate-900">
                          {formatCurrency(event.ticketPrice)}
                        </td>
                        <td className="px-4 py-4">
                          {event.seatsAvailable === 0 ? (
                            <span className="font-semibold text-rose-600">0 (Sold out)</span>
                          ) : (
                            <span className="font-semibold text-slate-900">
                              {event.seatsAvailable}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setSeatsEvent(event)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
                            >
                              <PlusCircle className="h-3.5 w-3.5" />
                              Add Seats
                            </button>
                            <Link
                              to={`/admin/events/${event.id}/edit`}
                              state={{ event }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => setEventToDelete(event)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <AddSeatsModal
        event={seatsEvent}
        onClose={() => setSeatsEvent(null)}
        onUpdated={handleSeatsUpdated}
      />

      <ConfirmDialog
        open={eventToDelete !== null}
        title="Delete event?"
        description={
          eventToDelete
            ? `Are you sure you want to delete "${eventToDelete.name}" (${eventToDelete.eventCode})? Historical bookings will still be preserved.`
            : ''
        }
        confirmLabel="Yes, Delete Event"
        cancelLabel="Cancel"
        isLoading={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setEventToDelete(null)}
      />
    </Layout>
  );
}
