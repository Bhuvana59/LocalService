import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';

const STATUS_STYLES = {
  active: 'bg-status-completed text-on-status-completed bg-status-completed-dot',
  verified: 'bg-status-completed text-on-status-completed bg-status-completed-dot',
  pending: 'bg-status-pending text-on-status-pending bg-status-pending-dot',
  rejected: 'bg-status-cancelled text-on-status-cancelled bg-status-cancelled-dot',
  blocked: 'bg-status-cancelled text-on-status-cancelled bg-status-cancelled-dot',
};

const DOCUMENT_STATUS_STYLES = {
  verified: 'bg-status-completed text-on-status-completed',
  pending: 'bg-status-pending text-on-status-pending',
  rejected: 'bg-status-cancelled text-on-status-cancelled',
};

function formatStatus(status) {
  if (!status) return 'Unknown';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value));
}

function StatusBadge({ status }) {
  const classes = STATUS_STYLES[status] || 'bg-light-surface-subtle text-light-on-surface bg-light-outline';
  const [surface, text, dot] = classes.split(' ');

  return (
    <span className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full ${surface} ${text}`}>
      <span className={`w-2 h-2 rounded-full ${dot}`} aria-hidden="true" />
      <span className="font-label text-label-sm">{formatStatus(status)}</span>
    </span>
  );
}

export default function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const providerToReview = searchParams.get('providerId');
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [updatingUserId, setUpdatingUserId] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentsError, setDocumentsError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewingDocumentId, setPreviewingDocumentId] = useState(null);

  useEffect(() => {
    let ignore = false;

    async function loadUsers() {
      setLoading(true);
      setLoadError('');
      try {
        const response = await api.get('/admin/users');
        if (!ignore) setUsers(response.data.users || []);
      } catch (error) {
        if (!ignore) {
          setLoadError(
            error.response?.data?.message ||
              'Unable to load users. Please refresh or check your server connection.'
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadUsers();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (!providerToReview || loading) return;
    const user = users.find(
      (item) => String(item.provider_id) === providerToReview
    );
    if (!user) return;

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('providerId');
    setSearchParams(nextParams, { replace: true });
    openDocuments(user);
  }, [providerToReview, loading, users, searchParams, setSearchParams]);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    if (!selectedUser) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') closeDocuments();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedUser]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch =
        !query ||
        user.full_name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query);
      const matchesRole = roleFilter === 'all' || user.role === roleFilter;
      const matchesStatus = statusFilter === 'all' || user.status === statusFilter;
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  async function handleAction(user, action) {
    const confirmation = {
      approve: `Approve ${user.full_name} as a provider?`,
      reject: `Reject ${user.full_name}'s provider application?`,
      block: `Block ${user.full_name}'s account? They will not be able to log in.`,
      unblock: `Unblock ${user.full_name}'s account?`,
    };
    if (!window.confirm(confirmation[action])) return;

    setFeedback(null);
    setUpdatingUserId(user.id);
    try {
      const response = await api.patch(`/admin/users/${user.id}`, { action });
      const updatedUser = response.data.user;
      setUsers((currentUsers) =>
        currentUsers.map((current) =>
          current.id === updatedUser.id ? updatedUser : current
        )
      );
      setSelectedUser((current) =>
        current?.id === updatedUser.id ? updatedUser : current
      );
      if (action === 'approve' || action === 'reject') {
        const documentStatus = action === 'approve' ? 'verified' : 'rejected';
        setDocuments((currentDocuments) =>
          currentDocuments.map((document) =>
            document.status === 'pending'
              ? { ...document, status: documentStatus }
              : document
          )
        );
      }
      setFeedback({ type: 'success', text: response.data.message });
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          error.response?.data?.message ||
          `Unable to ${action} this account. Please try again.`,
      });
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function openDocuments(user) {
    if (!user.provider_id) return;
    setSelectedUser(user);
    setDocuments([]);
    setDocumentsError('');
    setDocumentsLoading(true);
    setPreviewUrl('');
    setPreviewingDocumentId(null);

    try {
      const response = await api.get(
        `/admin/providers/${user.provider_id}/documents`
      );
      setDocuments(response.data.documents || []);
    } catch (error) {
      setDocumentsError(
        error.response?.data?.message ||
          'Unable to load provider documents. Please try again.'
      );
    } finally {
      setDocumentsLoading(false);
    }
  }

  function closeDocuments() {
    setSelectedUser(null);
    setDocuments([]);
    setDocumentsError('');
    setPreviewUrl('');
    setPreviewingDocumentId(null);
  }

  async function previewDocument(document) {
    if (!selectedUser?.provider_id) return;
    setDocumentsError('');
    setPreviewingDocumentId(document.id);
    try {
      const response = await api.get(
        `/admin/providers/${selectedUser.provider_id}/documents/${document.id}/file`,
        { responseType: 'blob' }
      );
      setPreviewUrl(URL.createObjectURL(response.data));
    } catch (error) {
      setDocumentsError(
        error.response?.data?.message ||
          'Unable to open this document. The file may no longer be available.'
      );
    } finally {
      setPreviewingDocumentId(null);
    }
  }

  const actionButtonClass =
    'min-h-[36px] px-gutter-sm py-1 rounded font-label text-label-sm disabled:opacity-50 disabled:cursor-wait';

  return (
    <div className="max-w-[1200px] w-full mx-auto flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-deep-blue">Manage Users</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Review provider documents, approve or reject applications, and manage account access.
        </p>
      </header>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-md border p-gutter-md font-body text-body-md ${
            feedback.type === 'error'
              ? 'border-error/30 bg-status-cancelled text-on-status-cancelled'
              : 'border-status-completed-dot/30 bg-status-completed text-on-status-completed'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <section className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-md shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
        <label className="md:col-span-6 relative flex items-center">
          <span className="sr-only">Search users by name or email</span>
          <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant absolute left-gutter-md pointer-events-none" aria-hidden="true">
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email..."
            className="w-full min-h-[44px] pl-11 pr-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface placeholder:text-light-outline focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
          />
        </label>

        <label className="md:col-span-3">
          <span className="sr-only">Filter by role</span>
          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
          >
            <option value="all">All roles</option>
            <option value="customer">Customer</option>
            <option value="provider">Provider</option>
          </select>
        </label>

        <label className="md:col-span-3">
          <span className="sr-only">Filter by status</span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
            <option value="blocked">Blocked</option>
          </select>
        </label>
      </section>

      {loadError && (
        <div role="alert" className="rounded-md border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled">
          {loadError}
        </div>
      )}

      <section className="bg-light-surface-card rounded-md border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface">
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">Name</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">Email</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">Role</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant">Status</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant whitespace-nowrap">Joined date</th>
                <th scope="col" className="px-gutter-md py-gutter-md font-label text-label-md text-light-on-surface-variant text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-gutter-md py-gutter-xl text-center text-light-on-surface-variant">
                    Loading users…
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-gutter-md py-gutter-xl text-center text-light-on-surface-variant">
                    {users.length === 0
                      ? 'No customer or provider accounts yet.'
                      : 'No users match these filters. Try changing your search or filters.'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-light-surface/70">
                    <td className="px-gutter-md py-gutter-md font-label text-label-lg text-light-on-surface whitespace-nowrap">
                      {user.full_name}
                    </td>
                    <td className="px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface-variant">
                      {user.email}
                    </td>
                    <td className="px-gutter-md py-gutter-md">
                      <span className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                        user.role === 'provider'
                          ? 'bg-deep-blue-tint text-on-deep-blue-tint'
                          : 'bg-light-surface-subtle text-light-on-surface'
                      }`}>
                        {formatStatus(user.role)}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-md">
                      <StatusBadge status={user.status} />
                    </td>
                    <td className="px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="px-gutter-md py-gutter-md text-right">
                      <div className="inline-flex min-w-max flex-wrap items-center justify-end gap-gutter-xs">
                        {user.role === 'provider' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openDocuments(user)}
                              className={`${actionButtonClass} border border-deep-blue text-deep-blue hover:bg-deep-blue-tint`}
                            >
                              View documents
                            </button>
                            {(user.status === 'pending' || user.status === 'rejected') && (
                              <button
                                type="button"
                                disabled={updatingUserId === user.id}
                                onClick={() => handleAction(user, 'approve')}
                                className={`${actionButtonClass} bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover`}
                              >
                                Approve
                              </button>
                            )}
                            {user.status === 'pending' && (
                              <button
                                type="button"
                                disabled={updatingUserId === user.id}
                                onClick={() => handleAction(user, 'reject')}
                                className={`${actionButtonClass} border border-error text-error hover:bg-status-cancelled`}
                              >
                                Reject
                              </button>
                            )}
                          </>
                        )}
                        {user.status === 'blocked' ? (
                          <button
                            type="button"
                            disabled={updatingUserId === user.id}
                            onClick={() => handleAction(user, 'unblock')}
                            className={`${actionButtonClass} border border-deep-blue text-deep-blue hover:bg-deep-blue-tint`}
                          >
                            Unblock
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingUserId === user.id}
                            onClick={() => handleAction(user, 'block')}
                            className={`${actionButtonClass} border border-error text-error hover:bg-status-cancelled`}
                          >
                            Block
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedUser && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-light-on-surface/40"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDocuments();
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="documents-drawer-title"
            className="w-full max-w-md min-h-screen bg-light-surface-card shadow-xl border-l border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-lg overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
              <div>
                <h2 id="documents-drawer-title" className="font-headline text-headline-md text-deep-blue">
                  {selectedUser.full_name}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {[selectedUser.skills, selectedUser.service_area].filter(Boolean).join(' · ') ||
                    'Provider documents'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDocuments}
                aria-label="Close documents drawer"
                className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-subtle"
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">close</span>
              </button>
            </div>

            {documentsError && (
              <div role="alert" className="rounded-md border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled font-body text-body-md">
                {documentsError}
              </div>
            )}

            {documentsLoading ? (
              <p role="status" className="text-body-md text-light-on-surface-variant">
                Loading documents…
              </p>
            ) : documents.length === 0 ? (
              <p className="rounded-md border border-light-outline-variant p-gutter-md text-body-md text-light-on-surface-variant">
                No verification documents have been uploaded.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {documents.map((document) => (
                  <article key={document.id} className="rounded-md border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <h3 className="font-title text-title-md text-light-on-surface">
                        {document.doc_type}
                      </h3>
                      <span className={`inline-flex px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                        DOCUMENT_STATUS_STYLES[document.status] ||
                        'bg-light-surface-subtle text-light-on-surface'
                      }`}>
                        {formatStatus(document.status)}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Uploaded {formatDate(document.uploaded_at)}
                    </p>
                    {document.admin_note && (
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        Note: {document.admin_note}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={previewingDocumentId === document.id}
                      onClick={() => previewDocument(document)}
                      className="self-start min-h-[40px] px-gutter-md rounded border border-deep-blue text-deep-blue hover:bg-deep-blue-tint font-label text-label-md disabled:opacity-50"
                    >
                      {previewingDocumentId === document.id ? 'Opening…' : 'View file'}
                    </button>
                  </article>
                ))}
              </div>
            )}

            {previewUrl && (
              <section className="flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-md text-light-on-surface">Document preview</h3>
                <iframe
                  title="Provider document preview"
                  src={previewUrl}
                  className="w-full h-[420px] rounded border border-light-outline-variant bg-light-surface"
                />
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-label text-label-md text-deep-blue underline"
                >
                  Open preview in a new tab
                </a>
              </section>
            )}

            <div className="mt-auto flex flex-wrap items-center gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
              {(selectedUser.status === 'pending' || selectedUser.status === 'rejected') && (
                <button
                  type="button"
                  disabled={updatingUserId === selectedUser.id}
                  onClick={() => handleAction(selectedUser, 'approve')}
                  className="flex-1 min-w-[120px] min-h-[44px] px-gutter-md rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover font-label text-label-lg disabled:opacity-50"
                >
                  Approve
                </button>
              )}
              {selectedUser.status === 'pending' && (
                <button
                  type="button"
                  disabled={updatingUserId === selectedUser.id}
                  onClick={() => handleAction(selectedUser, 'reject')}
                  className="flex-1 min-w-[120px] min-h-[44px] px-gutter-md rounded border border-error text-error hover:bg-status-cancelled font-label text-label-lg disabled:opacity-50"
                >
                  Reject
                </button>
              )}
              <button
                type="button"
                onClick={closeDocuments}
                className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-subtle font-label text-label-md"
              >
                Close
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
