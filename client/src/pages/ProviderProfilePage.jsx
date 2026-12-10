import { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const API_ORIGIN = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

function getPhotoUrl(photoPath) {
  if (!photoPath) return '';
  if (/^https?:\/\//i.test(photoPath)) return photoPath;
  return `${API_ORIGIN}/${photoPath.replace(/^\/+/, '')}`;
}

function createFormValues(user, provider) {
  return {
    full_name: user.full_name || '',
    email: user.email || '',
    phone: user.phone || '',
    bio: provider.bio || '',
    languages: provider.languages || '',
    service_area: provider.service_area || '',
  };
}

const inputClass =
  'w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none';
const labelClass =
  'font-label text-label-md text-light-on-surface';

export default function ProviderProfilePage() {
  const { updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(null);
  const [password, setPassword] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [photoPreview, setPhotoPreview] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    return () => {
      if (photoPreview.startsWith('blob:')) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  useEffect(() => {
    let ignore = false;

    async function loadProfile() {
      try {
        const response = await api.get('/users/me');
        if (ignore) return;
        const nextProfile = {
          user: response.data.user,
          provider: response.data.provider,
        };
        setProfile(nextProfile);
        setForm(createFormValues(nextProfile.user, nextProfile.provider));
      } catch (err) {
        if (!ignore) {
          setFeedback({
            type: 'error',
            text:
              err.response?.data?.message ||
              'Unable to load your profile. Please check your connection.',
          });
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadProfile();
    return () => {
      ignore = true;
    };
  }, []);

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function updatePassword(event) {
    const { name, value } = event.target;
    setPassword((current) => ({ ...current, [name]: value }));
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFeedback({ type: '', text: '' });
    setPhotoPreview(URL.createObjectURL(file));
    setUploadingPhoto(true);
    const data = new FormData();
    data.append('photo', file);

    try {
      const response = await api.post('/users/me/photo', data);
      const photoPath = response.data.photo_path;
      setProfile((current) => ({
        ...current,
        user: { ...current.user, photo_path: photoPath },
      }));
      updateUser({ photo_path: photoPath });
      setPhotoPreview('');
      setFeedback({ type: 'success', text: 'Profile photo updated successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not upload your profile photo.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    setFeedback({ type: '', text: '' });

    const changingPassword = Object.values(password).some(Boolean);
    if (changingPassword) {
      if (!password.currentPassword || !password.newPassword || !password.confirmPassword) {
        setFeedback({ type: 'error', text: 'Complete all password fields to change your password.' });
        return;
      }
      if (password.newPassword.length < 8 || password.newPassword.length > 72) {
        setFeedback({ type: 'error', text: 'New password must be between 8 and 72 characters.' });
        return;
      }
      if (password.newPassword !== password.confirmPassword) {
        setFeedback({ type: 'error', text: 'New password and confirmation do not match.' });
        return;
      }
    }

    setSaving(true);
    let passwordChanged = false;
    try {
      if (changingPassword) {
        await api.put('/users/me/password', {
          currentPassword: password.currentPassword,
          newPassword: password.newPassword,
        });
        passwordChanged = true;
        setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }

      const response = await api.put('/users/me', form);
      const nextProfile = {
        user: response.data.user,
        provider: response.data.provider,
      };
      setProfile(nextProfile);
      setForm(createFormValues(nextProfile.user, nextProfile.provider));
      updateUser({
        full_name: nextProfile.user.full_name,
        email: nextProfile.user.email,
        phone: nextProfile.user.phone,
        photo_path: nextProfile.user.photo_path,
        provider: {
          ...profile.provider,
          ...nextProfile.provider,
        },
      });
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setFeedback({ type: 'success', text: 'Profile changes saved successfully.' });
    } catch (err) {
      const message =
        err.response?.data?.message || 'Could not save your profile. Please try again.';
      setFeedback({
        type: 'error',
        text: passwordChanged
          ? `Password changed, but the profile could not be saved: ${message}`
          : message,
      });
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    if (!profile) return;
    setForm(createFormValues(profile.user, profile.provider));
    setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPhotoPreview('');
    setFeedback({ type: '', text: '' });
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-gutter-xl text-light-on-surface-variant" role="status">
        Loading your profile...
      </div>
    );
  }

  if (!profile || !form) {
    return (
      <div className="max-w-4xl mx-auto py-gutter-xl">
        <p className="rounded-md border border-error/30 bg-error/5 p-gutter-md text-error" role="alert">
          {feedback.text || 'Unable to load your profile.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-gutter-md min-h-[44px] px-gutter-lg rounded border border-light-outline-variant bg-light-surface-card font-label text-label-md"
        >
          Try again
        </button>
      </div>
    );
  }

  const photoUrl = photoPreview || getPhotoUrl(profile.user.photo_path);
  const verificationLabel =
    profile.provider.verification_status === 'approved' ? 'Verified' : 'Pending verification';
  const initials = profile.user.full_name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-deep-blue">Provider Profile</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Manage your public profile, contact details, service area, and account security.
        </p>
      </header>

      <section className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-lg">
        <div className="flex items-center gap-gutter-lg min-w-0">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={`${profile.user.full_name} profile`}
              className="w-24 h-24 rounded-full object-cover border-2 border-deep-blue shrink-0"
            />
          ) : (
            <div
              aria-label={`${profile.user.full_name} profile photo`}
              className="w-24 h-24 rounded-full bg-deep-blue-tint text-deep-blue border-2 border-deep-blue shrink-0 flex items-center justify-center font-headline text-headline-md"
            >
              {initials}
            </div>
          )}
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-light-on-surface truncate">
                {profile.user.full_name}
              </h2>
              <span
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${
                  profile.provider.verification_status === 'approved'
                    ? 'bg-status-completed text-on-status-completed'
                    : 'bg-status-pending text-on-status-pending'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {profile.provider.verification_status === 'approved'
                    ? 'verified_user'
                    : 'schedule'}
                </span>
                {verificationLabel}
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {profile.provider.skills || 'Service provider'}
              {profile.provider.service_area ? ` · ${profile.provider.service_area}` : ''}
            </p>
          </div>
        </div>

        <label className="self-start sm:self-center inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-gutter-lg py-gutter-sm rounded border border-deep-blue text-deep-blue hover:bg-deep-blue-tint font-label text-label-md cursor-pointer transition-colors">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            photo_camera
          </span>
          <span>{uploadingPhoto ? 'Uploading...' : 'Change photo'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={handlePhotoChange}
            disabled={uploadingPhoto}
            aria-label="Upload a profile photo"
          />
        </label>
      </section>

      <form onSubmit={handleSave} className="flex flex-col gap-gutter-lg">
        <section className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface">Personal details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>Full name</span>
              <input
                name="full_name"
                type="text"
                autoComplete="name"
                required
                maxLength={120}
                value={form.full_name}
                onChange={updateForm}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>Phone number</span>
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                minLength={7}
                maxLength={25}
                value={form.phone}
                onChange={updateForm}
                className={inputClass}
              />
            </label>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className={labelClass}>Email address</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={191}
              value={form.email}
              onChange={updateForm}
              className={inputClass}
            />
          </label>
        </section>

        <section className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface">Business details</h2>
          <label className="flex flex-col gap-gutter-xs">
            <span className={labelClass}>Bio</span>
            <textarea
              name="bio"
              rows={3}
              maxLength={2000}
              value={form.bio}
              onChange={updateForm}
              className={`${inputClass} min-h-0`}
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>Languages</span>
              <input
                name="languages"
                type="text"
                maxLength={255}
                value={form.languages}
                onChange={updateForm}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>Service area</span>
              <input
                name="service_area"
                type="text"
                maxLength={255}
                value={form.service_area}
                onChange={updateForm}
                className={inputClass}
              />
            </label>
          </div>
        </section>

        <section className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Change password</h2>
            <p className="mt-gutter-xs font-body text-body-md text-light-on-surface-variant">
              Leave these fields blank if you do not want to change your password.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>Current password</span>
              <input
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                value={password.currentPassword}
                onChange={updatePassword}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>New password</span>
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={password.newPassword}
                onChange={updatePassword}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className={labelClass}>Confirm new password</span>
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={password.confirmPassword}
                onChange={updatePassword}
                className={inputClass}
              />
            </label>
          </div>
        </section>

        {feedback.text && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-md p-gutter-md flex items-center gap-gutter-sm font-label text-label-md ${
              feedback.type === 'error'
                ? 'bg-error/10 text-error'
                : 'bg-status-completed text-on-status-completed'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {feedback.type === 'error' ? 'error' : 'check_circle'}
            </span>
            {feedback.text}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={handleCancel}
            disabled={saving || uploadingPhoto}
            className="min-h-[48px] px-gutter-xl py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-light-on-surface hover:bg-light-surface-subtle font-label text-label-lg disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploadingPhoto}
            className="min-h-[48px] px-gutter-xl py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-blue shadow-sm font-label text-label-lg disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
