import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../services/api';

const STAT_CARDS = [
  { key: 'total_users', label: 'Total users', icon: 'group', tone: 'bg-deep-blue-tint text-deep-blue' },
  { key: 'total_providers', label: 'Total providers', icon: 'engineering', tone: 'bg-deep-blue-tint text-deep-blue' },
  { key: 'total_bookings', label: 'Total bookings', icon: 'event_available', tone: 'bg-accent-orange-tint text-on-accent-orange-tint' },
  { key: 'total_revenue', label: 'Total revenue', icon: 'payments', tone: 'bg-status-completed text-on-status-completed' },
];

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatWeekday(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(
    new Date(`${value}T00:00:00`)
  );
}

function formatJoinedDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value));
}

function getInitials(name) {
  return (name || '')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let ignore = false;

    async function loadDashboard() {
      setLoading(true);
      setLoadError('');
      try {
        const response = await api.get('/admin/dashboard');
        if (!ignore) {
          setDashboard({
            stats: response.data?.stats || null,
            bookings_per_day: response.data?.bookings_per_day || [],
            popular_services: response.data?.popular_services || [],
            awaiting_approval: response.data?.awaiting_approval || [],
          });
        }
      } catch (error) {
        if (!ignore) {
          setLoadError(
            error.response?.data?.message ||
              'Unable to load dashboard data. Please refresh or check your server connection.'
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

  const bookingsPerDay = dashboard?.bookings_per_day || [];
  const popularServices = dashboard?.popular_services || [];
  const awaitingApproval = dashboard?.awaiting_approval || [];

  return (
    <div className="max-w-[1200px] w-full mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-lg text-deep-blue">Admin Overview</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Platform activity, booking volume, and provider verification queue.
          </p>
        </div>
        <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-card border border-light-outline-variant font-label text-label-md text-light-on-surface-variant self-start sm:self-auto">
          <span className="material-symbols-outlined text-[18px] text-deep-blue" aria-hidden="true">
            schedule
          </span>
          Last 7 days
        </span>
      </header>

      {loadError && (
        <div role="alert" className="rounded-md border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled">
          {loadError}
        </div>
      )}

      <section aria-label="Platform statistics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
        {STAT_CARDS.map((card) => (
          <article
            key={card.key}
            className="min-h-36 bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col justify-between gap-gutter-sm"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant">
                {card.label}
              </span>
              <span className={`w-9 h-9 rounded flex items-center justify-center ${card.tone}`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {card.icon}
                </span>
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-display text-display-lg-mobile text-deep-blue tabular-nums">
                {loading
                  ? '—'
                  : dashboard?.stats?.[card.key] == null
                    ? '—'
                  : card.key === 'total_revenue'
                    ? formatCurrency(dashboard.stats[card.key])
                    : Number(dashboard.stats[card.key]).toLocaleString()}
              </span>
              {card.key === 'total_providers' && (
                <span className="font-label text-label-sm text-on-status-pending bg-status-pending px-gutter-sm py-0.5 rounded-full tabular-nums whitespace-nowrap">
                  {loading || dashboard?.stats?.pending_providers == null
                    ? '— pending'
                    : `${Number(dashboard.stats.pending_providers).toLocaleString()} pending`}
                </span>
              )}
            </div>
          </article>
        ))}
      </section>

      <section id="charts" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-7 min-h-[360px] bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">Bookings per day</h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Confirmed and completed bookings this week
              </p>
            </div>
            <span className="font-title text-title-md text-deep-blue tabular-nums whitespace-nowrap">
              Avg {loading || loadError || bookingsPerDay.length === 0
                ? '—'
                : Math.round(
                    bookingsPerDay.reduce(
                      (sum, day) => sum + Number(day.bookings || 0),
                      0
                    ) / dashboard.bookings_per_day.length
                  )}
              /day
            </span>
          </div>
          <div className="w-full h-[260px]" role="img" aria-label="Line chart of confirmed and completed bookings per day">
            {loading ? (
              <div className="h-full rounded bg-light-surface animate-pulse" />
            ) : loadError ? (
              <div className="h-full flex items-center justify-center text-center font-body text-body-md text-light-on-surface-variant">
                Booking data is unavailable.
              </div>
            ) : bookingsPerDay.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center font-body text-body-md text-light-on-surface-variant">
                No booking data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bookingsPerDay} margin={{ top: 12, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid stroke="#DEE3EC" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatWeekday}
                    tick={{ fill: '#43474A', fontSize: 12 }}
                    axisLine={{ stroke: '#DEE3EC' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#43474A', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip
                    labelFormatter={(value) =>
                      value
                        ? new Intl.DateTimeFormat(undefined, {
                            weekday: 'long',
                            month: 'short',
                            day: 'numeric',
                          }).format(new Date(`${value}T00:00:00`))
                        : ''
                    }
                    formatter={(value) => [value, 'Bookings']}
                    contentStyle={{
                      borderRadius: 8,
                      borderColor: '#DEE3EC',
                      fontFamily: 'Inter, sans-serif',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="bookings"
                    stroke="#1F4E79"
                    strokeWidth={3}
                    activeDot={{ r: 6, fill: '#F28C28' }}
                    dot={{ r: 4, fill: '#1F4E79', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="lg:col-span-5 min-h-[360px] bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Popular services</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Bookings by trade category
            </p>
          </div>
          <div className="w-full flex-1 min-h-[260px]" role="img" aria-label="Bar chart of bookings by service category">
            {loading ? (
              <div className="h-full rounded bg-light-surface animate-pulse" />
            ) : loadError ? (
              <div className="h-full flex items-center justify-center text-center font-body text-body-md text-light-on-surface-variant">
                Service data is unavailable.
              </div>
            ) : popularServices.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center font-body text-body-md text-light-on-surface-variant">
                No booking data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={popularServices}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 8, bottom: 4 }}
                >
                  <CartesianGrid stroke="#DEE3EC" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: '#43474A', fontSize: 12 }}
                    axisLine={{ stroke: '#DEE3EC' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="service"
                    width={88}
                    tick={{ fill: '#43474A', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [value, 'Bookings']}
                    contentStyle={{
                      borderRadius: 8,
                      borderColor: '#DEE3EC',
                      fontFamily: 'Inter, sans-serif',
                    }}
                  />
                  <Bar dataKey="bookings" fill="#1F4E79" radius={[0, 6, 6, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>
      </section>

      <section id="awaiting-approval" className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Providers awaiting approval
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Inspect submitted ID proof and trade certificates before activating provider profiles.
          </p>
        </div>

        <div className="divide-y divide-light-outline-variant">
          {loading ? (
            <p role="status" className="py-gutter-lg text-body-md text-light-on-surface-variant">
              Loading provider applications…
            </p>
          ) : loadError ? (
            <p role="alert" className="py-gutter-lg text-body-md text-light-on-surface-variant">
              Provider application data is unavailable.
            </p>
          ) : awaitingApproval.length === 0 ? (
            <p className="py-gutter-lg text-body-md text-light-on-surface-variant">
              No providers are waiting for approval.
            </p>
          ) : (
            awaitingApproval.map((provider) => (
              <div
                key={provider.provider_id}
                className="py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  {provider.photo_path ? (
                    <img
                      src={`${(import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '')}/${provider.photo_path.replace(/^\/+/, '')}`}
                      alt=""
                      className="w-12 h-12 rounded-full object-cover border border-light-outline-variant shrink-0"
                    />
                  ) : (
                    <span className="w-12 h-12 rounded-full bg-deep-blue-tint text-deep-blue flex items-center justify-center font-label text-label-md shrink-0">
                      {provider.full_name ? (
                        getInitials(provider.full_name)
                      ) : (
                        <span className="material-symbols-outlined" aria-hidden="true">
                          person
                        </span>
                      )}
                    </span>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface truncate">
                      {provider.full_name}
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      {[provider.skills, provider.service_area].filter(Boolean).join(' · ')}
                      {` · ${Number(provider.document_count)} ${Number(provider.document_count) === 1 ? 'document' : 'documents'}`}
                      {provider.created_at ? ` · Joined ${formatJoinedDate(provider.created_at)}` : ''}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-gutter-sm self-start sm:self-auto">
                  <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-status-pending text-on-status-pending">
                    <span className="w-2 h-2 rounded-full bg-status-pending-dot" aria-hidden="true" />
                    <span className="font-label text-label-sm">Pending</span>
                  </span>
                  <Link
                    to={`/admin/users?providerId=${provider.provider_id}`}
                    className="min-h-[40px] px-gutter-lg py-gutter-xs rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover font-label text-label-md shadow-sm inline-flex items-center justify-center"
                  >
                    Review
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
