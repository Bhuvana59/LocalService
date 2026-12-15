import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api, { API_ORIGIN } from '../services/api';

const inputClass =
  'w-full min-h-[44px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-card text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none';
const BOOKING_PROTECTION_FEE = 50;
const BOOKING_STATUS_STEPS = [
  ['pending', 'Pending'],
  ['accepted', 'Confirmed'],
  ['in_progress', 'In Progress'],
  ['completed', 'Completed'],
];

function getLocalDateValue() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function formatTimeLabel(value) {
  const legacyTime = value.match(/^\s*\d{1,2}:\d{2}\s*(?:AM|PM)\b/i);
  if (legacyTime) return legacyTime[0].trim();
  const [hours, minutes] = value.split(':').map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return value;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatBookingDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
}

function formatReviewDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
}

function getBookingStatusLabel(status) {
  const labels = {
    pending: 'Pending',
    accepted: 'Confirmed',
    in_progress: 'In Progress',
    completed: 'Completed',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
  };
  return labels[status] || status;
}

function getBookingStatusClasses(status) {
  const classes = {
    pending: 'bg-status-pending text-on-status-pending',
    accepted: 'bg-status-confirmed text-on-status-confirmed',
    in_progress: 'bg-status-in-progress text-on-status-in-progress',
    completed: 'bg-status-completed text-on-status-completed',
    rejected: 'bg-status-cancelled text-on-status-cancelled',
    cancelled: 'bg-status-cancelled text-on-status-cancelled',
  };
  return classes[status] || 'bg-light-surface-subtle text-light-on-surface-variant';
}

