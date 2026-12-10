import { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const API_ORIGIN = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const JOB_STATUS_BADGE = {
  pending: {
    label: 'Pending',
    bg: 'bg-status-pending text-on-status-pending',
    dot: 'bg-status-pending-dot',
  },
  accepted: {
    label: 'Confirmed',
    bg: 'bg-status-confirmed text-on-status-confirmed',
    dot: 'bg-status-confirmed-dot',
  },
  in_progress: {
    label: 'In Progress',
    bg: 'bg-status-in-progress text-on-status-in-progress',
    dot: 'bg-status-in-progress-dot',
  },
  completed: {
    label: 'Completed',
    bg: 'bg-status-completed text-on-status-completed',
    dot: 'bg-status-completed-dot',
  },
  rejected: {
    label: 'Rejected',
    bg: 'bg-status-cancelled text-on-status-cancelled',
    dot: 'bg-status-cancelled-dot',
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-status-cancelled text-on-status-cancelled',
    dot: 'bg-status-cancelled-dot',
  },
};

const DOC_STATUS_BADGE = {
  pending: {
    label: 'Pending',
    bg: 'bg-status-pending text-on-status-pending',
    dot: 'bg-status-pending-dot',
  },
  verified: {
    label: 'Verified',
    bg: 'bg-status-completed text-on-status-completed',
    dot: 'bg-status-completed-dot',
  },
  rejected: {
    label: 'Rejected',
    bg: 'bg-status-cancelled text-on-status-cancelled',
    dot: 'bg-status-cancelled-dot',
  },
};

const VERIFICATION_BADGE = {
  pending: {
    label: 'Pending Review',
    bg: 'bg-status-pending text-on-status-pending',
    dot: 'bg-status-pending-dot',
  },
  approved: {
    label: 'Verified',
    bg: 'bg-status-completed text-on-status-completed',
    dot: 'bg-status-completed-dot',
  },
  rejected: {
    label: 'Rejected',
    bg: 'bg-status-cancelled text-on-status-cancelled',
    dot: 'bg-status-cancelled-dot',
  },
};

/**
 * Provider Dashboard / Profile & Documents Page
 * Reference: stitch_localfix_design_system_ui/provider_dashboard/code.html
 */
export default function ProviderDashboardPage() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Stats & Today's jobs
  const [stats, setStats] = useState(null);
  const [todaysJobs, setTodaysJobs] = useState([]);

  // Editable Profile fields
  const [profileForm, setProfileForm] = useState({
    skills: '',
    service_area: '',
    latitude: '',
    longitude: '',
    experience_years: '',
    service_radius: '',
    bio: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });
  const [locatingProfile, setLocatingProfile] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState('');

  // Documents & Upload
  const [documents, setDocuments] = useState([]);
  const [docType, setDocType] = useState('Government ID Proof');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docFeedback, setDocFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    let ignore = false;

    async function loadDashboard() {
      setLoading(true);
      setLoadError('');
      try {
        const [profileRes, statsRes] = await Promise.all([
          api.get('/providers/me'),
          api.get('/providers/me/stats'),
        ]);

        if (ignore) return;

        const provider = profileRes.data?.provider;
        if (provider) {
          setProfileForm({
            skills: provider.skills || '',
            service_area: provider.service_area || '',
            latitude: provider.latitude == null ? '' : String(provider.latitude),
            longitude: provider.longitude == null ? '' : String(provider.longitude),
            experience_years:
              provider.experience_years == null
                ? ''
                : String(provider.experience_years),
            service_radius:
              provider.service_radius == null ? '' : String(provider.service_radius),
            bio: provider.bio || '',
          });
        }
        setDocuments(profileRes.data?.documents || []);
        if (statsRes.data?.stats) setStats(statsRes.data.stats);
        setTodaysJobs(statsRes.data?.todays_jobs || []);
      } catch (err) {
        if (!ignore) {
          setLoadError(
            err.response?.data?.message ||
              'Failed to load your provider dashboard. Please refresh or check your server connection.'
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      ignore = true;
    };
  }, []);

  function handleUseProfileLocation() {
    setLocationFeedback('');
    if (!navigator.geolocation) {
      setLocationFeedback('Location detection is not supported by this browser.');
      return;
    }

    setLocatingProfile(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setProfileForm((current) => ({
          ...current,
          latitude: position.coords.latitude.toFixed(7),
          longitude: position.coords.longitude.toFixed(7),
        }));
        setLocationFeedback('Coordinates captured. Save your profile to use them in distance search.');
        setLocatingProfile(false);
      },
      () => {
        setLocationFeedback('Location permission was denied. You can enter coordinates manually.');
        setLocatingProfile(false);
      },
      { timeout: 8000 }
    );
  }

  async function handleProfileSave(e) {
    e.preventDefault();
    setProfileFeedback({ type: '', text: '' });

    if (profileForm.skills.trim().length < 2) {
      setProfileFeedback({ type: 'error', text: 'Please enter at least one skill.' });
      return;
    }
    if (profileForm.service_area.trim().length < 2) {
      setProfileFeedback({ type: 'error', text: 'Please enter your service area.' });
      return;
    }
    if (profileForm.experience_years === '' || profileForm.service_radius === '') {
      setProfileFeedback({
        type: 'error',
        text: 'Enter your years of experience and service radius.',
      });
      return;
    }
    const latitudeEntered = profileForm.latitude.trim() !== '';
    const longitudeEntered = profileForm.longitude.trim() !== '';
    if (
      latitudeEntered !== longitudeEntered ||
      (latitudeEntered &&
        (!Number.isFinite(Number(profileForm.latitude)) ||
          Number(profileForm.latitude) < -90 ||
          Number(profileForm.latitude) > 90 ||
          !Number.isFinite(Number(profileForm.longitude)) ||
          Number(profileForm.longitude) < -180 ||
          Number(profileForm.longitude) > 180))
    ) {
      setProfileFeedback({
        type: 'error',
        text: 'Enter valid latitude and longitude coordinates, or leave both blank.',
      });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await api.put('/providers/me', {
        skills: profileForm.skills.trim(),
        service_area: profileForm.service_area.trim(),
        latitude: latitudeEntered ? Number(profileForm.latitude) : null,
        longitude: longitudeEntered ? Number(profileForm.longitude) : null,
        experience_years: Number(profileForm.experience_years),
        service_radius: Number(profileForm.service_radius),
        bio: profileForm.bio.trim(),
      });

      const updated = res.data?.provider;
      if (updated) {
        setProfileForm({
          skills: updated.skills || '',
          service_area: updated.service_area || '',
          latitude: updated.latitude == null ? '' : String(updated.latitude),
          longitude: updated.longitude == null ? '' : String(updated.longitude),
          experience_years:
            updated.experience_years == null ? '' : String(updated.experience_years),
          service_radius:
            updated.service_radius == null ? '' : String(updated.service_radius),
          bio: updated.bio || '',
        });
      }
      setProfileFeedback({ type: 'success', text: 'Profile details saved.' });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not save profile changes.',
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleDocumentSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setDocFeedback({ type: '', text: '' });

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      setDocFeedback({
        type: 'error',
        text: 'Only PDF, JPG, and PNG files are allowed.',
      });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setDocFeedback({
        type: 'error',
        text: 'File exceeds the 2 MB size limit. Please choose a smaller file.',
      });
      return;
    }

    const formData = new FormData();
    formData.append('document', file);
    formData.append('doc_type', docType);

    setUploadingDoc(true);
    try {
      const res = await api.post('/providers/me/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.document) {
        setDocuments((prev) => [res.data.document, ...prev]);
      }
      setDocFeedback({
        type: 'success',
        text: 'Document uploaded with status Pending.',
      });
    } catch (err) {
      setDocFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Document upload failed.',
      });
    } finally {
      setUploadingDoc(false);
    }
  }

  const verificationStatus = stats?.verification_status;
  const verificationBadge = VERIFICATION_BADGE[verificationStatus];

  const skillTags = profileForm.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (loading) {
    return (
      <div className="max-w-[1200px] w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="h-16 rounded-md bg-light-surface-card border border-light-outline-variant animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-md bg-light-surface-card border border-light-outline-variant animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] w-full mx-auto flex flex-col gap-gutter-lg">
      {/* Pending / Rejected Approval Banner */}
      {['pending', 'rejected'].includes(verificationStatus) && (
        <div
          role="status"
          className={`rounded-md border px-gutter-lg py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm ${
            verificationStatus === 'rejected'
              ? 'bg-status-cancelled border-status-cancelled-dot text-on-status-cancelled'
              : 'bg-status-pending border-status-pending-dot text-on-status-pending'
          }`}
        >
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[22px] shrink-0" aria-hidden="true">
              {verificationStatus === 'rejected' ? 'gpp_bad' : 'hourglass_top'}
            </span>
            <span className="font-title text-title-md">
              {verificationStatus === 'rejected'
                ? 'Your profile verification was rejected — please review your documents and re-upload.'
                : 'Your profile is awaiting admin approval'}
            </span>
          </div>
          <a
            href="#profile-documents"
            className="font-label text-label-md underline self-start sm:self-auto"
          >
            Review documents
          </a>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="rounded-md p-gutter-md bg-status-cancelled text-on-status-cancelled flex items-center gap-gutter-sm"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            error
          </span>
          <span className="font-label text-label-md">{loadError}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-lg text-deep-blue">
            Provider Dashboard
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Welcome back{user?.full_name ? `, ${user.full_name}` : ''}. Here is your schedule and verification status.
          </p>
        </div>
        <a
          href="#profile-documents"
          className="self-start sm:self-auto inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover transition-colors duration-150 shadow-sm font-label text-label-lg"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            upload_file
          </span>
          <span>Upload Certificate</span>
        </a>
      </div>

      {/* Top Row: 4 Stat Cards */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="h-full bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">
              New requests
            </span>
            <span className="w-9 h-9 rounded bg-accent-orange-tint text-on-accent-orange-tint flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                notifications_active
              </span>
            </span>
          </div>
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-display text-display-lg-mobile text-deep-blue tabular-nums">
              {stats?.new_requests ?? '—'}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Awaiting reply
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Today&apos;s jobs
            </span>
            <span className="w-9 h-9 rounded bg-deep-blue-tint text-deep-blue flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                today
              </span>
            </span>
          </div>
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-display text-display-lg-mobile text-deep-blue tabular-nums">
              {stats?.todays_jobs_count ?? '—'}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {stats?.in_progress_count ?? '—'} in progress
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Average rating
            </span>
            <span className="w-9 h-9 rounded bg-accent-orange-tint text-accent-orange flex items-center justify-center">
              <span
                className="material-symbols-outlined text-[20px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                star
              </span>
            </span>
          </div>
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-display text-display-lg-mobile text-deep-blue tabular-nums">
              {stats == null
                ? '—'
                : Number(stats.total_reviews) > 0 && stats.avg_rating != null
                  ? Number(stats.avg_rating).toFixed(1)
                  : 'No rating'}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              {stats?.total_reviews == null ? '—' : `${stats.total_reviews} reviews`}
            </span>
          </div>
        </article>

        <article className="h-full bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Verification status
            </span>
            <span className="w-9 h-9 rounded bg-deep-blue-tint text-deep-blue flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                verified_user
              </span>
            </span>
          </div>
          <div className="flex items-center">
            <span
              role="status"
              className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full ${
                verificationBadge?.bg || 'bg-light-surface-subtle text-light-on-surface-variant'
              }`}
            >
              {verificationBadge ? (
                <>
                  <span
                    className={`w-2 h-2 rounded-full ${verificationBadge.dot}`}
                    aria-hidden="true"
                  />
                  <span className="font-label text-label-md">{verificationBadge.label}</span>
                </>
              ) : (
                <span className="font-label text-label-md">
                  {verificationStatus || 'Unavailable'}
                </span>
              )}
            </span>
          </div>
        </article>
      </section>

      {/* Today's Jobs List */}
      <section className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Today&apos;s jobs
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Scheduled appointments for today
          </p>
        </div>

        {loadError ? (
          <div role="alert" className="rounded bg-light-surface border border-light-outline-variant p-gutter-md font-body text-body-md text-light-on-surface-variant">
            Today&apos;s jobs could not be loaded.
          </div>
        ) : todaysJobs.length === 0 ? (
          <div className="rounded bg-light-surface border border-light-outline-variant p-gutter-md font-body text-body-md text-light-on-surface-variant">
            No jobs scheduled for today yet. New customer bookings for today will show up here.
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant">
            {todaysJobs.map((job) => {
              const badge = JOB_STATUS_BADGE[job.status];
              return (
                <div
                  key={job.id}
                  className="py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-md">
                    <span className="font-title text-title-md text-deep-blue tabular-nums w-28 shrink-0">
                      {job.scheduled_slot}
                    </span>
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-light-on-surface">
                        {job.service_name}
                      </span>
                      <span className="font-body text-body-md text-light-on-surface-variant inline-flex items-center gap-gutter-xs">
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          location_on
                        </span>
                        {job.customer_name}
                        {job.city ? ` · ${job.city}` : ''}
                      </span>
                    </div>
                  </div>
                  <span
                    role="status"
                    className={`self-start sm:self-auto inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full ${
                      badge?.bg || 'bg-light-surface-subtle text-light-on-surface-variant'
                    }`}
                  >
                    {badge?.dot && (
                      <span className={`w-2 h-2 rounded-full ${badge.dot}`} aria-hidden="true" />
                    )}
                    <span className="font-label text-label-md">
                      {badge?.label || job.status || 'Status unavailable'}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Profile and Documents Section */}
      <section
        id="profile-documents"
        className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start"
      >
        {/* Left: Profile Details Form */}
        <form
          onSubmit={handleProfileSave}
          className="lg:col-span-6 bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md"
        >
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Profile and Documents
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Keep your trade skills, experience, and service radius up to date.
            </p>
          </div>

          {profileFeedback.text && (
            <div
              role="status"
              className={`rounded p-gutter-md font-label text-label-md flex items-center gap-gutter-sm ${
                profileFeedback.type === 'error'
                  ? 'bg-status-cancelled text-on-status-cancelled'
                  : 'bg-status-completed text-on-status-completed'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {profileFeedback.type === 'error' ? 'error' : 'check_circle'}
              </span>
              <span>{profileFeedback.text}</span>
            </div>
          )}

          {/* Skills Input + Tag Preview */}
          <div className="flex flex-col gap-gutter-xs">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Skills (comma-separated)
              </span>
              <input
                type="text"
                placeholder="List your skills"
                value={profileForm.skills}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, skills: e.target.value })
                }
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
              />
            </label>
            {skillTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-gutter-xs mt-gutter-xs">
                {skillTags.map((tag, idx) => (
                  <span
                    key={`${tag}-${idx}`}
                    className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-deep-blue-tint text-on-deep-blue-tint font-label text-label-sm"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Service Area & Years of Experience */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Service area
              </span>
              <input
                type="text"
                placeholder="Enter your service area"
                value={profileForm.service_area}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, service_area: e.target.value })
                }
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Years of experience
              </span>
              <input
                type="number"
                min="0"
                max="60"
                value={profileForm.experience_years}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    experience_years: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface tabular-nums focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
              />
            </label>
          </div>

          <div className="rounded-md border border-light-outline-variant bg-light-surface p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
              <div>
                <h3 className="font-label text-label-md text-light-on-surface">
                  Location for distance search
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Set your base coordinates so nearby customers can find you.
                </p>
              </div>
              <button
                type="button"
                onClick={handleUseProfileLocation}
                disabled={locatingProfile}
                className="self-start sm:self-auto min-h-[40px] px-gutter-md rounded border border-deep-blue text-deep-blue hover:bg-deep-blue-tint font-label text-label-md disabled:opacity-60"
              >
                {locatingProfile ? 'Locating…' : 'Use my location'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface">Latitude</span>
                <input
                  type="number"
                  min="-90"
                  max="90"
                  step="any"
                  value={profileForm.latitude}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, latitude: e.target.value })
                  }
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface">Longitude</span>
                <input
                  type="number"
                  min="-180"
                  max="180"
                  step="any"
                  value={profileForm.longitude}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, longitude: e.target.value })
                  }
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                />
              </label>
            </div>
            {locationFeedback && (
              <p role="status" className="font-body text-body-md text-light-on-surface-variant">
                {locationFeedback}
              </p>
            )}
          </div>

          {/* Service Radius Slider */}
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <label
                htmlFor="radius-slider"
                className="font-label text-label-md text-light-on-surface"
              >
                Service radius
              </label>
              <span className="font-label text-label-md text-deep-blue tabular-nums">
                  {profileForm.service_radius ? `${profileForm.service_radius} km` : 'Not set'}
              </span>
            </div>
            <input
              id="radius-slider"
              type="number"
              min="1"
              max="100"
              value={profileForm.service_radius}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  service_radius: e.target.value,
                })
              }
              className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface tabular-nums focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
            />
          </div>

          {/* Bio */}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Short bio (optional)
            </span>
            <textarea
              rows={3}
              placeholder="Tell customers about your trade background and tools."
              value={profileForm.bio}
              onChange={(e) =>
                setProfileForm({ ...profileForm, bio: e.target.value })
              }
              className="w-full px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={savingProfile || Boolean(loadError)}
            className="self-start inline-flex items-center justify-center min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-deep-blue text-on-deep-blue hover:bg-light-on-primary-container disabled:opacity-60 transition-colors duration-150 font-label text-label-lg"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* Right: Document Upload & Verification Statuses */}
        <div className="lg:col-span-6 bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md">
          <div>
            <h3 className="font-title text-title-lg text-light-on-surface">
              ID Proof &amp; Certificates
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Upload clear photos or PDFs of your ID and trade certificates for admin verification.
            </p>
          </div>

          {/* Document Type Selector */}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Document type
            </span>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
            >
              <option value="Government ID Proof">Government ID Proof</option>
              <option value="Trade Certificate">Trade Certificate</option>
              <option value="License / Insurance">License / Insurance</option>
            </select>
          </label>

          {/* Dropzone */}
          <label className="rounded-md border-2 border-dashed border-light-outline-variant bg-light-surface hover:border-deep-blue p-gutter-lg flex flex-col items-center justify-center text-center gap-gutter-xs cursor-pointer transition-colors duration-150">
            <span className="w-10 h-10 rounded-full bg-deep-blue-tint text-deep-blue flex items-center justify-center">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                cloud_upload
              </span>
            </span>
            <span className="font-label text-label-lg text-deep-blue">
              {uploadingDoc
                ? 'Uploading document...'
                : 'Click to upload ID proof or certificate'}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              PDF, JPG, or PNG up to 2 MB
            </span>
            <input
              type="file"
              className="sr-only"
              accept=".pdf,.jpg,.jpeg,.png"
              disabled={uploadingDoc}
              onChange={handleDocumentSelect}
            />
          </label>

          {docFeedback.text && (
            <div
              role="status"
              className={`rounded p-gutter-md font-label text-label-md flex items-center gap-gutter-sm ${
                docFeedback.type === 'error'
                  ? 'bg-status-cancelled text-on-status-cancelled'
                  : 'bg-status-completed text-on-status-completed'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {docFeedback.type === 'error' ? 'error' : 'check_circle'}
              </span>
              <span>{docFeedback.text}</span>
            </div>
          )}

          {/* Uploaded Documents List */}
          <div className="flex flex-col gap-gutter-sm">
            {loadError ? (
              <p role="alert" className="font-body text-body-md text-light-on-surface-variant">
                Document data is unavailable.
              </p>
            ) : documents.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                No documents uploaded yet. Upload your ID proof or certificate above to start verification.
              </p>
            ) : (
              documents.map((doc) => {
                const badge = DOC_STATUS_BADGE[doc.status];
                const fileName = doc.file_path?.split('/').pop() || doc.doc_type;
                return (
                  <div
                    key={doc.id}
                    className="rounded border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`material-symbols-outlined text-[20px] shrink-0 ${
                          doc.status === 'rejected' ? 'text-error' : 'text-deep-blue'
                        }`}
                        aria-hidden="true"
                      >
                        {doc.doc_type?.toLowerCase().includes('id')
                          ? 'badge'
                          : 'workspace_premium'}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <a
                          href={`${API_ORIGIN}/${doc.file_path}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-label text-label-md text-light-on-surface hover:text-deep-blue hover:underline truncate"
                        >
                          {fileName}
                        </a>
                        <span
                          className={`font-label text-label-sm ${
                            doc.status === 'rejected' && doc.admin_note
                              ? 'text-error'
                              : 'text-light-on-surface-variant'
                          }`}
                        >
                          {doc.status === 'rejected' && doc.admin_note
                            ? doc.admin_note
                            : doc.doc_type}
                        </span>
                      </div>
                    </div>
                    <span
                      role="status"
                      className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full shrink-0 ${
                        badge?.bg || 'bg-light-surface-subtle text-light-on-surface-variant'
                      }`}
                    >
                      {badge?.dot && (
                        <span
                          className={`w-2 h-2 rounded-full ${badge.dot}`}
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-label text-label-sm">
                        {badge?.label || doc.status || 'Status unavailable'}
                      </span>
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
