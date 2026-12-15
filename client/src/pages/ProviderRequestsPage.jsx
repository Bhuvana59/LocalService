import { useEffect, useState } from 'react';
import api from '../services/api';

const REQUEST_STATUS_BADGE = {
  pending: {
    label: 'Pending',
    className: 'bg-status-pending text-on-status-pending',
    dot: 'bg-status-pending-dot',
  },
  accepted: {
    label: 'Confirmed',
    className: 'bg-status-confirmed text-on-status-confirmed',
    dot: 'bg-status-confirmed-dot',
  },
  in_progress: {
    label: 'In progress',
    className: 'bg-status-in-progress text-on-status-in-progress',
    dot: 'bg-status-in-progress-dot',
  },
};

function formatCurrency(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'Amount unavailable';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function formatDate(value) {
  if (!value) return 'Date unavailable';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
  }).format(date);
}

export default function ProviderRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionFeedback, setActionFeedback] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function loadRequests() {
      setLoading(true);
      setLoadError('');
      try {
        const response = await api.get('/providers/me/requests');
        if (!Array.isArray(response.data?.requests)) {
          throw new Error('The server returned an invalid job request list.');
        }
        if (!ignore) setRequests(response.data.requests);
      } catch (error) {
        if (!ignore) {
          setLoadError(
            error.response?.data?.message ||
              error.message ||
              'Unable to load job requests. Please try again.'
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadRequests();
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  async function updateRequest(request, status) {
    if (status === 'rejected' && !window.confirm('Reject this job request?')) {
      return;
    }

    setUpdatingId(request.id);
    setActionFeedback(null);
    try {
      const response = await api.patch(
        `/providers/me/requests/${request.id}`,
        { status }
      );
      if (response.data?.success !== true) {
        throw new Error(response.data?.message || 'The job request was not updated.');
      }
      setRequests((current) =>
        status === 'rejected' || status === 'completed'
          ? current.filter((item) => item.id !== request.id)
          : current.map((item) =>
              item.id === request.id ? { ...item, status } : item
            )
      );
      setActionFeedback({
        type: 'success',
        text: response.data?.message || 'Job request updated.',
      });
    } catch (error) {
      setActionFeedback({
        type: 'error',
        text:
          error.response?.data?.message ||
          error.message ||
          'Unable to update this job request. Please try again.',
      });
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="max-w-[1200px] w-full mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-lg text-deep-blue">
            Job Requests
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Accept requests, track active work, and mark finished jobs complete.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((current) => current + 1)}
          disabled={loading}
          className="self-start sm:self-auto min-h-[44px] px-gutter-lg rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-subtle disabled:opacity-60 font-label text-label-md"
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>

      {actionFeedback && (
        <div
          role={actionFeedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-md p-gutter-md font-label text-label-md ${
            actionFeedback.type === 'error'
              ? 'bg-status-cancelled text-on-status-cancelled'
              : 'bg-status-completed text-on-status-completed'
          }`}
        >
          {actionFeedback.text}
        </div>
      )}

      {loading ? (
        <div role="status" className="flex flex-col gap-gutter-md">
          <div className="h-40 rounded-md bg-light-surface-card border border-light-outline-variant animate-pulse" />
          <div className="h-40 rounded-md bg-light-surface-card border border-light-outline-variant animate-pulse" />
        </div>
      ) : loadError ? (
        <section
          role="alert"
          className="rounded-md border border-error/30 bg-status-cancelled p-gutter-lg text-on-status-cancelled flex flex-col gap-gutter-md"
        >
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="self-start min-h-[40px] px-gutter-md rounded border border-error/40 font-label text-label-md"
          >
            Try again
          </button>
        </section>
      ) : requests.length === 0 ? (
        <section className="rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-xl text-center">
          <span className="material-symbols-outlined text-[40px] text-light-on-surface-variant" aria-hidden="true">
            inbox
          </span>
          <h2 className="mt-gutter-sm font-headline text-headline-md text-deep-blue">
            No active customer jobs
          </h2>
          <p className="mt-gutter-xs font-body text-body-md text-light-on-surface-variant">
            New bookings assigned to your services will appear here.
          </p>
        </section>
      ) : (
        <section aria-label="Active customer jobs" className="flex flex-col gap-gutter-md">
          {requests.map((request) => (
            <article
              key={request.id}
              className="rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-sm">
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Booking #{request.id}
                  </span>
                  <h2 className="font-headline text-headline-md text-deep-blue">
                    {request.service_name || 'Service unavailable'}
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center gap-gutter-xs self-start rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${
                    REQUEST_STATUS_BADGE[request.status]?.className ||
                    'bg-light-surface-subtle text-light-on-surface-variant'
                  }`}
                >
                  {REQUEST_STATUS_BADGE[request.status]?.dot && (
                    <span
                      className={`w-2 h-2 rounded-full ${REQUEST_STATUS_BADGE[request.status].dot}`}
                      aria-hidden="true"
                    />
                  )}
                  {REQUEST_STATUS_BADGE[request.status]?.label || request.status}
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                <div>
                  <dt className="font-label text-label-sm text-light-on-surface-variant">
                    Customer
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {request.customer_name || 'Customer name unavailable'}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-on-surface-variant">
                    Scheduled
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {formatDate(request.scheduled_date)}
                    {request.scheduled_slot ? ` · ${request.scheduled_slot}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-sm text-light-on-surface-variant">
                    Amount
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {formatCurrency(request.total_amount)}
                  </dd>
                </div>
                {(request.address_line || request.city) && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <dt className="font-label text-label-sm text-light-on-surface-variant">
                      Service address
                    </dt>
                    <dd className="font-body text-body-md text-light-on-surface">
                      {[request.address_line, request.city].filter(Boolean).join(', ')}
                    </dd>
                  </div>
                )}
                {request.notes && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <dt className="font-label text-label-sm text-light-on-surface-variant">
                      Customer notes
                    </dt>
                    <dd className="font-body text-body-md text-light-on-surface whitespace-pre-wrap">
                      {request.notes}
                    </dd>
                  </div>
                )}
              </dl>

              {request.status === 'pending' && (
                <div className="flex flex-wrap justify-end gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
                  <button
                    type="button"
                    onClick={() => updateRequest(request, 'rejected')}
                    disabled={updatingId === request.id}
                    className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-subtle disabled:opacity-60 font-label text-label-md"
                  >
                    {updatingId === request.id ? 'Updating…' : 'Reject'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateRequest(request, 'accepted')}
                    disabled={updatingId === request.id}
                    className="min-h-[44px] px-gutter-lg rounded bg-deep-blue text-on-deep-blue hover:bg-light-on-primary-container disabled:opacity-60 font-label text-label-md"
                  >
                    {updatingId === request.id ? 'Updating…' : 'Accept'}
                  </button>
                </div>
              )}
              {request.status === 'accepted' && (
                <div className="flex justify-end border-t border-light-outline-variant pt-gutter-md">
                  <button
                    type="button"
                    onClick={() => updateRequest(request, 'in_progress')}
                    disabled={updatingId === request.id}
                    className="min-h-[44px] px-gutter-lg rounded bg-deep-blue text-on-deep-blue hover:bg-light-on-primary-container disabled:opacity-60 font-label text-label-md"
                  >
                    {updatingId === request.id ? 'Updating…' : 'Start service'}
                  </button>
                </div>
              )}
              {request.status === 'in_progress' && (
                <div className="flex justify-end border-t border-light-outline-variant pt-gutter-md">
                  <button
                    type="button"
                    onClick={() => updateRequest(request, 'completed')}
                    disabled={updatingId === request.id}
                    className="min-h-[44px] px-gutter-lg rounded bg-status-completed text-on-status-completed hover:opacity-90 disabled:opacity-60 font-label text-label-md"
                  >
                    {updatingId === request.id ? 'Updating…' : 'Mark completed'}
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