function getServiceAmount(service) {
  if (!service) return 0;
  const price = Number(service.custom_price);
  const duration = Number(service.duration_mins);
  if (!Number.isFinite(price) || !Number.isFinite(duration)) return 0;
  return service.price_type === 'hourly'
    ? Number((price * duration / 60).toFixed(2))
    : price;
}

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
  const { user } = useAuth();
  const initialLocation = searchParams.get('location') || '';
  const initialManualArea = searchParams.get('area') || '';
  const categoryFromUrl = searchParams.get('category') || '';
  const initialCoordinates =
    parseCoordinates(initialLocation) ||
    parseCoordinates(
      `${searchParams.get('lat') || ''}, ${searchParams.get('lng') || ''}`
    );
  const initialLocationLabel =
    searchParams.get('location_label') ||
    (initialCoordinates ? 'Selected location' : initialLocation);
  const initialLocationInput = parseCoordinates(initialLocation)
    ? ''
    : initialLocation;
  const [categories, setCategories] = useState([]);
  const [providers, setProviders] = useState([]);
  const [reviewsProvider, setReviewsProvider] = useState(null);
  const [providerReviews, setProviderReviews] = useState([]);
  const [providerReviewsLoading, setProviderReviewsLoading] = useState(false);
  const [providerReviewsError, setProviderReviewsError] = useState('');
  const [providerReviewsReloadKey, setProviderReviewsReloadKey] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState(categoryFromUrl);
  const requestedProviderId = searchParams.get('providerId');
  const [searchText, setSearchText] = useState('');
  const [minimumRating, setMinimumRating] = useState('0');
  const [maximumPrice, setMaximumPrice] = useState(null);
  const [radius, setRadius] = useState(25);
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [sort, setSort] = useState(
    () => (initialCoordinates ? 'nearest' : 'top_rated')
  );
  const [coordinates, setCoordinates] = useState(initialCoordinates);
  const [manualArea, setManualArea] = useState(initialManualArea);
  const [locationInput, setLocationInput] = useState(initialLocationInput);
  const [locationLabel, setLocationLabel] = useState(initialLocationLabel);
  const [locationSearchOpen, setLocationSearchOpen] = useState(
    Boolean(initialLocationInput)
  );
  const [locationError, setLocationError] = useState('');
  const [locationNotice, setLocationNotice] = useState('');
  const [geocoding, setGeocoding] = useState(false);
  const [locationResults, setLocationResults] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');
  const [providersError, setProvidersError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState('browse');
  const [myBookings, setMyBookings] = useState([]);
  const [myBookingsLoading, setMyBookingsLoading] = useState(false);
  const [myBookingsError, setMyBookingsError] = useState('');
  const [myBookingsReloadKey, setMyBookingsReloadKey] = useState(0);
  const [activeBookingAction, setActiveBookingAction] = useState(null);
  const [bookingActionForm, setBookingActionForm] = useState({
    date: getLocalDateValue(),
    start_time: '',
    rating: '',
    comment: '',
    subject: '',
    description: '',
  });
  const [bookingActionMessage, setBookingActionMessage] = useState(null);
  const [bookingActionSubmitting, setBookingActionSubmitting] = useState(false);
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleSlotsLoading, setRescheduleSlotsLoading] = useState(false);
  const [rescheduleSlotsError, setRescheduleSlotsError] = useState('');
  const [bookingProvider, setBookingProvider] = useState(null);
  const [bookingServiceId, setBookingServiceId] = useState('');
  const [bookingDate, setBookingDate] = useState(getLocalDateValue);
  const [bookingSlots, setBookingSlots] = useState([]);
  const [bookingStartTime, setBookingStartTime] = useState('');
  const [bookingSlotsLoading, setBookingSlotsLoading] = useState(false);
  const [bookingSlotsError, setBookingSlotsError] = useState('');
  const [bookingReloadKey, setBookingReloadKey] = useState(0);
  const [bookingAddress, setBookingAddress] = useState({
    address_line: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [bookingDescription, setBookingDescription] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState(null);
  const selectedBookingService = bookingProvider?.services?.find(
    (service) => String(service.id) === bookingServiceId
  );
  const reschedulingBooking =
    activeBookingAction?.type === 'reschedule'
      ? myBookings.find(
          (booking) => booking.id === activeBookingAction.bookingId
        )
      : null;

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
      params.set('verified_only', String(verifiedOnly));
      if (coordinates) {
        params.set('lat', String(coordinates.latitude));
        params.set('lng', String(coordinates.longitude));
        params.set('radius', String(radius));
      }
      if (manualArea) params.set('area', manualArea);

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
  }, [selectedCategory, coordinates, manualArea, radius, sort, verifiedOnly, reloadKey]);

  useEffect(() => {
    if (!reviewsProvider) return undefined;

    let ignore = false;
    async function loadProviderReviews() {
      setProviderReviewsLoading(true);
      setProviderReviewsError('');
      try {
        const response = await api.get(`/providers/${reviewsProvider.id}/reviews`);
        if (!Array.isArray(response.data?.reviews)) {
          throw new Error('The server returned an invalid reviews list.');
        }
        if (!ignore) setProviderReviews(response.data.reviews);
      } catch (error) {
        if (!ignore) {
          setProviderReviews([]);
          setProviderReviewsError(
            getRequestErrorMessage(error, 'Unable to load provider reviews.')
          );
        }
      } finally {
        if (!ignore) setProviderReviewsLoading(false);
      }
    }

    loadProviderReviews();
    return () => {
      ignore = true;
    };
  }, [reviewsProvider?.id, providerReviewsReloadKey]);

  useEffect(() => {
    if (
      !bookingProvider ||
      !bookingServiceId ||
      bookingProvider.verification_status !== 'approved'
    ) {
      setBookingSlots([]);
      setBookingStartTime('');
      setBookingSlotsError('');
      return undefined;
    }

    let ignore = false;
    async function loadBookingSlots() {
      setBookingSlotsLoading(true);
      setBookingSlotsError('');
      setBookingStartTime('');
      try {
        const response = await api.get(
          `/providers/${bookingProvider.id}/availability`,
          { params: { date: bookingDate, service_id: bookingServiceId } }
        );
        if (!Array.isArray(response.data?.slots)) {
          throw new Error('The server returned an invalid availability list.');
        }
        if (!ignore) {
          setBookingSlots(response.data.slots);
          setBookingStartTime(response.data.slots[0]?.start_time || '');
        }
      } catch (error) {
        if (!ignore) {
          setBookingSlots([]);
          setBookingSlotsError(
            getRequestErrorMessage(
              error,
              'Unable to load available time slots. Please try again.'
            )
          );
        }
      } finally {
        if (!ignore) setBookingSlotsLoading(false);
      }
    }

    loadBookingSlots();
    return () => {
      ignore = true;
    };
  }, [bookingProvider?.id, bookingProvider?.verification_status, bookingServiceId, bookingDate, bookingReloadKey]);

  useEffect(() => {
    if (activeTab !== 'bookings' || user?.role !== 'customer') {
      setMyBookings([]);
      setMyBookingsError('');
      setMyBookingsLoading(false);
      return undefined;
    }

    let ignore = false;
    async function loadMyBookings() {
      setMyBookingsLoading(true);
      setMyBookings([]);
      setMyBookingsError('');
      try {
        const response = await api.get('/bookings/my');
        if (!Array.isArray(response.data?.bookings)) {
          throw new Error('The server returned an invalid bookings list.');
        }
        if (!ignore) setMyBookings(response.data.bookings);
      } catch (error) {
        if (!ignore) {
          setMyBookingsError(
            getRequestErrorMessage(error, 'Unable to load your bookings.')
          );
        }
      } finally {
        if (!ignore) setMyBookingsLoading(false);
      }
    }

    loadMyBookings();
    return () => {
      ignore = true;
    };
  }, [activeTab, user?.id, user?.role, myBookingsReloadKey]);

  useEffect(() => {
    if (!reschedulingBooking || !bookingActionForm.date) {
      setRescheduleSlots([]);
      setRescheduleSlotsError('');
      setRescheduleSlotsLoading(false);
      return undefined;
    }

    let ignore = false;
    async function loadRescheduleSlots() {
      setRescheduleSlotsLoading(true);
      setRescheduleSlotsError('');
      setBookingActionForm((current) => ({ ...current, start_time: '' }));
      try {
        const response = await api.get(
          `/providers/${reschedulingBooking.provider_id}/availability`,
          {
            params: {
              date: bookingActionForm.date,
              service_id: reschedulingBooking.service_id,
            },
          }
        );
        if (!Array.isArray(response.data?.slots)) {
          throw new Error('The server returned an invalid availability list.');
        }
        if (!ignore) {
          setRescheduleSlots(response.data.slots);
          setBookingActionForm((current) => ({
            ...current,
            start_time: response.data.slots[0]?.start_time || '',
          }));
        }
      } catch (error) {
        if (!ignore) {
          setRescheduleSlots([]);
          setRescheduleSlotsError(
            getRequestErrorMessage(
              error,
              'Unable to load available time slots.'
            )
          );
        }
      } finally {
        if (!ignore) setRescheduleSlotsLoading(false);
      }
    }

    loadRescheduleSlots();
    return () => {
      ignore = true;
    };
  }, [
    reschedulingBooking?.id,
    reschedulingBooking?.provider_id,
    reschedulingBooking?.service_id,
    bookingActionForm.date,
  ]);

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

  function openBookingPanel(provider) {
    setBookingProvider(provider);
    setBookingServiceId(String(provider.services?.[0]?.id || ''));
    setBookingDate(getLocalDateValue());
    setBookingSlots([]);
    setBookingStartTime('');
    setBookingSlotsError('');
    setBookingAddress({
      address_line: '',
      city: '',
      state: '',
      pincode: '',
    });
    setBookingDescription('');
    setBookingFeedback(null);
  }

  function closeBookingPanel() {
    if (bookingSubmitting) return;
    setBookingProvider(null);
    setBookingFeedback(null);
  }

  function updateBookingAddress(field, value) {
    setBookingAddress((current) => ({ ...current, [field]: value }));
  }

  async function submitBooking(event) {
    event.preventDefault();
    if (
      !bookingProvider ||
      !selectedBookingService ||
      user?.role !== 'customer' ||
      bookingSubmitting ||
      !bookingStartTime
    ) {
      return;
    }

    setBookingSubmitting(true);
    setBookingFeedback(null);
    try {
      const response = await api.post('/bookings', {
        provider_id: bookingProvider.id,
        service_id: selectedBookingService.id,
        date: bookingDate,
        start_time: bookingStartTime,
        address: bookingAddress,
        description: bookingDescription,
      });
      setBookingFeedback({
        type: 'success',
        text: response.data?.message || 'Booking request sent.',
      });
      setBookingStartTime('');
      setBookingReloadKey((current) => current + 1);
    } catch (error) {
      setBookingFeedback({
        type: 'error',
        text:
          error.response?.data?.message ||
          'Unable to submit your booking. Please try again.',
      });
      if (error.response?.status === 409) {
        setBookingReloadKey((current) => current + 1);
      }
    } finally {
      setBookingSubmitting(false);
    }
  }

  function applyLocation(location, searchValue, areaQuery = '') {
    const nextCoordinates = {
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
    };
    setCoordinates(nextCoordinates);
    setLocationLabel(location.label);
    setLocationInput(searchValue);
    setManualArea(areaQuery);
    setLocationError('');
    setLocationNotice('');
    setLocationResults([]);
    setLocationSearchOpen(false);
    setSort((currentSort) =>
      currentSort === 'top_rated' ? 'nearest' : currentSort
    );

    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('location', searchValue);
    nextParams.set('lat', String(nextCoordinates.latitude));
    nextParams.set('lng', String(nextCoordinates.longitude));
    nextParams.set('location_label', location.label);
    if (areaQuery) {
      nextParams.set('area', areaQuery);
    } else {
      nextParams.delete('area');
    }
    setSearchParams(nextParams, { replace: true });
  }

  function applyAreaOnlySearch(query, notice) {
    setCoordinates(null);
    setManualArea(query);
    setLocationLabel(query);
    setLocationInput(query);
    setLocationError('');
    setLocationNotice(notice);
    setLocationResults([]);
    setLocationSearchOpen(false);
    setSort('top_rated');

    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('location', query);
    nextParams.set('area', query);
    nextParams.delete('lat');
    nextParams.delete('lng');
    nextParams.delete('location_label');
    setSearchParams(nextParams, { replace: true });
  }

  async function searchLocations(query) {
    setGeocoding(true);
    setLocationError('');
    setLocationNotice('');
    setLocationResults([]);
    try {
      const response = await api.get('/geocode', { params: { q: query } });
      if (!Array.isArray(response.data?.locations)) {
        throw new Error('The server returned an invalid location list.');
      }
      if (response.data.locations.length === 0) {
        applyAreaOnlySearch(
          query,
          `No map match found. Searching providers by service area for "${query}"; distances are unavailable for this search.`
        );
      } else if (response.data.locations.length === 1) {
        const [location] = response.data.locations;
        applyLocation(location, location.label, query);
      } else {
        setLocationResults(response.data.locations);
      }
    } catch (error) {
      const lookupError = getRequestErrorMessage(
        error,
        'Location lookup is unavailable.'
      );
      applyAreaOnlySearch(
        query,
        `${lookupError} Searching providers by service area for "${query}"; distances are unavailable for this search.`
      );
    } finally {
      setGeocoding(false);
    }
  }

  function setManualLocation(event) {
    event.preventDefault();
    const query = locationInput.trim();
    if (query.length < 2) {
      setLocationError('Enter an area or address to search.');
      return;
    }

    const nextCoordinates = parseCoordinates(query);
    if (nextCoordinates) {
      const label = `${nextCoordinates.latitude.toFixed(5)}, ${nextCoordinates.longitude.toFixed(5)}`;
      applyLocation({ ...nextCoordinates, label }, label);
      return;
    }

    searchLocations(query);
  }

  function resetFilters() {
    setSelectedCategory('');
    setSearchText('');
    setMinimumRating('0');
    setMaximumPrice(null);
    setRadius(25);
    setVerifiedOnly(true);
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

  function openBookingAction(type, booking) {
    if (
      activeBookingAction?.type === type &&
      activeBookingAction.bookingId === booking.id
    ) {
      setActiveBookingAction(null);
      setBookingActionMessage(null);
      return;
    }

    setActiveBookingAction({ type, bookingId: booking.id });
    setBookingActionMessage(null);
    setBookingActionForm({
      date: booking.scheduled_date || getLocalDateValue(),
      start_time: '',
      rating: '',
      comment: '',
      subject: '',
      description: '',
    });
  }

  async function cancelCustomerBooking(booking) {
    if (
      bookingActionSubmitting ||
      !window.confirm('Cancel this booking request?')
    ) {
      return;
    }
    setBookingActionSubmitting(true);
    setBookingActionMessage(null);
    try {
      const response = await api.patch(`/bookings/${booking.id}/cancel`);
      setMyBookings((current) =>
        current.map((item) =>
          item.id === booking.id
            ? { ...item, status: response.data.booking.status }
            : item
        )
      );
      setBookingActionMessage({
        bookingId: booking.id,
        type: 'success',
        text: 'Booking cancelled.',
      });
    } catch (error) {
      setBookingActionMessage({
        bookingId: booking.id,
        type: 'error',
        text: error.response?.data?.message || 'Unable to cancel this booking.',
      });
    } finally {
      setBookingActionSubmitting(false);
    }
  }

  async function submitReschedule(event) {
    event.preventDefault();
    if (!reschedulingBooking || !bookingActionForm.start_time) return;
    setBookingActionSubmitting(true);
    setBookingActionMessage(null);
    try {
      const response = await api.patch(
        `/bookings/${reschedulingBooking.id}/reschedule`,
        {
          date: bookingActionForm.date,
          start_time: bookingActionForm.start_time,
        }
      );
      setMyBookings((current) =>
        current.map((booking) =>
          booking.id === reschedulingBooking.id
            ? { ...booking, ...response.data.booking }
            : booking
        )
      );
      setBookingActionMessage({
        bookingId: reschedulingBooking.id,
        type: 'success',
        text: 'Booking rescheduled.',
      });
      setActiveBookingAction(null);
    } catch (error) {
      setBookingActionMessage({
        bookingId: reschedulingBooking.id,
        type: 'error',
        text: error.response?.data?.message || 'Unable to reschedule this booking.',
      });
    } finally {
      setBookingActionSubmitting(false);
    }
  }

  async function submitBookingReview(event, booking) {
    event.preventDefault();
    if (bookingActionSubmitting) return;
    setBookingActionSubmitting(true);
    setBookingActionMessage(null);
    try {
      const response = await api.post('/reviews', {
        booking_id: booking.id,
        rating: bookingActionForm.rating,
        comment: bookingActionForm.comment,
      });
      setMyBookings((current) =>
        current.map((item) =>
          item.id === booking.id
            ? { ...item, review: response.data.review }
            : item
        )
      );
      if (response.data?.provider) {
        setProviders((current) =>
          current.map((provider) =>
            provider.id === booking.provider_id
              ? {
                  ...provider,
                  avg_rating: response.data.provider.avg_rating,
                  total_reviews: response.data.provider.total_reviews,
                }
              : provider
          )
        );
      }
      setBookingActionMessage({
        bookingId: booking.id,
        type: 'success',
        text: response.data.message || 'Thanks for your review.',
      });
      setActiveBookingAction(null);
    } catch (error) {
      setBookingActionMessage({
        bookingId: booking.id,
        type: 'error',
        text: error.response?.data?.message || 'Unable to submit your review.',
      });
    } finally {
      setBookingActionSubmitting(false);
    }
  }

  async function submitBookingComplaint(event, booking) {
    event.preventDefault();
    if (bookingActionSubmitting) return;
    setBookingActionSubmitting(true);
    setBookingActionMessage(null);
    try {
      const response = await api.post('/complaints', {
        booking_id: booking.id,
        subject: bookingActionForm.subject,
        description: bookingActionForm.description,
      });
      setMyBookings((current) =>
        current.map((item) =>
          item.id === booking.id
            ? { ...item, complaint: response.data.complaint }
            : item
        )
      );
      setBookingActionMessage({
        bookingId: booking.id,
        type: 'success',
        text: 'Your complaint has been sent to LocalFix support.',
      });
      setActiveBookingAction(null);
    } catch (error) {
      setBookingActionMessage({
        bookingId: booking.id,
        type: 'error',
        text: error.response?.data?.message || 'Unable to submit your complaint.',
      });
    } finally {
      setBookingActionSubmitting(false);
    }
  }

  const activeCategory = categories.find(
    (category) => category.slug === selectedCategory || category.name === selectedCategory
  );
  const maximumPriceLimit = 10000;
  const activeBookingCount = myBookings.filter((booking) =>
    ['pending', 'accepted', 'in_progress'].includes(booking.status)
  ).length;

  return (
    <div className="min-h-screen bg-light-surface-subtle py-gutter-lg px-gutter-md sm:px-gutter-lg">
      <div className="max-w-[1200px] mx-auto flex flex-col gap-gutter-lg">
        <header className="flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-headline text-headline-lg text-deep-blue">
              {activeTab === 'browse' ? 'Local Services' : 'My Bookings'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {activeTab === 'browse'
                ? 'Browse verified pros nearby or track your active home service bookings.'
                : 'Review your appointments and manage booking updates.'}
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Customer workspace views"
            className="grid w-full grid-cols-2 gap-gutter-xs rounded-md bg-light-surface-card p-gutter-xs sm:w-auto"
          >
            <button
              id="tab-browse"
              type="button"
              role="tab"
              aria-selected={activeTab === 'browse'}
              aria-controls="panel-browse"
              onClick={() => {
                setActiveTab('browse');
                setActiveBookingAction(null);
                setBookingActionMessage(null);
              }}
              className={`min-h-[44px] whitespace-nowrap rounded px-gutter-md py-gutter-sm font-label text-label-md ${
                activeTab === 'browse'
                  ? 'bg-light-surface-card text-deep-blue shadow-sm'
                  : 'text-light-on-surface-variant hover:text-deep-blue'
              }`}
            >
              Find Services
            </button>
            <button
              id="tab-bookings"
              type="button"
              role="tab"
              aria-selected={activeTab === 'bookings'}
              aria-controls="panel-bookings"
              onClick={() => {
                setActiveTab('bookings');
                setActiveBookingAction(null);
                setBookingActionMessage(null);
              }}
              className={`inline-flex min-h-[44px] items-center justify-center gap-gutter-sm whitespace-nowrap rounded px-gutter-md py-gutter-sm font-label text-label-md ${
                activeTab === 'bookings'
                  ? 'bg-light-surface-card text-deep-blue shadow-sm'
                  : 'text-light-on-surface-variant hover:text-deep-blue'
              }`}
            >
              My Bookings
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-deep-blue px-gutter-xs font-label text-label-sm text-on-deep-blue tabular-nums">
                {activeBookingCount}
              </span>
            </button>
          </div>
        </header>

        {activeTab === 'browse' ? (
          <section
            id="panel-browse"
            role="tabpanel"
            aria-labelledby="tab-browse"
            className="flex flex-col gap-gutter-md"
          >
            <section className="flex flex-col gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-card p-gutter-sm">
              <div className="flex flex-col gap-gutter-sm lg:flex-row lg:items-center lg:justify-between">
              <div
                className="flex flex-wrap items-center gap-gutter-xs"
                role="group"
                aria-label="Service categories"
              >
                <button
                  type="button"
                  aria-pressed={!selectedCategory}
                  onClick={() => selectCategory('')}
                  className={`min-h-[38px] rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change ${
                    !selectedCategory
                      ? 'bg-deep-blue text-on-deep-blue'
                      : 'border border-light-outline-variant bg-light-surface text-light-on-surface hover:border-deep-blue'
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
                    className={`min-h-[38px] rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change ${
                      selectedCategory === category.slug ||
                      selectedCategory === category.name
                        ? 'bg-deep-blue text-on-deep-blue'
                        : 'border border-light-outline-variant bg-light-surface text-light-on-surface hover:border-deep-blue'
                    }`}
                  >
                    {category.name}
                  </button>
                ))}
              </div>

              <div className="flex w-full min-w-0 items-center gap-gutter-xs sm:w-auto sm:shrink-0">
                <label className="relative flex min-w-0 flex-1 items-center sm:w-64 sm:flex-none lg:w-72">
                  <span className="sr-only">Search providers or skills</span>
                  <span className="material-symbols-outlined pointer-events-none absolute left-gutter-sm text-[20px] text-light-on-surface-variant" aria-hidden="true">
                    search
                  </span>
                  <input
                    type="search"
                    value={searchText}
                    onChange={(event) => setSearchText(event.target.value)}
                    placeholder="Search by name or skill..."
                    className="min-h-[40px] w-full rounded-md border border-light-outline-variant bg-light-surface-card py-gutter-xs pl-10 pr-gutter-sm text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                  />
                </label>
                <button
                  type="button"
                  aria-label={locationSearchOpen ? 'Hide area search' : 'Set area or address'}
                  aria-expanded={locationSearchOpen}
                  aria-controls="location-search-panel"
                  title={
                    coordinates || manualArea
                      ? `Searching near ${locationLabel}`
                      : 'Set an area or address'
                  }
                  onClick={() => setLocationSearchOpen((open) => !open)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-gutter-xs rounded-md border px-gutter-sm font-label text-label-sm ${
                    locationSearchOpen
                      ? 'border-deep-blue bg-deep-blue-tint text-deep-blue'
                      : 'border-light-outline-variant bg-light-surface text-light-on-surface hover:border-deep-blue'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    location_on
                  </span>
                  <span className="max-w-24 truncate">
                    {coordinates || manualArea ? locationLabel : 'Area'}
                  </span>
                </button>
              </div>
              </div>

              {locationSearchOpen && (
                <div
                  id="location-search-panel"
                  className="w-full border-t border-light-outline-variant pt-gutter-sm"
                >
                  <form
                    onSubmit={setManualLocation}
                    className="flex flex-col gap-gutter-xs sm:flex-row sm:items-start"
                  >
                    <label className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Area or address
                      </span>
                      <input
                        type="text"
                        value={locationInput}
                        onChange={(event) => {
                          setLocationInput(event.target.value);
                          setLocationResults([]);
                          setLocationError('');
                          setLocationNotice('');
                        }}
                        placeholder="Area, neighborhood, or street address"
                        aria-label="Area or address"
                        aria-describedby={locationError ? 'location-error' : 'location-help'}
                        className={inputClass}
                      />
                      <span id="location-help" className="font-body text-body-sm text-light-on-surface-variant">
                        {coordinates || manualArea
                          ? `Searching near ${locationLabel}.`
                          : 'Set an area to enable distance filters.'}
                      </span>
                    </label>
                    <button
                      type="submit"
                      disabled={geocoding}
                      className="min-h-[44px] shrink-0 rounded bg-deep-blue px-gutter-lg font-label text-label-md text-on-deep-blue hover:bg-light-on-primary-container disabled:opacity-60 sm:mt-6"
                    >
                      {geocoding ? 'Searching…' : 'Set area'}
                    </button>
                  </form>
                  <p className="mt-gutter-xs font-body text-body-sm text-light-on-surface-variant">
                    Location lookup by{' '}
                    <a
                      href="https://www.openstreetmap.org/copyright"
                      target="_blank"
                      rel="noreferrer"
                      className="text-deep-blue underline"
                    >
                      OpenStreetMap contributors
                    </a>
                  </p>
                  {locationResults.length > 0 && (
                    <fieldset className="mt-gutter-sm flex flex-col gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface p-gutter-md">
                      <legend className="font-label text-label-sm text-light-on-surface">
                        Choose the matching location
                      </legend>
                      {locationResults.map((location) => (
                        <button
                          key={location.label}
                          type="button"
                          onClick={() =>
                            applyLocation(location, location.label, locationInput.trim())
                          }
                          className="rounded border border-light-outline-variant px-gutter-md py-gutter-sm text-left font-body text-body-sm text-light-on-surface hover:border-deep-blue hover:bg-deep-blue-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-blue"
                        >
                          {location.label}
                        </button>
                      ))}
                    </fieldset>
                  )}
                </div>
              )}
              {locationNotice && (
                <p
                  role="status"
                  className="w-full rounded-md border border-deep-blue/20 bg-deep-blue-tint p-gutter-sm font-body text-body-sm text-deep-blue"
                >
                  {locationNotice}
                </p>
              )}
              {locationError && (
                <div
                  id="location-error"
                  role="alert"
                  className="flex w-full items-start gap-gutter-sm rounded-md border border-error/30 bg-status-cancelled p-gutter-sm text-on-status-cancelled"
                >
                  <span className="material-symbols-outlined shrink-0" aria-hidden="true">
                    error
                  </span>
                  <p className="min-w-0 break-words font-body text-body-sm">
                    {locationError}
                  </p>
                </div>
              )}
              {categoriesError && (
                <div
                  role="alert"
                  className="flex w-full flex-wrap items-center gap-gutter-sm rounded-md border border-error/30 bg-status-cancelled p-gutter-sm text-on-status-cancelled"
                >
                  <span className="material-symbols-outlined shrink-0" aria-hidden="true">
                    error
                  </span>
                  <p className="min-w-0 flex-1 break-words font-body text-body-sm">
                    {categoriesError}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReloadKey((current) => current + 1)}
                    className="min-h-[40px] rounded border border-on-status-cancelled/30 px-gutter-md font-label text-label-md text-on-status-cancelled hover:bg-on-status-cancelled/10"
                  >
                    Try again
                  </button>
                </div>
              )}
            </section>

        <div className="grid grid-cols-1 items-start gap-gutter-md lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside
            aria-label="Provider filters"
            className="flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-card p-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-light-on-surface">Filters</h2>
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[36px] rounded px-gutter-xs font-label text-label-sm text-deep-blue hover:bg-deep-blue-tint"
              >
                Reset
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface">Sort by</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className={`${inputClass} min-h-[40px]`}
              >
                <option value="nearest" disabled={!coordinates}>Nearest</option>
                <option value="top_rated">Top rated</option>
                <option value="lowest_price">Lowest price</option>
              </select>
            </label>

            <fieldset className="flex flex-col gap-gutter-xs">
              <legend className="mb-gutter-xs font-label text-label-sm text-light-on-surface">
                Minimum rating
              </legend>
              {[
                ['0', 'Any rating'],
                ['4.5', '4.5★ & up'],
                ['4.9', '4.9★ & up'],
              ].map(([value, label]) => (
                <label key={value} className="flex cursor-pointer items-center gap-gutter-sm">
                  <input
                    type="radio"
                    name="minimum-rating"
                    value={value}
                    checked={minimumRating === value}
                    onChange={(event) => setMinimumRating(event.target.value)}
                    className="text-deep-blue focus:ring-deep-blue"
                  />
                  <span className="font-body text-body-sm text-light-on-surface">
                    {label}
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-xs">
                <label htmlFor="maximum-price" className="font-label text-label-sm text-light-on-surface">
                  Maximum price
                </label>
                <span className="font-label text-label-sm text-deep-blue tabular-nums">
                  {maximumPrice == null ? 'Any' : formatCurrency(maximumPrice)}
                </span>
              </div>
              <input
                id="maximum-price"
                type="range"
                min="0"
                max={maximumPriceLimit}
                step="1"
                value={maximumPrice ?? maximumPriceLimit}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setMaximumPrice(value >= maximumPriceLimit ? null : value);
                }}
                aria-label="Maximum price"
                className="h-5 w-full cursor-pointer accent-deep-blue"
              />
              <div className="flex justify-between font-body text-body-xs text-light-on-surface-variant">
                <span>{formatCurrency(0)}</span>
                <span>{formatCurrency(maximumPriceLimit)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="provider-distance-radius"
                className="font-label text-label-sm text-light-on-surface"
              >
                Distance
              </label>
              <select
                id="provider-distance-radius"
                value={radius}
                onChange={(event) => setRadius(Number(event.target.value))}
                disabled={!coordinates}
                aria-describedby="distance-help"
                className={`${inputClass} min-h-[40px] disabled:bg-light-surface-subtle disabled:text-light-on-surface-variant`}
              >
                <option value="50">Within 50 km</option>
                <option value="25">Within 25 km</option>
                <option value="10">Within 10 km</option>
                <option value="5">Within 5 km</option>
              </select>
              {coordinates ? (
                <span
                  id="distance-help"
                  className="font-body text-body-xs text-light-on-surface-variant"
                >
                  Within {radius} km of selected area.
                </span>
              ) : (
                <div
                  id="distance-help"
                  className="flex flex-wrap items-center justify-between gap-gutter-xs"
                >
                  <span className="font-body text-body-xs text-light-on-surface-variant">
                    Choose an area or address to enable distance filtering.
                  </span>
                  <button
                    type="button"
                    onClick={() => setLocationSearchOpen(true)}
                    aria-controls="location-search-panel"
                    className="min-h-[32px] rounded px-gutter-xs font-label text-label-sm text-deep-blue hover:bg-deep-blue-tint"
                  >
                    Set area
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm">
              <label htmlFor="verified-only" className="flex min-h-[36px] items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface">Verified only</span>
                <input
                  id="verified-only"
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(event) => setVerifiedOnly(event.target.checked)}
                  aria-describedby="verified-only-help"
                  className="h-5 w-5 rounded text-deep-blue focus:ring-deep-blue"
                />
              </label>
              <p id="verified-only-help" className="font-body text-body-xs text-light-on-surface-variant">
                Approved providers only
              </p>
            </div>
          </aside>

          <section className="flex flex-col gap-gutter-md" aria-labelledby="provider-results-title">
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
                Loading providers…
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
                {coordinates && (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Distance results require providers to save their base coordinates. Clear the location to browse providers without distance filtering.
                  </p>
                )}
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Providers must be available and offer an active service to appear.
                </p>
                {verifiedOnly && (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Only approved providers are shown. Turn off “Verified only” to include unapproved providers.
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {filteredProviders.map((provider) => {
                  const photoUrl = getPhotoUrl(provider.photo_path);
                  return (
                    <article
                      key={provider.id}
                      className="flex flex-col justify-between gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-card p-gutter-md transition-colors hover:border-deep-blue/40 sm:flex-row sm:items-center sm:p-gutter-lg"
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
                            <span
                              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full ${
                                provider.verification_status === 'approved'
                                  ? 'bg-status-completed text-on-status-completed'
                                  : provider.verification_status === 'rejected'
                                    ? 'bg-status-cancelled text-on-status-cancelled'
                                    : 'bg-status-pending text-on-status-pending'
                              }`}
                            >
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                {provider.verification_status === 'approved'
                                  ? 'verified_user'
                                  : 'schedule'}
                              </span>
                              <span className="font-label text-label-sm">
                                {provider.verification_status === 'approved'
                                  ? 'Verified'
                                  : provider.verification_status === 'rejected'
                                    ? 'Not verified'
                                    : 'Pending review'}
                              </span>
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
                              <button
                                type="button"
                                onClick={() => setReviewsProvider(provider)}
                                aria-haspopup="dialog"
                                aria-label={`View customer reviews for ${provider.full_name}`}
                                className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface tabular-nums hover:text-deep-blue hover:underline"
                              >
                                <span className="material-symbols-outlined text-[18px] text-accent-orange" aria-hidden="true">
                                  star
                                </span>
                                {Number(provider.avg_rating).toFixed(1)}
                                {` (${Number(provider.total_reviews)} ${Number(provider.total_reviews) === 1 ? 'review' : 'reviews'})`}
                                <span className="font-label text-label-sm text-deep-blue">
                                  View reviews
                                </span>
                              </button>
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

                      <div className="shrink-0 flex flex-col gap-gutter-sm border-t sm:border-t-0 border-light-outline-variant pt-gutter-md sm:pt-0 sm:text-right">
                        <div>
                          <span className="block font-label text-label-sm text-light-on-surface-variant">
                            Starting price
                          </span>
                          <span className="font-headline text-headline-md text-deep-blue tabular-nums">
                            {provider.starting_price == null
                              ? 'Price unavailable'
                              : formatCurrency(provider.starting_price)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openBookingPanel(provider)}
                          disabled={
                            provider.verification_status !== 'approved' ||
                            !provider.services?.length
                          }
                          className="min-h-[44px] px-gutter-lg rounded bg-accent-orange text-on-accent-orange hover:bg-accent-orange-hover font-label text-label-md disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Book now
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
        </section>
        ) : (
          <section
            id="panel-bookings"
            role="tabpanel"
            aria-labelledby="tab-bookings"
            className="flex flex-col gap-gutter-lg"
          >
            {user?.role !== 'customer' ? (
              <div className="rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-xl text-center">
                <p className="font-title text-title-md text-light-on-surface">
                  Sign in to view your bookings
                </p>
                <p className="mt-gutter-xs font-body text-body-md text-light-on-surface-variant">
                  Booking history and customer actions are available to customer accounts.
                </p>
                {!user && (
                  <Link
                    to="/login"
                    className="mt-gutter-md inline-flex min-h-[44px] items-center rounded bg-deep-blue px-gutter-lg font-label text-label-md text-on-deep-blue"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            ) : myBookingsError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled"
              >
                <p>{myBookingsError}</p>
                <button
                  type="button"
                  onClick={() => setMyBookingsReloadKey((current) => current + 1)}
                  className="min-h-[40px] rounded border border-error/40 px-gutter-md font-label text-label-md"
                >
                  Try again
                </button>
              </div>
            ) : myBookingsLoading ? (
              <p role="status" className="rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-xl text-center text-light-on-surface-variant">
                Loading your bookings…
              </p>
            ) : myBookings.length === 0 ? (
              <div className="rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-xl text-center">
                <p className="font-title text-title-md text-light-on-surface">
                  No bookings yet
                </p>
                <p className="mt-gutter-xs font-body text-body-md text-light-on-surface-variant">
                  Find a local service and book a time that works for you.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('browse')}
                  className="mt-gutter-md min-h-[44px] rounded bg-deep-blue px-gutter-lg font-label text-label-md text-on-deep-blue"
                >
                  Find services
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 items-start gap-gutter-lg xl:grid-cols-2">
                {myBookings.map((booking) => {
                  const stageIndex = BOOKING_STATUS_STEPS.findIndex(
                    ([status]) => status === booking.status
                  );
                  const terminalStatus = ['cancelled', 'rejected'].includes(
                    booking.status
                  );
                  const actionIsOpen =
                    activeBookingAction?.bookingId === booking.id;
                  const canChangeBooking = ['pending', 'accepted'].includes(
                    booking.status
                  );

                  return (
                    <article
                      key={booking.id}
                      className="flex flex-col gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-card p-gutter-lg shadow-[0_4px_16px_-2px_rgba(31,78,121,0.08)]"
                    >
                      <header className="flex items-start justify-between gap-gutter-md">
                        <div className="min-w-0">
                          <h2 className="font-title text-title-lg text-light-on-surface">
                            {booking.service_name}
                          </h2>
                          <p className="font-body text-body-md text-light-on-surface-variant">
                            {booking.provider_name} · {formatBookingDate(booking.scheduled_date)}
                            {booking.scheduled_slot
                              ? ` · ${formatTimeLabel(booking.scheduled_slot)}`
                              : ''}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-gutter-md py-gutter-xs font-label text-label-sm ${getBookingStatusClasses(booking.status)}`}
                        >
                          {getBookingStatusLabel(booking.status)}
                        </span>
                      </header>

                      <div
                        aria-label="Booking status timeline"
                        className="grid grid-cols-4 gap-gutter-xs border-t border-light-outline-variant pt-gutter-md"
                      >
                        {BOOKING_STATUS_STEPS.map(([status, label], index) => {
                          const isComplete = !terminalStatus && index <= stageIndex;
                          let segmentClass = 'bg-light-surface-subtle';
                          let labelClass = 'text-light-on-surface-variant';
                          if (isComplete) {
                            segmentClass =
                              booking.status === 'completed'
                                ? 'bg-status-completed-dot'
                                : booking.status === 'in_progress'
                                  ? 'bg-status-in-progress-dot'
                                  : booking.status === 'accepted'
                                    ? 'bg-status-confirmed-dot'
                                    : 'bg-status-pending-dot';
                            labelClass =
                              booking.status === 'completed'
                                ? 'text-on-status-completed'
                                : booking.status === 'in_progress'
                                  ? 'text-on-status-in-progress'
                                  : booking.status === 'accepted'
                                    ? 'text-on-status-confirmed'
                                    : 'text-on-status-pending';
                          }
                          return (
                            <div key={status} className="flex min-w-0 flex-col gap-gutter-xs">
                              <span className={`h-1.5 rounded-full ${segmentClass}`} />
                              <span className={`font-label text-label-sm ${labelClass}`}>
                                {label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      {terminalStatus && (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          This booking is {getBookingStatusLabel(booking.status).toLowerCase()}.
                        </p>
                      )}

                      {booking.address && (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {[
                            booking.address.address_line,
                            booking.address.city,
                            booking.address.state,
                            booking.address.pincode,
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                      )}
                      {booking.notes && (
                        <p className="whitespace-pre-wrap font-body text-body-sm text-light-on-surface-variant">
                          {booking.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-light-outline-variant pt-gutter-sm">
                        <span className="font-label text-label-md text-light-on-surface">
                          Estimated total: {formatCurrency(booking.total_amount)}
                        </span>
                      </div>

                      {booking.review && (
                        <p className="font-label text-label-md text-accent-orange">
                          Your review: {booking.review.rating} / 5
                          {booking.review.comment ? ` · ${booking.review.comment}` : ''}
                        </p>
                      )}
                      {['accepted', 'in_progress'].includes(booking.status) &&
                        !booking.review && (
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            You can leave a review after the service is completed.
                          </p>
                        )}
                      {booking.complaint && (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          Complaint: {booking.complaint.subject} · {booking.complaint.status}
                        </p>
                      )}

                      {actionIsOpen && (
                        <div className="rounded-md border border-light-outline-variant bg-light-surface p-gutter-md">
                          {activeBookingAction.type === 'reschedule' && (
                            <form
                              onSubmit={submitReschedule}
                              className="flex flex-col gap-gutter-sm"
                            >
                              <h3 className="font-label text-label-md text-light-on-surface">
                                Reschedule booking
                              </h3>
                              <label className="flex flex-col gap-gutter-xs">
                                <span className="font-label text-label-sm text-light-on-surface">
                                  New date
                                </span>
                                <input
                                  type="date"
                                  min={getLocalDateValue()}
                                  value={bookingActionForm.date}
                                  onChange={(event) =>
                                    setBookingActionForm((current) => ({
                                      ...current,
                                      date: event.target.value,
                                    }))
                                  }
                                  className={inputClass}
                                  required
                                />
                              </label>
                              {rescheduleSlotsLoading ? (
                                <p role="status" className="font-body text-body-sm text-light-on-surface-variant">
                                  Checking available times…
                                </p>
                              ) : rescheduleSlotsError ? (
                                <p role="alert" className="font-body text-body-sm text-error">
                                  {rescheduleSlotsError}
                                </p>
                              ) : rescheduleSlots.length === 0 ? (
                                <p className="font-body text-body-sm text-light-on-surface-variant">
                                  No available slots on this date.
                                </p>
                              ) : (
                                <div className="grid grid-cols-2 gap-gutter-xs">
                                  {rescheduleSlots.map((slot) => (
                                    <button
                                      key={slot.start_time}
                                      type="button"
                                      aria-pressed={bookingActionForm.start_time === slot.start_time}
                                      onClick={() =>
                                        setBookingActionForm((current) => ({
                                          ...current,
                                          start_time: slot.start_time,
                                        }))
                                      }
                                      className={`min-h-[40px] rounded border px-gutter-sm py-gutter-xs font-label text-label-sm ${
                                        bookingActionForm.start_time === slot.start_time
                                          ? 'border-2 border-deep-blue bg-deep-blue-tint text-deep-blue'
                                          : 'border-light-outline-variant bg-light-surface-card text-light-on-surface'
                                      }`}
                                    >
                                      {formatTimeLabel(slot.start_time)}
                                    </button>
                                  ))}
                                </div>
                              )}
                              <button
                                type="submit"
                                disabled={
                                  bookingActionSubmitting ||
                                  rescheduleSlotsLoading ||
                                  !bookingActionForm.start_time
                                }
                                className="min-h-[40px] self-start rounded bg-deep-blue px-gutter-md font-label text-label-sm text-on-deep-blue disabled:opacity-60"
                              >
                                {bookingActionSubmitting ? 'Saving…' : 'Save new time'}
                              </button>
                            </form>
                          )}
                          {activeBookingAction.type === 'review' && (
                            <form
                              onSubmit={(event) => submitBookingReview(event, booking)}
                              className="flex flex-col gap-gutter-sm"
                            >
                              <h3 className="font-label text-label-md text-light-on-surface">
                                Review {booking.provider_name}
                              </h3>
                              <label className="flex flex-col gap-gutter-xs">
                                <span className="font-label text-label-sm text-light-on-surface">
                                  Your rating
                                </span>
                                <select
                                  value={bookingActionForm.rating}
                                  onChange={(event) =>
                                    setBookingActionForm((current) => ({
                                      ...current,
                                      rating: event.target.value
                                        ? Number(event.target.value)
                                        : '',
                                    }))
                                  }
                                  className={inputClass}
                                  required
                                >
                                  <option value="" disabled>
                                    Choose a rating
                                  </option>
                                  <option value={5}>5 - Excellent</option>
                                  <option value={4}>4 - Good</option>
                                  <option value={3}>3 - Average</option>
                                  <option value={2}>2 - Poor</option>
                                  <option value={1}>1 - Very poor</option>
                                </select>
                              </label>
                              <label className="flex flex-col gap-gutter-xs">
                                <span className="font-label text-label-sm text-light-on-surface">
                                  Your review (optional)
                                </span>
                                <textarea
                                  rows={3}
                                  maxLength={2000}
                                  value={bookingActionForm.comment}
                                  onChange={(event) =>
                                    setBookingActionForm((current) => ({
                                      ...current,
                                      comment: event.target.value,
                                    }))
                                  }
                                  className="w-full rounded border border-light-outline-variant bg-light-surface-card px-gutter-md py-gutter-sm text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                                />
                              </label>
                              <button
                                type="submit"
                                disabled={bookingActionSubmitting}
                                className="min-h-[40px] self-start rounded bg-accent-orange px-gutter-md font-label text-label-sm text-on-accent-orange disabled:opacity-60"
                              >
                                {bookingActionSubmitting ? 'Submitting…' : 'Submit review'}
                              </button>
                            </form>
                          )}
                          {activeBookingAction.type === 'complaint' && (
                            <form
                              onSubmit={(event) => submitBookingComplaint(event, booking)}
                              className="flex flex-col gap-gutter-sm"
                            >
                              <h3 className="font-label text-label-md text-light-on-surface">
                                Raise a complaint
                              </h3>
                              <label className="flex flex-col gap-gutter-xs">
                                <span className="font-label text-label-sm text-light-on-surface">
                                  Subject
                                </span>
                                <input
                                  type="text"
                                  minLength={3}
                                  maxLength={180}
                                  value={bookingActionForm.subject}
                                  onChange={(event) =>
                                    setBookingActionForm((current) => ({
                                      ...current,
                                      subject: event.target.value,
                                    }))
                                  }
                                  className={inputClass}
                                  required
                                />
                              </label>
                              <label className="flex flex-col gap-gutter-xs">
                                <span className="font-label text-label-sm text-light-on-surface">
                                  Details
                                </span>
                                <textarea
                                  rows={3}
                                  minLength={10}
                                  maxLength={4000}
                                  value={bookingActionForm.description}
                                  onChange={(event) =>
                                    setBookingActionForm((current) => ({
                                      ...current,
                                      description: event.target.value,
                                    }))
                                  }
                                  className="w-full rounded border border-light-outline-variant bg-light-surface-card px-gutter-md py-gutter-sm text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                                  required
                                />
                              </label>
                              <button
                                type="submit"
                                disabled={bookingActionSubmitting}
                                className="min-h-[40px] self-start rounded bg-deep-blue px-gutter-md font-label text-label-sm text-on-deep-blue disabled:opacity-60"
                              >
                                {bookingActionSubmitting ? 'Sending…' : 'Send complaint'}
                              </button>
                            </form>
                          )}
                        </div>
                      )}

                      {bookingActionMessage?.bookingId === booking.id && (
                        <p
                          role={bookingActionMessage.type === 'error' ? 'alert' : 'status'}
                          className={
                            bookingActionMessage.type === 'error'
                              ? 'font-body text-body-sm text-error'
                              : 'font-body text-body-sm text-status-completed'
                          }
                        >
                          {bookingActionMessage.text}
                        </p>
                      )}

                      <footer className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-light-outline-variant pt-gutter-sm">
                        <div className="flex flex-wrap gap-gutter-sm">
                          {canChangeBooking && (
                            <>
                              <button
                                type="button"
                                onClick={() => openBookingAction('reschedule', booking)}
                                disabled={bookingActionSubmitting}
                                className="min-h-[40px] rounded border border-deep-blue px-gutter-md font-label text-label-sm text-deep-blue disabled:opacity-60"
                              >
                                Reschedule
                              </button>
                              <button
                                type="button"
                                onClick={() => cancelCustomerBooking(booking)}
                                disabled={bookingActionSubmitting}
                                className="min-h-[40px] rounded border border-error px-gutter-md font-label text-label-sm text-error disabled:opacity-60"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          {booking.status === 'completed' && !booking.review && (
                            <button
                              type="button"
                              onClick={() => openBookingAction('review', booking)}
                              disabled={bookingActionSubmitting}
                              className="min-h-[40px] rounded bg-accent-orange px-gutter-md font-label text-label-sm text-on-accent-orange disabled:opacity-60"
                            >
                              ☆ Leave a review
                            </button>
                          )}
                          {!booking.complaint && (
                            <button
                              type="button"
                              onClick={() => openBookingAction('complaint', booking)}
                              disabled={bookingActionSubmitting}
                              className="min-h-[40px] rounded px-gutter-sm font-label text-label-sm text-deep-blue hover:underline disabled:opacity-60"
                            >
                              Raise complaint
                            </button>
                          )}
                        </div>
                      </footer>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
      {bookingProvider && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-light-on-surface/40"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeBookingPanel();
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-drawer-title"
            className="h-full w-full max-w-md overflow-y-auto border-l border-light-outline-variant bg-light-surface-card p-gutter-lg shadow-xl"
          >
            <header className="mb-gutter-lg flex items-start justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
              <div>
                <h2
                  id="booking-drawer-title"
                  className="font-headline text-headline-md text-deep-blue"
                >
                  Book {bookingProvider.full_name}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {bookingProvider.categories || 'Local service'} · verified provider
                </p>
              </div>
              <button
                type="button"
                onClick={closeBookingPanel}
                disabled={bookingSubmitting}
                aria-label="Close booking panel"
                className="min-h-[40px] min-w-[40px] rounded-full text-light-on-surface-variant hover:bg-light-surface-subtle disabled:opacity-50"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </header>

            {bookingProvider.verification_status !== 'approved' ? (
              <p role="alert" className="rounded border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled">
                Only verified providers can accept bookings.
              </p>
            ) : !bookingProvider.services?.length ? (
              <p role="alert" className="rounded border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled">
                This provider has no active services available to book.
              </p>
            ) : user?.role !== 'customer' ? (
              <p className="rounded border border-light-outline-variant bg-light-surface p-gutter-md font-body text-body-md text-light-on-surface-variant">
                {user ? (
                  'Only customer accounts can create bookings.'
                ) : (
                  <>
                    <Link to="/login" className="font-label text-deep-blue underline">
                      Sign in as a customer
                    </Link>{' '}
                    to book this service.
                  </>
                )}
              </p>
            ) : (
              <form onSubmit={submitBooking} className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Service
                  </span>
                  <select
                    value={bookingServiceId}
                    onChange={(event) => {
                      setBookingServiceId(event.target.value);
                      setBookingFeedback(null);
                    }}
                    className={inputClass}
                    required
                  >
                    {bookingProvider.services.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.name} · {formatCurrency(service.custom_price)}
                        {service.price_type === 'hourly' ? '/hr' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Preferred date
                  </span>
                  <input
                    type="date"
                    value={bookingDate}
                    min={getLocalDateValue()}
                    onChange={(event) => {
                      setBookingDate(event.target.value);
                      setBookingFeedback(null);
                    }}
                    className={inputClass}
                    required
                  />
                </label>

                <fieldset className="flex flex-col gap-gutter-xs">
                  <legend className="font-label text-label-md text-light-on-surface">
                    Select time slot
                  </legend>
                  {bookingSlotsLoading ? (
                    <p role="status" className="font-body text-body-md text-light-on-surface-variant">
                      Checking availability…
                    </p>
                  ) : bookingSlotsError ? (
                    <p role="alert" className="font-body text-body-md text-error">
                      {bookingSlotsError}
                    </p>
                  ) : bookingSlots.length === 0 ? (
                    <p className="rounded border border-light-outline-variant bg-light-surface p-gutter-md font-body text-body-md text-light-on-surface-variant">
                      No available times for this service and date. Choose another date.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-gutter-sm" role="group" aria-label="Available time slots">
                      {bookingSlots.map((slot) => (
                        <button
                          key={slot.start_time}
                          type="button"
                          aria-pressed={bookingStartTime === slot.start_time}
                          onClick={() => {
                            setBookingStartTime(slot.start_time);
                            setBookingFeedback(null);
                          }}
                          className={`min-h-[40px] rounded border px-gutter-sm py-gutter-xs font-label text-label-md ${
                            bookingStartTime === slot.start_time
                              ? 'border-2 border-deep-blue bg-deep-blue-tint text-deep-blue'
                              : 'border-light-outline-variant bg-light-surface-card text-light-on-surface hover:border-deep-blue'
                          }`}
                        >
                          {formatTimeLabel(slot.start_time)}
                        </button>
                      ))}
                    </div>
                  )}
                </fieldset>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Service address
                  </span>
                  <input
                    type="text"
                    value={bookingAddress.address_line}
                    onChange={(event) =>
                      updateBookingAddress('address_line', event.target.value)
                    }
                    minLength={5}
                    maxLength={255}
                    placeholder="Street address and apartment"
                    className={inputClass}
                    autoComplete="street-address"
                    required
                  />
                </label>
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">City</span>
                    <input
                      type="text"
                      value={bookingAddress.city}
                      onChange={(event) => updateBookingAddress('city', event.target.value)}
                      maxLength={100}
                      autoComplete="address-level2"
                      className={inputClass}
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">State</span>
                    <input
                      type="text"
                      value={bookingAddress.state}
                      onChange={(event) => updateBookingAddress('state', event.target.value)}
                      maxLength={100}
                      autoComplete="address-level1"
                      className={inputClass}
                      required
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Postal code
                  </span>
                  <input
                    type="text"
                    value={bookingAddress.pincode}
                    onChange={(event) => updateBookingAddress('pincode', event.target.value)}
                    minLength={3}
                    maxLength={20}
                    autoComplete="postal-code"
                    className={inputClass}
                    required
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Problem description
                  </span>
                  <textarea
                    rows={3}
                    value={bookingDescription}
                    onChange={(event) => setBookingDescription(event.target.value)}
                    maxLength={1000}
                    placeholder="Briefly describe the service you need."
                    className="w-full rounded border border-light-outline-variant bg-light-surface-card px-gutter-md py-gutter-sm text-body-md text-light-on-surface focus:border-deep-blue focus:ring-2 focus:ring-deep-blue-tint focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface p-gutter-md">
                  <div className="flex justify-between gap-gutter-sm font-body text-body-md text-light-on-surface-variant tabular-nums">
                    <span>Service estimate</span>
                    <span>
                      {selectedBookingService
                        ? formatCurrency(getServiceAmount(selectedBookingService))
                        : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-gutter-sm font-body text-body-md text-light-on-surface-variant tabular-nums">
                    <span>Booking protection fee</span>
                    <span>{formatCurrency(BOOKING_PROTECTION_FEE)}</span>
                  </div>
                  <div className="flex justify-between gap-gutter-sm border-t border-light-outline-variant pt-gutter-xs font-title text-title-md text-deep-blue tabular-nums">
                    <span>Estimated total</span>
                    <span>
                      {formatCurrency(
                        getServiceAmount(selectedBookingService) +
                          BOOKING_PROTECTION_FEE
                      )}
                    </span>
                  </div>
                  {selectedBookingService?.price_type === 'hourly' && (
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Estimate uses the listed hourly rate and service duration. Final amount is confirmed by the provider.
                    </p>
                  )}
                </div>

                {bookingFeedback && (
                  <p
                    role={bookingFeedback.type === 'error' ? 'alert' : 'status'}
                    className={
                      bookingFeedback.type === 'error'
                        ? 'rounded border border-error/30 bg-status-cancelled p-gutter-md font-body text-body-md text-on-status-cancelled'
                        : 'rounded border border-status-completed bg-status-completed p-gutter-md font-body text-body-md text-on-status-completed'
                    }
                  >
                    {bookingFeedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={
                    bookingSubmitting ||
                    bookingSlotsLoading ||
                    !bookingStartTime ||
                    !selectedBookingService
                  }
                  className="min-h-[48px] w-full rounded bg-accent-orange px-gutter-lg py-gutter-sm font-label text-label-lg text-on-accent-orange shadow-sm hover:bg-accent-orange-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {bookingSubmitting
                    ? 'Sending request…'
                    : 'Confirm booking request'}
                </button>
                <p className="text-center font-body text-body-sm text-light-on-surface-variant">
                  Your booking starts as Pending until the provider confirms it.
                </p>
              </form>
            )}
          </aside>
        </div>
      )}
      {reviewsProvider && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-light-on-surface/40 p-gutter-md"
          onClick={(event) => {
            if (event.target === event.currentTarget) setReviewsProvider(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="provider-reviews-title"
            className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-md border border-light-outline-variant bg-light-surface-card shadow-xl"
          >
            <header className="flex items-start justify-between gap-gutter-md border-b border-light-outline-variant p-gutter-lg">
              <div>
                <h2
                  id="provider-reviews-title"
                  className="font-headline text-headline-md text-deep-blue"
                >
                  Customer reviews
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {reviewsProvider.full_name}
                  {reviewsProvider.avg_rating != null
                    ? ` · ${Number(reviewsProvider.avg_rating).toFixed(1)} / 5`
                    : ''}
                  {` · ${Number(reviewsProvider.total_reviews)} ${
                    Number(reviewsProvider.total_reviews) === 1 ? 'review' : 'reviews'
                  }`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewsProvider(null)}
                aria-label="Close customer reviews"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-light-on-surface-variant hover:bg-light-surface-subtle"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </header>
            <div className="overflow-y-auto p-gutter-lg">
              {providerReviewsLoading ? (
                <p role="status" className="py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                  Loading reviews…
                </p>
              ) : providerReviewsError ? (
                <div
                  role="alert"
                  className="flex flex-col items-start gap-gutter-sm rounded border border-error/30 bg-status-cancelled p-gutter-md text-on-status-cancelled"
                >
                  <p>{providerReviewsError}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setProviderReviewsReloadKey((current) => current + 1)
                    }
                    className="min-h-[40px] rounded border border-error/40 px-gutter-md font-label text-label-sm"
                  >
                    Try again
                  </button>
                </div>
              ) : providerReviews.length === 0 ? (
                <p className="py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                  No customer reviews yet.
                </p>
              ) : (
                <section aria-label="Customer reviews" className="flex flex-col gap-gutter-sm">
                  {providerReviews.map((review) => (
                    <article
                      key={review.id}
                      className="rounded-md border border-light-outline-variant bg-light-surface p-gutter-md"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                        <p className="font-label text-label-md text-light-on-surface">
                          {review.customer_name}
                        </p>
                        <time
                          dateTime={review.created_at}
                          className="font-body text-body-sm text-light-on-surface-variant"
                        >
                          {formatReviewDate(review.created_at)}
                        </time>
                      </div>
                      <p className="mt-gutter-xs inline-flex items-center gap-gutter-xs font-label text-label-md text-accent-orange">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          star
                        </span>
                        {review.rating} / 5
                      </p>
                      <p className="mt-gutter-xs whitespace-pre-wrap font-body text-body-md text-light-on-surface-variant">
                        {review.comment || 'No written comment.'}
                      </p>
                    </article>
                  ))}
                </section>
              )}
              <p className="mt-gutter-md font-body text-body-sm text-light-on-surface-variant">
                Customers can leave a review from My Bookings after a service is completed.
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
