import { useState } from 'react';
import api from '../services/api';

const INITIAL_FORM = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

const INPUT_CLASS =
  'w-full min-h-[44px] rounded border border-light-outline-variant bg-light-surface-card px-gutter-md py-gutter-sm text-body-md text-light-on-surface placeholder:text-light-outline focus:border-deep-blue focus:outline-none focus:ring-2 focus:ring-deep-blue-tint';

function validateContactForm(form) {
  const errors = {};
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!form.name.trim()) errors.name = 'Enter your name.';
  else if (form.name.trim().length > 120) {
    errors.name = 'Name must be 120 characters or fewer.';
  }

  if (!form.email.trim()) errors.email = 'Enter your email address.';
  else if (
    form.email.trim().length > 191 ||
    !emailPattern.test(form.email.trim())
  ) {
    errors.email = 'Enter a valid email address.';
  }

  if (!form.subject.trim()) errors.subject = 'Enter a subject.';
  else if (form.subject.trim().length > 180) {
    errors.subject = 'Subject must be 180 characters or fewer.';
  }

  if (!form.message.trim()) errors.message = 'Enter a message.';
  else if (form.message.trim().length > 5000) {
    errors.message = 'Message must be 5000 characters or fewer.';
  }

  return errors;
}

export default function ContactPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submissionError, setSubmissionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [sending, setSending] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setSubmissionError('');
    setSuccessMessage('');
  }

  async function submitMessage(event) {
    event.preventDefault();
    const nextErrors = validateContactForm(form);
    setErrors(nextErrors);
    setSubmissionError('');
    setSuccessMessage('');
    if (Object.keys(nextErrors).length > 0) return;

    setSending(true);
    try {
      const response = await api.post('/contact', {
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      setSuccessMessage(
        response.data.message || 'Thanks for reaching out. Your message has been received.'
      );
      setForm(INITIAL_FORM);
      setErrors({});
    } catch (error) {
      setErrors(error.response?.data?.errors || {});
      setSubmissionError(
        error.response?.data?.message ||
          'We could not send your message. Please try again in a moment.'
      );
    } finally {
      setSending(false);
    }
  }

  function fieldError(field) {
    return errors[field] ? (
      <span id={`contact-${field}-error`} role="alert" className="font-label text-label-sm text-error">
        {errors[field]}
      </span>
    ) : null;
  }

  return (
    <div className="px-gutter-md py-section sm:px-gutter-lg">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-gutter-xl">
        <header className="flex max-w-2xl flex-col gap-gutter-xs">
          <h1 className="font-display text-display-lg-mobile text-deep-blue md:text-display-lg">
            Contact us
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Have a question about a booking, billing, or joining as a LocalFix pro? Send us a note and our team will reply as soon as possible.
          </p>
        </header>

        <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
          <section className="flex flex-col gap-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] sm:p-gutter-xl lg:col-span-7">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Send us a message
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Fill out the form below and our support team will get back to you.
              </p>
            </div>

            {successMessage && (
              <div
                role="status"
                className="flex items-start gap-gutter-sm rounded-md bg-status-completed p-gutter-md text-on-status-completed"
              >
                <span className="material-symbols-outlined mt-0.5 shrink-0 text-[22px]" aria-hidden="true">
                  check_circle
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-title-md">Message sent!</span>
                  <span className="font-body text-body-md">{successMessage}</span>
                </div>
              </div>
            )}

            {submissionError && (
              <div
                role="alert"
                className="rounded-md border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled"
              >
                {submissionError}
              </div>
            )}

            <form noValidate onSubmit={submitMessage} className="flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Full name</span>
                  <input
                    className={INPUT_CLASS}
                    name="name"
                    type="text"
                    autoComplete="name"
                    maxLength={120}
                    placeholder="Enter your full name"
                    value={form.name}
                    onChange={updateField}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'contact-name-error' : undefined}
                  />
                  {fieldError('name')}
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Email address</span>
                  <input
                    className={INPUT_CLASS}
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    maxLength={191}
                    placeholder="Enter your email"
                    value={form.email}
                    onChange={updateField}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'contact-email-error' : undefined}
                  />
                  {fieldError('email')}
                </label>
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Subject</span>
                <input
                  className={INPUT_CLASS}
                  name="subject"
                  type="text"
                  maxLength={180}
                  placeholder="Enter a subject"
                  value={form.subject}
                  onChange={updateField}
                  aria-invalid={Boolean(errors.subject)}
                  aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                />
                {fieldError('subject')}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Message</span>
                <textarea
                  className={`${INPUT_CLASS} min-h-32 resize-y`}
                  name="message"
                  rows={5}
                  maxLength={5000}
                  placeholder="Describe your request"
                  value={form.message}
                  onChange={updateField}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? 'contact-message-error' : undefined}
                />
                {fieldError('message')}
              </label>

              <button
                type="submit"
                disabled={sending}
                className="inline-flex min-h-12 w-full items-center justify-center gap-gutter-sm self-start rounded bg-accent-orange px-gutter-xl py-gutter-sm text-on-accent-orange shadow-sm transition-colors duration-150 hover:bg-accent-orange-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {sending ? 'hourglass_top' : 'send'}
                </span>
                <span className="font-label text-label-lg">
                  {sending ? 'Sending…' : 'Send'}
                </span>
              </button>
            </form>
          </section>

          <aside className="flex flex-col gap-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] sm:p-gutter-xl lg:col-span-5">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Support details
            </h2>

            <div className="flex items-start gap-gutter-md">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-deep-blue-tint text-deep-blue">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  mail
                </span>
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Contact
                </span>
                <span className="font-title text-title-md text-deep-blue">
                  Use the form to send a message.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-gutter-md">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-accent-orange-tint text-on-accent-orange-tint">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  schedule
                </span>
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Response time
                </span>
                <span className="font-body text-body-md text-light-on-surface">
                  We aim to reply as soon as possible during support hours.
                </span>
              </div>
            </div>

            <div className="flex min-h-[176px] flex-col items-center justify-center gap-gutter-sm overflow-hidden rounded-md border border-light-outline-variant bg-deep-blue-tint p-gutter-md text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-deep-blue text-on-deep-blue shadow-sm">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  support_agent
                </span>
              </span>
              <p className="font-label text-label-lg text-deep-blue">LocalFix Support</p>
              <p className="font-label text-label-sm text-on-deep-blue-tint">
                Here to help with your service journey
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
