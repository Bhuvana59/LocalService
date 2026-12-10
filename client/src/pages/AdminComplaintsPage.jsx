import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const STATUS_STYLES = {
  open: 'bg-status-pending text-on-status-pending bg-status-pending-dot',
  in_review: 'bg-status-in-progress text-on-status-in-progress bg-status-in-progress-dot',
  resolved: 'bg-status-completed text-on-status-completed bg-status-completed-dot',
  refunded: 'bg-status-completed text-on-status-completed bg-status-completed-dot',
  rejected: 'bg-status-cancelled text-on-status-cancelled bg-status-cancelled-dot',
};

function formatStatus(status) {
  const labels = {
    accepted: 'Confirmed',
    cancelled: 'Cancelled',
    completed: 'Completed',
    failed: 'Failed',
    in_review: 'In review',
    in_progress: 'In progress',
    open: 'Open',
    paid: 'Paid',
    pending: 'Pending',
    refunded: 'Refunded',
    rejected: 'Rejected',
    resolved: 'Resolved',
    unpaid: 'Unpaid',
  };
  return labels[status] || 'Unknown';
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatDate(value, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, options).format(new Date(value));
}

function formatComplaintId(id) {
  return `CMP-${String(id).padStart(4, '0')}`;
}

function formatBookingId(id) {
  return `BK-${String(id).padStart(4, '0')}`;
}

