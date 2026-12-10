import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';

const API_ORIGIN = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const inputClass =
  'w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none';

function parseCoordinates(value) {
  if (!value) return null;
  const match = value.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!match) return null;

  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }
  return { latitude, longitude };
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function getPhotoUrl(photoPath) {
  if (!photoPath) return '';
  if (/^https?:\/\//i.test(photoPath)) return photoPath;
  return `${API_ORIGIN}/${photoPath.replace(/^\/+/, '')}`;
}

function getRequestErrorMessage(error, fallback) {
  if (typeof error?.response?.data?.message === 'string') {
    return error.response.data.message;
  }
  if (
    error instanceof Error &&
    error.message.startsWith('The server returned an invalid')
  ) {
    return error.message;
  }
  return fallback;
}

export default function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialLocation = searchParams.get('location') || '';
  const categoryFromUrl = searchParams.get('category') || '';
  const [categories, setCategories] = useState([]);
  const [providers, setProviders] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(categoryFromUrl);
  const requestedProviderId = searchParams.get('providerId');
  const [searchText, setSearchText] = useState('');
  const [minimumRating, setMinimumRating] = useState('0');
  const [maximumPrice, setMaximumPrice] = useState(null);
  const [radius, setRadius] = useState(25);
  const [sort, setSort] = useState(
    () => (parseCoordinates(initialLocation) ? 'nearest' : 'top_rated')
  );
  const [coordinates, setCoordinates] = useState(() =>
    parseCoordinates(initialLocation)
  );
  const [locationLabel, setLocationLabel] = useState(initialLocation);
  const [locationError, setLocationError] = useState('');
  const [locating, setLocating] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');
  const [providersError, setProvidersError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setSelectedCategory(categoryFromUrl);
  }, [categoryFromUrl]);

  useEffect(() => {
    let ignore = false;

    async function loadCategories() {
      setLoadingCategories(true);
      setCategoriesError('');
      try {
        const response = await api.get('/categories');
        if (!Array.isArray(response.data?.categories)) {
          throw new Error('The server returned an invalid category list.');
        }
        if (!ignore) setCategories(response.data.categories);
      } catch (error) {
        if (!ignore) {
          setCategories([]);
          setCategoriesError(
            getRequestErrorMessage(
              error,
              'Unable to load service categories. Please try again.'
            )
          );
        }
      } finally {
        if (!ignore) setLoadingCategories(false);
      }
    }

    loadCategories();
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    let ignore = false;

    async function loadProviders() {
      setLoadingProviders(true);
      setProvidersError('');
      const params = new URLSearchParams();
      if (selectedCategory) params.set('category', selectedCategory);
      params.set('sort', sort);
      if (coordinates) {
        params.set('lat', String(coordinates.latitude));
        params.set('lng', String(coordinates.longitude));
        params.set('radius', String(radius));
      }

      try {
        const response = await api.get(`/providers?${params.toString()}`);
        if (!Array.isArray(response.data?.providers)) {
          throw new Error('The server returned an invalid provider list.');
        }
        if (!ignore) setProviders(response.data.providers);
      } catch (error) {
        if (!ignore) {
          setProviders([]);
          setProvidersError(
            getRequestErrorMessage(
              error,
              'Unable to find providers right now. Please try again.'
            )
          );
        }
      } finally {
        if (!ignore) setLoadingProviders(false);
      }
    }

    loadProviders();
    return () => {
      ignore = true;
    };
  }, [selectedCategory, coordinates, radius, sort, reloadKey]);

  const filteredProviders = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return providers.filter((provider) => {
      const searchableText = [
        provider.full_name,
        provider.skills,
        provider.categories,
        provider.service_area,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return (
        (!query || searchableText.includes(query)) &&
        (!requestedProviderId || String(provider.id) === requestedProviderId) &&
        Number(provider.avg_rating) >= Number(minimumRating) &&
        (maximumPrice == null ||
          (provider.starting_price != null &&
            Number(provider.starting_price) <= maximumPrice))
      );
    });
  }, [providers, searchText, minimumRating, maximumPrice, requestedProviderId]);

  function useCurrentLocation() {
    setLocationError('');
    if (!navigator.geolocation) {
      setLocationError('Location detection is not supported by this browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextCoordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setCoordinates(nextCoordinates);
        setLocationLabel(
          `${nextCoordinates.latitude.toFixed(5)}, ${nextCoordinates.longitude.toFixed(5)}`
        );
        setSort((currentSort) =>
          currentSort === 'top_rated' ? 'nearest' : currentSort
        );
        setLocating(false);
      },
      () => {
        setLocationError('Location permission was denied. Allow location access or continue without distance filtering.');
        setLocating(false);
      },
      { timeout: 8000 }
    );
  }

  function resetFilters() {
    setSelectedCategory('');
    setSearchText('');
    setMinimumRating('0');
    setMaximumPrice(null);
    setRadius(25);
    setSort(coordinates ? 'nearest' : 'top_rated');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('category');
    setSearchParams(nextParams, { replace: true });
  }

  function selectCategory(category) {
    setSelectedCategory(category);
    const nextParams = new URLSearchParams(searchParams);
    if (category) {
      nextParams.set('category', category);
    } else {
      nextParams.delete('category');
    }
    setSearchParams(nextParams, { replace: true });
  }

  const activeCategory = categories.find(
    (category) => category.slug === selectedCategory || category.name === selectedCategory
  );

  return (
    <div className="min-h-screen py-gutter-xl px-gutter-md sm:px-gutter-lg">
      <div className="max-w-[1200px] mx-auto flex flex-col gap-gutter-lg">
        <header>
          <h1 className="font-headline text-headline-lg text-deep-blue">Local Services</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Browse verified pros nearby, compare starting prices, and find the right specialist.
          </p>
        </header>

        <section className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-md shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm" role="group" aria-label="Service categories">
              <button
                type="button"
                aria-pressed={!selectedCategory}
                onClick={() => selectCategory('')}
                className={`min-h-[40px] px-gutter-md py-gutter-xs rounded-full font-label text-label-md transition-colors duration-state-change ${
                  !selectedCategory
                    ? 'bg-deep-blue text-on-deep-blue'
                    : 'bg-light-surface border border-light-outline-variant text-light-on-surface hover:border-deep-blue'
                }`}
              >
                All
              </button>
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  aria-pressed={
                    selectedCategory === category.slug ||
                    selectedCategory === category.name
                  }
                  onClick={() => selectCategory(category.slug)}
                  className={`min-h-[40px] px-gutter-md py-gutter-xs rounded-full font-label text-label-md transition-colors duration-state-change ${
                    selectedCategory === category.slug ||
                    selectedCategory === category.name
                      ? 'bg-deep-blue text-on-deep-blue'
                      : 'bg-light-surface border border-light-outline-variant text-light-on-surface hover:border-deep-blue'
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>

            <label className="w-full lg:w-80 relative flex items-center">
              <span className="sr-only">Search providers or skills</span>
              <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant absolute left-gutter-md pointer-events-none" aria-hidden="true">
                search
              </span>
              <input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Search by name or skill..."
                className="w-full min-h-[44px] pl-11 pr-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface placeholder:text-light-outline focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[18px] text-deep-blue" aria-hidden="true">
                location_on
              </span>
              <span className="font-body text-body-md text-light-on-surface-variant">
                {coordinates
                  ? `Searching near ${locationLabel}`
                  : locationLabel
                    ? `${locationLabel} · use current location for distance results`
                    : 'Set your location to search by distance'}
              </span>
              <button
                type="button"
                onClick={useCurrentLocation}
                disabled={locating}
                className="min-h-[40px] px-gutter-md rounded border border-deep-blue text-deep-blue hover:bg-deep-blue-tint font-label text-label-md disabled:opacity-60"
              >
                {locating ? 'Locating…' : 'Use my location'}
              </button>
            </div>
            {locationError && (
              <p role="alert" className="font-body text-body-md text-error">
                {locationError}
              </p>
            )}
          </div>
          {categoriesError && (
            <div role="alert" className="flex flex-wrap items-center gap-gutter-sm">
              <p className="font-body text-body-md text-error">{categoriesError}</p>
              <button
                type="button"
                onClick={() => setReloadKey((current) => current + 1)}
                className="min-h-[40px] px-gutter-md rounded border border-error/40 font-label text-label-md text-error"
              >
                Try again
              </button>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <aside className="lg:col-span-4 xl:col-span-3 bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col gap-gutter-lg">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-light-on-surface">Filters</h2>
              <button
                type="button"
                onClick={resetFilters}
                className="font-label text-label-md text-deep-blue hover:underline"
              >
                Reset
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Sort by</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className={inputClass}
              >
                <option value="nearest" disabled={!coordinates}>Nearest</option>
                <option value="top_rated">Top rated</option>
                <option value="lowest_price">Lowest price</option>
              </select>
              {!coordinates && (
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Set your location to sort by distance.
                </span>
              )}
            </label>

            <fieldset className="flex flex-col gap-gutter-xs">
              <legend className="font-label text-label-md text-light-on-surface">
                Minimum rating
              </legend>
              {[
                ['0', 'Any rating'],
                ['4.5', '4.5★ & up'],
                ['4.9', '4.9★ & up'],
              ].map(([value, label]) => (
                <label key={value} className="inline-flex items-center gap-gutter-sm cursor-pointer">
                  <input
                    type="radio"
                    name="minimum-rating"
                    value={value}
                    checked={minimumRating === value}
                    onChange={(event) => setMinimumRating(event.target.value)}
                    className="text-deep-blue focus:ring-deep-blue"
                  />
                  <span className="font-body text-body-md text-light-on-surface">
                    {label}
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label htmlFor="maximum-price" className="font-label text-label-md text-light-on-surface">
                  Maximum price
                </label>
                <span className="font-label text-label-md text-deep-blue tabular-nums">
                  {maximumPrice == null ? 'Any' : `${formatCurrency(maximumPrice)} max`}
                </span>
              </div>
              <input
                id="maximum-price"
                type="number"
                min="0"
                step="any"
                value={maximumPrice ?? ''}
                placeholder="No limit"
                onChange={(event) => {
                  if (event.target.value === '') {
                    setMaximumPrice(null);
                    return;
                  }
                  const value = Number(event.target.value);
                  setMaximumPrice(
                    Number.isFinite(value) && value >= 0 ? value : null
                  );
                }}
                className={inputClass}
              />
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Distance</span>
              <select
                value={radius}
                onChange={(event) => setRadius(Number(event.target.value))}
                disabled={!coordinates}
                className={`${inputClass} disabled:bg-light-surface-subtle disabled:text-light-on-surface-variant`}
              >
                <option value="50">Within 50 km</option>
                <option value="25">Within 25 km</option>
                <option value="10">Within 10 km</option>
                <option value="5">Within 5 km</option>
              </select>
            </label>

            <div className="pt-gutter-sm border-t border-light-outline-variant">
              <label className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-light-on-surface">Verified only</span>
                <input
                  type="checkbox"
                  checked
                  disabled
                  aria-describedby="verified-only-help"
                  className="w-5 h-5 rounded text-deep-blue focus:ring-deep-blue"
                />
              </label>
              <p id="verified-only-help" className="mt-gutter-xs font-body text-body-md text-light-on-surface-variant">
                Search results include approved providers only.
              </p>
            </div>
          </aside>

          <section className="lg:col-span-8 xl:col-span-9 flex flex-col gap-gutter-md" aria-labelledby="provider-results-title">
            <div className="flex items-center justify-between gap-gutter-md">
              <p id="provider-results-title" className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                {loadingProviders
                  ? 'Finding providers…'
                  : `Showing ${filteredProviders.length} ${filteredProviders.length === 1 ? 'pro' : 'pros'}${activeCategory ? ` for ${activeCategory.name}` : ''}`}
              </p>
              {coordinates && (
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Distances shown in km
                </span>
              )}
            </div>

            {loadingCategories && categories.length === 0 && !categoriesError && (
              <p role="status" className="font-body text-body-md text-light-on-surface-variant">
                Loading service categories…
              </p>
            )}

            {providersError ? (
              <div
                role="alert"
                className="rounded-md border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled flex flex-col gap-gutter-sm"
              >
                <p>{providersError}</p>
                <button
                  type="button"
                  onClick={() => setReloadKey((current) => current + 1)}
                  className="self-start min-h-[40px] px-gutter-md rounded border border-error/40 font-label text-label-md"
                >
                  Try again
                </button>
              </div>
            ) : loadingProviders ? (
              <div role="status" className="rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-xl text-center text-light-on-surface-variant">
                Loading verified providers…
              </div>
            ) : filteredProviders.length === 0 ? (
              <div className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-[32px] text-light-on-surface-variant" aria-hidden="true">
                  search_off
                </span>
                <p className="font-title text-title-md text-light-on-surface">
                  No pros match your current filters
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Try clearing or loosening one or more filters.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {filteredProviders.map((provider) => {
                  const photoUrl = getPhotoUrl(provider.photo_path);
                  return (
                    <article
                      key={provider.id}
                      className="bg-light-surface-card rounded-md border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-lg"
                    >
                      <div className="flex items-start gap-gutter-md min-w-0">
                        {photoUrl ? (
                          <img
                            src={photoUrl}
                            alt=""
                            className="w-20 h-20 rounded-md object-cover border border-light-outline-variant shrink-0"
                          />
                        ) : (
                          <span className="w-20 h-20 rounded-md bg-deep-blue-tint text-deep-blue flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[34px]" aria-hidden="true">
                              person
                            </span>
                          </span>
                        )}
                        <div className="flex flex-col gap-gutter-xs min-w-0">
                          <div className="flex flex-wrap items-center gap-gutter-sm">
                            <h3 className="font-title text-title-lg text-light-on-surface">
                              {provider.full_name}
                            </h3>
                            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-status-completed text-on-status-completed">
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                verified_user
                              </span>
                              <span className="font-label text-label-sm">Verified</span>
                            </span>
                          </div>
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {[provider.categories, provider.skills].filter(Boolean).join(' · ')}
                          </p>
                          {(provider.service_area || provider.experience_years > 0) && (
                            <p className="font-body text-body-md text-light-on-surface-variant">
                              {[
                                provider.service_area,
                                provider.experience_years > 0
                                  ? `${provider.experience_years} years experience`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                            {Number(provider.total_reviews) > 0 &&
                            provider.avg_rating != null ? (
                              <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface tabular-nums">
                                <span className="material-symbols-outlined text-[18px] text-accent-orange" aria-hidden="true">
                                  star
                                </span>
                                {Number(provider.avg_rating).toFixed(1)}
                                {` (${Number(provider.total_reviews)} ${Number(provider.total_reviews) === 1 ? 'review' : 'reviews'})`}
                              </span>
                            ) : (
                              <span className="font-label text-label-sm text-light-on-surface-variant">
                                No reviews yet
                              </span>
                            )}
                            {provider.distance_km != null && (
                              <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant tabular-nums">
                                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                                  location_on
                                </span>
                                {Number(provider.distance_km).toFixed(1)} km away
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 sm:text-right border-t sm:border-t-0 border-light-outline-variant pt-gutter-md sm:pt-0">
                        <span className="block font-label text-label-sm text-light-on-surface-variant">
                          Starting price
                        </span>
                        <span className="font-headline text-headline-md text-deep-blue tabular-nums">
                          {provider.starting_price == null
                            ? 'Price unavailable'
                            : formatCurrency(provider.starting_price)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
