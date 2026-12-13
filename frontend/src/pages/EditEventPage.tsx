import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { EventForm } from '../components/EventForm';
import { Layout } from '../components/Layout';
import { ListSkeleton } from '../components/LoadingSkeleton';
import { useToast } from '../hooks/useToast';
import { eventsApi, type EventFormPayload } from '../services/api';
import type { EventItem } from '../types/api';
import { getErrorMessage } from '../utils/errors';

export function EditEventPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const routeEvent = (location.state as { event?: EventItem } | null)?.event ?? null;
  const [event, setEvent] = useState<EventItem | null>(routeEvent);
  const [isLoading, setIsLoading] = useState(!routeEvent);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (routeEvent || !id) {
      return;
    }

    let active = true;
    setIsLoading(true);
    eventsApi
      .list(true)
      .then((all) => {
        if (!active) {
          return;
        }
        const match = all.find((item) => item.id === id) ?? null;
        if (!match) {
          setLoadError('Event not found.');
        } else {
          setEvent(match);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(getErrorMessage(err, 'Failed to load event details.'));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [id, routeEvent]);

  const handleUpdate = async (payload: EventFormPayload) => {
    if (!id) {
      return;
    }
    try {
      const updated = await eventsApi.update(id, payload);
      showToast(`Updated "${updated.name}".`, 'success');
      navigate('/admin');
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Failed to update event.'));
    }
  };

  return (
    <Layout>
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-violet-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Admin Dashboard
          </Link>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Edit Event
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Update event schedule, venue, pricing, or capacity.
          </p>
        </div>

        {isLoading ? (
          <ListSkeleton rows={2} />
        ) : loadError || !event ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center"
          >
            <p className="text-sm font-medium text-rose-900">{loadError ?? 'Event not found.'}</p>
            <Link
              to="/admin"
              className="mt-3 inline-flex items-center rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Return to Admin Dashboard
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
            <EventForm
              mode="edit"
              initialEvent={event}
              submitLabel="Save Changes"
              onSubmit={handleUpdate}
            />
          </div>
        )}
      </div>
    </Layout>
  );
}