function StatusBadge({ status }) {
  const badgeClasses =
    STATUS_STYLES[status] ||
    'bg-light-surface-subtle text-light-on-surface bg-light-outline';
  const [surface, text, dot] = badgeClasses.split(' ');

  return (
    <span className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full ${surface} ${text}`}>
      <span className={`w-2 h-2 rounded-full ${dot}`} aria-hidden="true" />
      <span className="font-label text-label-sm">{formatStatus(status)}</span>
    </span>
  );
}

export default function AdminComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [selectedComplaintId, setSelectedComplaintId] = useState(null);
  const [resolution, setResolution] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function loadComplaints() {
      setLoading(true);
      setLoadError('');
      try {
        const response = await api.get('/admin/complaints');
        if (!ignore) {
          const nextComplaints = response.data.complaints || [];
          setComplaints(nextComplaints);
          if (nextComplaints.length > 0) {
            setSelectedComplaintId(nextComplaints[0].id);
            setResolution(nextComplaints[0].admin_resolution || '');
          }
        }
      } catch (error) {
        if (!ignore) {
          setLoadError(
            error.response?.data?.message ||
              'Unable to load complaints. Please refresh or check your server connection.'
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadComplaints();
    return () => {
      ignore = true;
    };
  }, []);

  const selectedComplaint = useMemo(
    () => complaints.find((complaint) => complaint.id === selectedComplaintId) || null,
    [complaints, selectedComplaintId]
  );

  function selectComplaint(complaint) {
    setSelectedComplaintId(complaint.id);
    setResolution(complaint.admin_resolution || '');
    setFeedback(null);
  }

  async function resolveComplaint(status) {
    if (!selectedComplaint || saving) return;

    const note = resolution.trim();
    if (!note) {
      setFeedback({
        type: 'error',
        text: 'Add a resolution note before updating this complaint.',
      });
      return;
    }

    if (status === 'refunded') {
      if (Number(selectedComplaint.refundable_amount) <= 0) {
        setFeedback({
          type: 'error',
          text: 'There is no paid or pending payment available to refund.',
        });
        return;
      }
      const confirmed = window.confirm(
        `Issue a full refund of ${formatCurrency(selectedComplaint.refundable_amount)} for this booking?`
      );
      if (!confirmed) return;
    } else if (
      !window.confirm(
        status === 'rejected'
          ? 'Reject this complaint?'
          : 'Mark this complaint as resolved?'
      )
    ) {
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const response = await api.patch(
        `/admin/complaints/${selectedComplaint.id}`,
        { status, resolution: note }
      );
      const updatedComplaint = response.data.complaint;
      setComplaints((current) =>
        current.map((complaint) =>
          complaint.id === updatedComplaint.id ? updatedComplaint : complaint
        )
      );
      setResolution(updatedComplaint.admin_resolution || '');
      setFeedback({ type: 'success', text: response.data.message });
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          error.response?.data?.message ||
          'Unable to update this complaint. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  }

  const isFinalStatus =
    selectedComplaint &&
    ['resolved', 'refunded', 'rejected'].includes(selectedComplaint.status);

  return (
    <div className="max-w-[1200px] w-full mx-auto flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-deep-blue">
          Complaints and Refunds
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Select a complaint to inspect booking details, add a resolution note, or issue a refund.
        </p>
      </header>

      {loadError && (
        <div role="alert" className="rounded-md border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled">
          {loadError}
        </div>
      )}

      <section className="w-full bg-light-surface-card rounded-md border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface">
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">ID</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">Booking</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">Raised by</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">Issue summary</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">Status</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-gutter-md py-gutter-xl text-center text-light-on-surface-variant">
                    Loading complaints…
                  </td>
                </tr>
              ) : complaints.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-gutter-md py-gutter-xl text-center text-light-on-surface-variant">
                    No complaints have been raised yet.
                  </td>
                </tr>
              ) : (
                complaints.map((complaint) => (
                  <tr
                    key={complaint.id}
                    tabIndex={0}
                    aria-selected={selectedComplaintId === complaint.id}
                    onClick={() => selectComplaint(complaint)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        selectComplaint(complaint);
                      }
                    }}
                    className={`cursor-pointer transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-deep-blue ${
                      selectedComplaintId === complaint.id
                        ? 'bg-deep-blue-tint'
                        : 'hover:bg-light-surface'
                    }`}
                  >
                    <td className="px-gutter-md py-gutter-md font-label text-label-md text-deep-blue tabular-nums whitespace-nowrap">
                      {formatComplaintId(complaint.id)}
                    </td>
                    <td className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatBookingId(complaint.booking_id)}
                    </td>
                    <td className="px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface whitespace-nowrap">
                      {complaint.customer_name}
                    </td>
                    <td className="px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface-variant min-w-[220px]">
                      {complaint.subject}
                    </td>
                    <td className="px-gutter-md py-gutter-md">
                      <StatusBadge status={complaint.status} />
                    </td>
                    <td className="px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatDate(complaint.created_at, { month: 'short', day: 'numeric' })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedComplaint && (
        <section
          aria-labelledby="complaint-detail-heading"
          className="w-full bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-start justify-between gap-gutter-sm pb-gutter-md border-b border-light-outline-variant">
            <div>
              <span className="font-label text-label-md text-deep-blue tabular-nums">
                {formatComplaintId(selectedComplaint.id)}
              </span>
              <h2 id="complaint-detail-heading" className="font-headline text-headline-md text-light-on-surface">
                {formatBookingId(selectedComplaint.booking_id)} · {selectedComplaint.service_name}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {selectedComplaint.subject}
              </p>
            </div>
            <StatusBadge status={selectedComplaint.status} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-start">
            <div className="flex flex-col gap-gutter-md">
              <dl className="rounded bg-light-surface border border-light-outline-variant p-gutter-md grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <div className="flex flex-col">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Customer</dt>
                  <dd className="font-label text-label-md text-light-on-surface">{selectedComplaint.customer_name}</dd>
                </div>
                <div className="flex flex-col">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Provider</dt>
                  <dd className="font-label text-label-md text-light-on-surface">
                    {selectedComplaint.provider_name}
                    {selectedComplaint.category_name ? ` (${selectedComplaint.category_name})` : ''}
                  </dd>
                </div>
                <div className="flex flex-col">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Booking date</dt>
                  <dd className="font-label text-label-md text-light-on-surface tabular-nums">
                    {formatDate(selectedComplaint.scheduled_date)}
                  </dd>
                </div>
                <div className="flex flex-col">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Time slot</dt>
                  <dd className="font-label text-label-md text-light-on-surface tabular-nums">
                    {selectedComplaint.scheduled_slot || '—'}
                  </dd>
                </div>
                <div className="flex flex-col">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Booking status</dt>
                  <dd className="font-label text-label-md text-light-on-surface">
                    {formatStatus(selectedComplaint.booking_status)}
                  </dd>
                </div>
                <div className="flex flex-col">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Amount paid</dt>
                  <dd className="font-label text-label-md text-deep-blue tabular-nums">
                    {formatCurrency(selectedComplaint.amount_paid)}
                  </dd>
                </div>
                <div className="flex flex-col">
                  <dt className="font-label text-label-sm text-light-on-surface-variant">Payment</dt>
                  <dd className="font-label text-label-md text-light-on-surface capitalize">
                    {formatStatus(selectedComplaint.payment_status)}
                    {selectedComplaint.payment_methods
                      ? ` · ${selectedComplaint.payment_methods}`
                      : ''}
                  </dd>
                </div>
                {selectedComplaint.status === 'refunded' && (
                  <div className="flex flex-col">
                    <dt className="font-label text-label-sm text-light-on-surface-variant">Refund issued</dt>
                    <dd className="font-label text-label-md text-light-on-surface tabular-nums">
                      {formatCurrency(selectedComplaint.refund_amount)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-label text-label-md text-light-on-surface">
                  Customer&apos;s description
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant rounded border border-light-outline-variant bg-light-surface p-gutter-md whitespace-pre-wrap">
                  {selectedComplaint.description}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Resolution note</span>
                <textarea
                  rows={5}
                  maxLength={5000}
                  value={resolution}
                  onChange={(event) => setResolution(event.target.value)}
                  disabled={Boolean(isFinalStatus) || saving}
                  placeholder="Document the refund or explain your decision..."
                  className="w-full px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface placeholder:text-light-outline focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none disabled:bg-light-surface-subtle"
                />
              </label>

              {feedback && (
                <div
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={`rounded p-gutter-sm font-label text-label-md ${
                    feedback.type === 'error'
                      ? 'bg-status-cancelled text-on-status-cancelled'
                      : 'bg-status-completed text-on-status-completed'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <button
                  type="button"
                  disabled={saving || Boolean(isFinalStatus) || selectedComplaint.refundable_amount <= 0}
                  onClick={() => resolveComplaint('refunded')}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover font-label text-label-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? 'Updating complaint…' : 'Issue refund'}
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    disabled={saving || Boolean(isFinalStatus)}
                    onClick={() => resolveComplaint('rejected')}
                    className="min-h-[44px] px-gutter-md py-gutter-sm rounded border border-error text-error hover:bg-status-cancelled font-label text-label-md disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Reject complaint
                  </button>
                  <button
                    type="button"
                    disabled={saving || Boolean(isFinalStatus)}
                    onClick={() => resolveComplaint('resolved')}
                    className="min-h-[44px] px-gutter-md py-gutter-sm rounded bg-deep-blue text-on-deep-blue hover:bg-light-on-primary-container font-label text-label-md disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Mark resolved
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
