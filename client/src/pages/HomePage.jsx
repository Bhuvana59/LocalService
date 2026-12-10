import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';

/**
 * Home Page
 * Reference: stitch_localfix_design_system_ui/home/code.html
 * Loads categories and top-rated verified providers from Supabase via Express API.
 */
export default function HomePage() {
  const navigate = useNavigate();

  // API data state
  const [categories, setCategories] = useState([]);
  const [topProviders, setTopProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Hero search state
  const [selectedCategory, setSelectedCategory] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [locationHint, setLocationHint] = useState('');
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function fetchHomeData() {
      setLoading(true);
      setLoadError('');
      try {
        const [catRes, provRes] = await Promise.all([
          api.get('/categories'),
          api.get('/providers/top'),
        ]);

        if (ignore) return;
        const fetchedCategories = catRes.data?.categories || [];
        setCategories(fetchedCategories);
        setTopProviders(provRes.data?.providers || []);

        if (fetchedCategories.length > 0) {
          setSelectedCategory(fetchedCategories[0].slug);
        }
      } catch (err) {
        if (!ignore) {
          setLoadError(
            err.response?.data?.message ||
              'Could not load services right now. Check the API and database connection.'
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    fetchHomeData();
    return () => {
      ignore = true;
    };
  }, []);

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setLocationHint('Location detection is not supported by your browser. Enter your city or area manually.');
      return;
    }

    setLocating(true);
    setLocationHint('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(4);
        const lng = position.coords.longitude.toFixed(4);
        setLocationInput(`${lat}, ${lng}`);
        setLocationHint('Detected your current coordinates. You can also type a neighborhood name.');
        setLocating(false);
      },
      () => {
        setLocationHint('Location permission was denied. Please type your city or neighborhood.');
        setLocating(false);
      },
      { timeout: 8000 }
    );
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedCategory) params.set('category', selectedCategory);
    if (locationInput.trim()) params.set('location', locationInput.trim());

    const queryString = params.toString();
    navigate(queryString ? `/services?${queryString}` : '/services');
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-deep-blue-tint border-b border-light-outline-variant py-section px-gutter-md sm:px-gutter-lg">
        <div className="max-w-[1200px] mx-auto flex flex-col items-center text-center gap-gutter-lg">
          <div className="max-w-3xl flex flex-col gap-gutter-md">
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-deep-blue">
              Find a trusted plumber or electrician near you
            </h1>
            <p className="font-body text-body-lg text-on-deep-blue-tint max-w-2xl mx-auto">
              Compare verified local pros, see upfront rates, and book a same-day home visit in minutes.
            </p>
          </div>

          {/* Hero Search Bar Card */}
          <form
            onSubmit={handleSearchSubmit}
            className="w-full max-w-4xl bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-md shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-stretch text-left"
          >
            {/* Service Type Dropdown */}
            <label className="md:col-span-4 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Service type
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[20px] text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                  aria-hidden="true"
                >
                  build
                </span>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full min-h-[48px] pl-11 pr-gutter-lg py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                >
                  <option value="">All services</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            {/* Location Input + Use My Location */}
            <div className="md:col-span-5 flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label
                  htmlFor="hero-location-input"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Location
                </label>
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={locating}
                  className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-deep-blue hover:underline disabled:opacity-60 rounded"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    my_location
                  </span>
                  <span>{locating ? 'Locating...' : 'Use my location'}</span>
                </button>
              </div>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[20px] text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                  aria-hidden="true"
                >
                  location_on
                </span>
                <input
                  id="hero-location-input"
                  type="text"
                  placeholder="Enter neighborhood or city"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  className="w-full min-h-[48px] pl-11 pr-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface placeholder:text-light-outline focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                />
              </div>
            </div>

            {/* Search CTA */}
            <div className="md:col-span-3 flex items-end">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-lg py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover active:scale-[0.99] transition-all duration-150 shadow-sm font-label text-label-lg"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  search
                </span>
                <span>Search</span>
              </button>
            </div>
          </form>

          {locationHint && (
            <div
              role="status"
              className="rounded-md px-gutter-md py-gutter-sm bg-light-surface-card border border-light-outline-variant text-deep-blue font-label text-label-md"
            >
              {locationHint}
            </div>
          )}
        </div>
      </section>

      {/* API Error Banner */}
      {loadError && (
        <div className="max-w-[1200px] mx-auto px-gutter-md sm:px-gutter-lg pt-gutter-lg">
          <div
            role="alert"
            className="rounded-md p-gutter-md bg-status-cancelled text-on-status-cancelled flex items-center gap-gutter-sm"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              error
            </span>
            <span className="font-label text-label-md">{loadError}</span>
          </div>
        </div>
      )}

      {/* Popular Services Grid */}
      <section className="py-section px-gutter-md sm:px-gutter-lg">
        <div className="max-w-[1200px] mx-auto flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-lg text-light-on-surface">
                Popular Services
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Choose a trade to browse verified local specialists.
              </p>
            </div>
            <Link
              to="/services"
              className="font-label text-label-lg text-deep-blue hover:underline inline-flex items-center gap-gutter-xs"
            >
              <span>View all services</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-32 rounded-md bg-light-surface-card border border-light-outline-variant p-gutter-lg animate-pulse"
                />
              ))}
            </div>
          ) : categories.length === 0 ? (
            <div className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg text-light-on-surface-variant font-body text-body-md">
              No service categories found yet. Run <code>database/seed.sql</code> to populate categories.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {categories.map((cat, idx) => {
                const isOrangeTint = idx % 3 === 1;
                return (
                  <Link
                    key={cat.id}
                    to={`/services?category=${encodeURIComponent(cat.slug)}`}
                    className="h-full bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] hover:border-deep-blue hover:shadow-[0_10px_24px_-4px_rgba(31,78,121,0.12)] transition-all duration-150 flex items-start gap-gutter-md"
                  >
                    <span
                      className={`w-12 h-12 rounded-md flex items-center justify-center shrink-0 ${
                        isOrangeTint
                          ? 'bg-accent-orange-tint text-on-accent-orange-tint'
                          : 'bg-deep-blue-tint text-deep-blue'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                        {cat.icon || 'home_repair_service'}
                      </span>
                    </span>
                    <div className="flex flex-col gap-gutter-xs">
                      <h3 className="font-title text-title-lg text-light-on-surface">
                        {cat.name}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {cat.description}
                      </p>
                      <span className="font-label text-label-md text-deep-blue tabular-nums">
                        {cat.service_count === 0
                          ? 'No services available'
                          : `${cat.service_count} services${
                              cat.min_price == null
                                ? ''
                                : ` · From ₹${Number(cat.min_price).toFixed(0)}`
                            }`}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* How It Works (3 Steps) */}
      <section className="bg-light-surface-card border-y border-light-outline-variant py-section px-gutter-md sm:px-gutter-lg">
        <div className="max-w-[1200px] mx-auto flex flex-col gap-gutter-xl">
          <div className="text-center max-w-2xl mx-auto flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-lg text-light-on-surface">
              How it works
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant">
              Three straightforward steps from finding a pro to a finished job.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <div className="bg-light-surface rounded-md border border-light-outline-variant p-gutter-lg flex flex-col items-start gap-gutter-md">
              <span className="w-12 h-12 rounded-full bg-deep-blue text-on-deep-blue flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  search
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Search
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Pick the service you need and enter your neighborhood to see vetted pros nearby.
                </p>
              </div>
            </div>

            <div className="bg-light-surface rounded-md border border-light-outline-variant p-gutter-lg flex flex-col items-start gap-gutter-md">
              <span className="w-12 h-12 rounded-full bg-accent-orange text-on-accent-orange flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  calendar_today
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Book
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Choose an open time slot with transparent rates and confirm your booking in seconds.
                </p>
              </div>
            </div>

            <div className="bg-light-surface rounded-md border border-light-outline-variant p-gutter-lg flex flex-col items-start gap-gutter-md">
              <span className="w-12 h-12 rounded-full bg-deep-blue text-on-deep-blue flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  task_alt
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Get it done
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Track your booking status from Confirmed to Completed and rate your experience.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Top-Rated Providers Row */}
      <section className="py-section px-gutter-md sm:px-gutter-lg">
        <div className="max-w-[1200px] mx-auto flex flex-col gap-gutter-lg">
          <div>
            <h2 className="font-headline text-headline-lg text-light-on-surface">
              Top-rated providers
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Verified professionals with top ratings in your area.
            </p>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-56 rounded-md bg-light-surface-card border border-light-outline-variant p-gutter-lg animate-pulse"
                />
              ))}
            </div>
          ) : topProviders.length === 0 ? (
            <div className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No verified pros are listed yet. Providers appear here once an admin sets their verification status to approved.
              </p>
              <Link
                to="/login"
                className="inline-flex items-center justify-center min-h-[44px] px-gutter-md rounded bg-deep-blue text-on-deep-blue font-label text-label-md shrink-0"
              >
                Register as a Pro
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
              {topProviders.map((pro) => (
                <article
                  key={pro.id}
                  className="h-full bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="w-14 h-14 rounded-full bg-deep-blue-tint text-deep-blue flex items-center justify-center font-headline text-title-lg border border-light-outline-variant">
                        {pro.full_name ? (
                          pro.full_name.slice(0, 2).toUpperCase()
                        ) : (
                          <span className="material-symbols-outlined" aria-hidden="true">
                            person
                          </span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-status-completed text-on-status-completed">
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                          verified_user
                        </span>
                        <span className="font-label text-label-sm">Verified</span>
                      </span>
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <h3 className="font-title text-title-lg text-light-on-surface">
                        {pro.full_name || 'Name not provided'}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {pro.skills || 'Skills not listed'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-gutter-sm text-light-on-surface-variant pt-gutter-xs border-t border-light-outline-variant">
                      {Number(pro.total_reviews) > 0 && pro.avg_rating != null ? (
                        <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface tabular-nums">
                          <span
                            className="material-symbols-outlined text-[18px] text-accent-orange"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                            aria-hidden="true"
                          >
                            star
                          </span>
                          {Number(pro.avg_rating).toFixed(1)} ({pro.total_reviews})
                        </span>
                      ) : (
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          No reviews yet
                        </span>
                      )}
                      <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                        {pro.service_area || 'Service area not provided'}
                      </span>
                    </div>
                  </div>

                  <Link
                    to={`/services?providerId=${pro.id}`}
                    className="w-full inline-flex items-center justify-center min-h-[44px] px-gutter-md py-gutter-sm rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover transition-colors duration-150 font-label text-label-lg"
                  >
                    Book Pro
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
