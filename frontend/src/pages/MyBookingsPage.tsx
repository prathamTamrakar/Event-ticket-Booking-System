import { Calendar, MapPin, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CategoryThumbnail } from '../components/CategoryVisual';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Layout } from '../components/Layout';
import { ListSkeleton } from '../components/LoadingSkeleton';
import { useToast } from '../hooks/useToast';
import { bookingsApi } from '../services/api';
import type { BookingWithEvent } from '../types/api';
import { getErrorMessage } from '../utils/errors';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

export function MyBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<BookingWithEvent | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await bookingsApi.getMyBookings();
      setBookings(data);
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Failed to load your bookings.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!bookingToCancel || isCancelling) {
      return;
    }
    setIsCancelling(true);
    try {
      const updated = await bookingsApi.cancel(bookingToCancel.id);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? { ...item, status: updated.status, cancelledAt: updated.cancelledAt }
            : item,
        ),
      );
      showToast(`Cancelled booking for ${bookingToCancel.event.name}.`, 'success');
      setBookingToCancel(null);
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to cancel booking.'), 'error');
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-500">View and manage your event ticket bookings.</p>
        </div>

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
              onClick={() => void loadBookings()}
              className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Try again
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Ticket className="mx-auto h-10 w-10 text-violet-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">No bookings yet</h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore upcoming events and reserve your tickets.
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-200 hover:bg-violet-700"
            >
              Discover Events
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm divide-y divide-slate-100">
            {bookings.map((booking) => {
              const isConfirmed = booking.status === 'CONFIRMED';
              const started = isEventPast(booking.event.dateTime);
              const canCancel = isConfirmed && !started;

              return (
                <article
                  key={booking.id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/60 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <CategoryThumbnail category={booking.event.category} />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900 truncate">
                          {booking.event.name}
                        </h2>
                        <span className="text-xs font-mono text-slate-400">
                          {booking.event.eventCode}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {booking.event.venue}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {formatDateTime(booking.event.dateTime)}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-400">
                        Booked {formatDateTime(booking.bookedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0 sm:justify-end">
                    <div className="sm:text-right">
                      <p className="text-xs text-slate-500">
                        {booking.tickets} {booking.tickets === 1 ? 'Ticket' : 'Tickets'} ×{' '}
                        {formatCurrency(booking.ticketPriceAtBooking)}
                      </p>
                      <p className="text-base font-bold text-slate-900">
                        {formatCurrency(booking.totalPrice)}
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                        isConfirmed
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                          : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80'
                      }`}
                    >
                      {booking.status}
                    </span>

                    {isConfirmed ? (
                      <button
                        type="button"
                        disabled={!canCancel}
                        onClick={() => setBookingToCancel(booking)}
                        className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                          canCancel
                            ? 'border border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700'
                            : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
                        }`}
                      >
                        {started ? 'Event Started' : 'Cancel Booking'}
                      </button>
                    ) : (
                      booking.cancelledAt && (
                        <span className="text-xs text-slate-400">
                          {formatDateTime(booking.cancelledAt)}
                        </span>
                      )
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={bookingToCancel !== null}
        title="Cancel booking?"
        description={
          bookingToCancel
            ? `Are you sure you want to cancel your ${bookingToCancel.tickets} ${
                bookingToCancel.tickets === 1 ? 'ticket' : 'tickets'
              } for "${bookingToCancel.event.name}"? Seats will be released immediately.`
            : ''
        }
        confirmLabel="Yes, Cancel Booking"
        cancelLabel="Keep Booking"
        isLoading={isCancelling}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setBookingToCancel(null)}
      />
    </Layout>
  );
}
