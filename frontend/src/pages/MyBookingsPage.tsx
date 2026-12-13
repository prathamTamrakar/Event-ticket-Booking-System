import { Calendar, MapPin, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your ticket purchases, event schedules, and cancellation eligibility.
          </p>
        </div>

        {isLoading ? (
          <ListSkeleton />
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center"
          >
            <p className="text-sm font-medium text-rose-900">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadBookings()}
              className="mt-3 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
            >
              Try again
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Ticket className="mx-auto h-10 w-10 text-slate-400" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">No bookings yet</h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore upcoming events and reserve your tickets.
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Discover Events
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const isConfirmed = booking.status === 'CONFIRMED';
              const started = isEventPast(booking.event.dateTime);
              const canCancel = isConfirmed && !started;

              return (
                <article
                  key={booking.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            isConfirmed
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                          }`}
                        >
                          {booking.status}
                        </span>
                        <span className="text-xs font-mono text-slate-500">
                          {booking.event.eventCode}
                        </span>
                        <span className="text-xs text-slate-500">
                          Booked {formatDateTime(booking.bookedAt)}
                        </span>
                      </div>

                      <h2 className="text-lg font-semibold text-slate-900">{booking.event.name}</h2>

                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-4 w-4 text-slate-400" />
                          {formatDateTime(booking.event.dateTime)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-4 w-4 text-slate-400" />
                          {booking.event.venue}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:items-end justify-between gap-3 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                      <div className="sm:text-right">
                        <p className="text-sm text-slate-600">
                          {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ×{' '}
                          {formatCurrency(booking.ticketPriceAtBooking)}
                        </p>
                        <p className="text-lg font-semibold text-slate-900">
                          {formatCurrency(booking.totalPrice)}
                        </p>
                      </div>

                      {isConfirmed ? (
                        <button
                          type="button"
                          disabled={!canCancel}
                          onClick={() => setBookingToCancel(booking)}
                          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                            canCancel
                              ? 'border border-rose-300 bg-white text-rose-700 hover:bg-rose-50'
                              : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
                          }`}
                        >
                          {started ? 'Event Started' : 'Cancel Booking'}
                        </button>
                      ) : (
                        booking.cancelledAt && (
                          <p className="text-xs text-slate-500">
                            Cancelled {formatDateTime(booking.cancelledAt)}
                          </p>
                        )
                      )}
                    </div>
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
