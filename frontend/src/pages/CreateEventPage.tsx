import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EventForm } from '../components/EventForm';
import { Layout } from '../components/Layout';
import { useToast } from '../hooks/useToast';
import { eventsApi, type EventFormPayload } from '../services/api';
import { getErrorMessage } from '../utils/errors';

export function CreateEventPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleCreate = async (payload: EventFormPayload) => {
    try {
      const created = await eventsApi.create(payload);
      showToast(`Created "${created.name}".`, 'success');
      navigate('/admin');
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Failed to create event.'));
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
            Create Event
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Publish a new upcoming event and configure ticket pricing and capacity.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
          <EventForm mode="create" submitLabel="Create Event" onSubmit={handleCreate} />
        </div>
      </div>
    </Layout>
  );
}
