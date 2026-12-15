const { supabase, execute } = require('../config/db');
const {
  getAvailableSlots,
  isValidDate,
  parseTimeToMinutes,
} = require('../utils/bookingUtils');

const BOOKING_PROTECTION_FEE = 50;
const ACTIVE_BOOKING_STATUSES = ['pending', 'accepted', 'in_progress'];
const BOOKING_RPC_ERRORS = {
  CUSTOMER_NOT_FOUND: [403, 'An active customer account is required.'],
  PROVIDER_NOT_BOOKABLE: [409, 'This provider is not available for booking.'],
  PROVIDER_NOT_FOUND: [404, 'Provider not found.'],
  SERVICE_NOT_OFFERED: [409, 'The selected service is no longer available.'],
  SLOT_OUTSIDE_AVAILABILITY: [409, 'That time is outside the provider’s availability.'],
  SLOT_CONFLICT: [409, 'That time overlaps another active booking. Choose another slot.'],
  INVALID_PAYMENT_METHOD: [400, 'Choose cash or online test mode.'],
  INVALID_BOOKING_TIME: [400, 'Choose a valid date and time.'],
  BOOKING_DESCRIPTION_TOO_LONG: [400, 'Description must be 1000 characters or fewer.'],
  INVALID_SERVICE_ADDRESS: [400, 'Enter a complete service address.'],
  BOOKING_NOT_FOUND: [404, 'Booking not found.'],
  BOOKING_NOT_RESCHEDULABLE: [409, 'This booking can no longer be rescheduled.'],
  BOOKING_NOT_REVIEWABLE: [409, 'Only completed bookings can be reviewed.'],
  INVALID_REVIEW_RATING: [400, 'Rating must be a whole number from 1 to 5.'],
  REVIEW_COMMENT_TOO_LONG: [400, 'Review comment must be 2000 characters or fewer.'],
  BOOKING_NOT_PAYABLE: [409, 'Cancelled or rejected bookings cannot be paid.'],
  PAYMENT_ALREADY_RECORDED: [409, 'A payment has already been recorded for this booking.'],
};

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function handleBookingRpcError(err, res, next) {
  if (err.code === 'P0001') {
    const [statusCode, message] = BOOKING_RPC_ERRORS[err.message] || [
      400,
      'The booking action could not be completed.',
    ];
    return res.status(statusCode).json({ success: false, message });
  }
  if (['PGRST202', '42883'].includes(err.code)) {
    return res.status(503).json({
      success: false,
      message: 'Booking actions are not configured in the database. Run database/bookings.sql in Supabase SQL Editor.',
    });
  }
  return next(err);
}

function isPastDate(value) {
  const today = new Date();
  const localToday = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');
  return value < localToday;
}

async function getProviderAvailability(req, res, next) {
  const providerId = parseId(req.params.id);
  const serviceId = parseId(req.query.service_id);
  const date = typeof req.query.date === 'string' ? req.query.date : '';

  if (!providerId || !serviceId || !isValidDate(date)) {
    return res.status(400).json({
      success: false,
      message: 'A valid provider, service, and date are required.',
    });
  }
  if (isPastDate(date)) {
    return res.status(400).json({
      success: false,
      message: 'Choose today or a future date.',
    });
  }

  try {
    const provider = await execute(
      supabase
        .from('providers')
        .select('id')
        .eq('id', providerId)
        .eq('verification_status', 'approved')
        .eq('is_available', 1)
        .maybeSingle()
    );
    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'This provider is not available for booking.',
      });
    }

    const listing = await execute(
      supabase
        .from('provider_services')
        .select('service_id, custom_price, price_type')
        .eq('provider_id', providerId)
        .eq('service_id', serviceId)
        .eq('is_active', 1)
        .maybeSingle()
    );
    if (!listing) {
      return res.status(404).json({
        success: false,
        message: 'This provider does not offer the selected service.',
      });
    }

    const service = await execute(
      supabase
        .from('services')
        .select('id, name, duration_mins')
        .eq('id', serviceId)
        .eq('is_active', 1)
        .maybeSingle()
    );
    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'The selected service is no longer available.',
      });
    }

    const dayOfWeek = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    const availability = await execute(
      supabase
        .from('availability')
        .select('start_time, end_time')
        .eq('provider_id', providerId)
        .eq('day_of_week', dayOfWeek)
        .eq('is_available', 1)
        .order('start_time', { ascending: true })
    );
    const existingBookings = await execute(
      supabase
        .from('bookings')
        .select('service_id, scheduled_slot')
        .eq('provider_id', providerId)
        .eq('scheduled_date', date)
        .in('status', ACTIVE_BOOKING_STATUSES)
    );
    const bookedServiceIds = [
      ...new Set(existingBookings.map((booking) => booking.service_id)),
    ];
    const bookedServices = bookedServiceIds.length
      ? await execute(
          supabase
            .from('services')
            .select('id, duration_mins')
            .in('id', bookedServiceIds)
        )
      : [];
    const durationByService = new Map(
      bookedServices.map((bookedService) => [
        bookedService.id,
        Number(bookedService.duration_mins),
      ])
    );
    const bookingsWithDuration = existingBookings.flatMap((booking) => {
      const duration = durationByService.get(booking.service_id);
      if (!Number.isInteger(duration)) return [];
      return [{ ...booking, duration_mins: duration }];
    });
    const slots = getAvailableSlots(
      availability,
      bookingsWithDuration,
      Number(service.duration_mins)
    );

    return res.json({
      success: true,
      date,
      slots,
      service: {
        id: service.id,
        name: service.name,
        duration_mins: Number(service.duration_mins),
        custom_price: Number(listing.custom_price),
        price_type: listing.price_type,
      },
      protection_fee: BOOKING_PROTECTION_FEE,
    });
  } catch (err) {
    return next(err);
  }
}

function validateBookingPayload(body) {
  const providerId = parseId(body?.provider_id);
  const serviceId = parseId(body?.service_id);
  const date = typeof body?.date === 'string' ? body.date : '';
  const startTime = typeof body?.start_time === 'string' ? body.start_time : '';
  const address = body?.address && typeof body.address === 'object' ? body.address : {};
  const addressLine =
    typeof address.address_line === 'string' ? address.address_line.trim() : '';
  const city = typeof address.city === 'string' ? address.city.trim() : '';
  const state = typeof address.state === 'string' ? address.state.trim() : '';
  const pincode = typeof address.pincode === 'string' ? address.pincode.trim() : '';
  const description =
    typeof body?.description === 'string' ? body.description.trim() : '';
  const paymentMethod =
    typeof body?.payment_method === 'string'
      ? body.payment_method.trim().toLowerCase()
      : 'cash';
  const errors = {};

  if (!providerId) errors.provider_id = 'Choose a valid provider.';
  if (!serviceId) errors.service_id = 'Choose a valid service.';
  if (!isValidDate(date) || isPastDate(date)) {
    errors.date = 'Choose today or a future date.';
  }
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    errors.start_time = 'Choose a valid available time slot.';
  }
  if (addressLine.length < 5 || addressLine.length > 255) {
    errors.address_line = 'Street address must be between 5 and 255 characters.';
  }
  if (city.length < 2 || city.length > 100) {
    errors.city = 'City must be between 2 and 100 characters.';
  }
  if (state.length < 2 || state.length > 100) {
    errors.state = 'State must be between 2 and 100 characters.';
  }
  if (pincode.length < 3 || pincode.length > 20) {
    errors.pincode = 'Postal code must be between 3 and 20 characters.';
  }
  if (description.length > 1000) {
    errors.description = 'Description must be 1000 characters or fewer.';
  }
  if (!['cash', 'online'].includes(paymentMethod)) {
    errors.payment_method = 'Choose cash or online test mode.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    clean: {
      provider_id: providerId,
      service_id: serviceId,
      date,
      start_time: startTime,
      address: {
        address_line: addressLine,
        city,
        state,
        pincode,
      },
      description,
      payment_method: paymentMethod,
    },
  };
}

async function createBooking(req, res, next) {
  const { isValid, errors, clean } = validateBookingPayload(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      message: 'Please fix the highlighted booking details.',
      errors,
    });
  }
  if (parseTimeToMinutes(clean.start_time) === null) {
    return res.status(400).json({
      success: false,
      message: 'Choose a valid available time slot.',
    });
  }

  try {
    const result = await execute(
      supabase.rpc('localfix_create_booking', {
        p_customer_id: req.user.id,
        p_provider_id: clean.provider_id,
        p_service_id: clean.service_id,
        p_scheduled_date: clean.date,
        p_scheduled_start: clean.start_time,
        p_address_line: clean.address.address_line,
        p_city: clean.address.city,
        p_state: clean.address.state,
        p_pincode: clean.address.pincode,
        p_notes: clean.description || null,
        p_payment_method: clean.payment_method,
      })
    );

    return res.status(201).json({
      success: true,
      message: 'Booking request sent. The provider will confirm the time.',
      ...result,
    });
  } catch (err) {
    return handleBookingRpcError(err, res, next);
  }
}

async function getMyBookings(req, res, next) {
  try {
    const bookings = await execute(
      supabase
        .from('bookings')
        .select(
          'id, provider_id, service_id, address_id, scheduled_date, scheduled_slot, status, total_amount, notes, created_at'
        )
        .eq('customer_id', req.user.id)
        .order('scheduled_date', { ascending: false })
        .order('id', { ascending: false })
    );
    if (bookings.length === 0) {
      return res.json({ success: true, bookings: [] });
    }

    const bookingIds = bookings.map((booking) => booking.id);
    const providerIds = [...new Set(bookings.map((booking) => booking.provider_id))];
    const serviceIds = [...new Set(bookings.map((booking) => booking.service_id))];
    const addressIds = [
      ...new Set(bookings.map((booking) => booking.address_id).filter(Boolean)),
    ];
    const [providers, services, addresses, reviews, complaints] =
      await Promise.all([
        execute(
          supabase
            .from('providers')
            .select('id, user_id')
            .in('id', providerIds)
        ),
        execute(
          supabase
            .from('services')
            .select('id, name')
            .in('id', serviceIds)
        ),
        addressIds.length
          ? execute(
              supabase
                .from('addresses')
                .select('id, address_line, city, state, pincode')
                .in('id', addressIds)
            )
          : [],
        execute(
          supabase
            .from('reviews')
            .select('id, booking_id, rating, comment, created_at')
            .in('booking_id', bookingIds)
        ),
        execute(
          supabase
            .from('complaints')
            .select('id, booking_id, subject, description, status, created_at')
            .eq('user_id', req.user.id)
            .in('booking_id', bookingIds)
            .order('created_at', { ascending: false })
        ),
      ]);
    const providerUserIds = [...new Set(providers.map((provider) => provider.user_id))];
    const providerUsers = providerUserIds.length
      ? await execute(
          supabase
            .from('users')
            .select('id, full_name')
            .in('id', providerUserIds)
        )
      : [];
    const [providerById, serviceById, addressById] = [
      new Map(providers.map((provider) => [provider.id, provider])),
      new Map(services.map((service) => [service.id, service])),
      new Map(addresses.map((address) => [address.id, address])),
    ];
    const providerNameByUserId = new Map(
      providerUsers.map((providerUser) => [providerUser.id, providerUser.full_name])
    );
    const reviewByBooking = new Map(
      reviews.map((review) => [review.booking_id, review])
    );
    const complaintByBooking = new Map();
    for (const complaint of complaints) {
      if (!complaintByBooking.has(complaint.booking_id)) {
        complaintByBooking.set(complaint.booking_id, complaint);
      }
    }

    return res.json({
      success: true,
      bookings: bookings.map((booking) => {
        const provider = providerById.get(booking.provider_id);
        return {
          ...booking,
          provider_name: providerNameByUserId.get(provider?.user_id) || 'Provider',
          service_name: serviceById.get(booking.service_id)?.name || 'Service',
          address: addressById.get(booking.address_id) || null,
          review: reviewByBooking.get(booking.id) || null,
          complaint: complaintByBooking.get(booking.id) || null,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelBooking(req, res, next) {
  const bookingId = parseId(req.params.id);
  if (!bookingId) {
    return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
  }

  try {
    const booking = await execute(
      supabase
        .from('bookings')
        .update({ status: 'cancelled' })
        .eq('id', bookingId)
        .eq('customer_id', req.user.id)
        .in('status', ['pending', 'accepted'])
        .select('id, status')
        .maybeSingle()
    );
    if (!booking) {
      const ownedBooking = await execute(
        supabase
          .from('bookings')
          .select('id')
          .eq('id', bookingId)
          .eq('customer_id', req.user.id)
          .maybeSingle()
      );
      if (!ownedBooking) {
        return res.status(404).json({
          success: false,
          message: 'Booking not found.',
        });
      }
      return res.status(409).json({
        success: false,
        message: 'Only pending or confirmed bookings can be cancelled.',
      });
    }
    return res.json({ success: true, booking });
  } catch (err) {
    return next(err);
  }
}

async function rescheduleBooking(req, res, next) {
  const bookingId = parseId(req.params.id);
  const date = typeof req.body?.date === 'string' ? req.body.date : '';
  const startTime =
    typeof req.body?.start_time === 'string' ? req.body.start_time : '';
  if (!bookingId || !isValidDate(date) || isPastDate(date) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    return res.status(400).json({
      success: false,
      message: 'Choose a valid booking date and available time.',
    });
  }

  try {
    const booking = await execute(
      supabase.rpc('localfix_reschedule_booking', {
        p_customer_id: req.user.id,
        p_booking_id: bookingId,
        p_scheduled_date: date,
        p_scheduled_start: startTime,
      })
    );
    return res.json({ success: true, booking });
  } catch (err) {
    return handleBookingRpcError(err, res, next);
  }
}

async function createBookingReview(req, res, next) {
  const bookingId = parseId(req.body?.booking_id);
  const rating = req.body?.rating;
  const rawComment = req.body?.comment;
  const comment = typeof rawComment === 'string' ? rawComment.trim() : '';
  if (!bookingId) {
    return res.status(400).json({
      success: false,
      message: 'A valid booking ID is required.',
    });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({
      success: false,
      message: 'Rating must be a whole number from 1 to 5.',
    });
  }
  if (rawComment != null && typeof rawComment !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Review comment must be text.',
    });
  }
  if (comment.length > 2000) {
    return res.status(400).json({
      success: false,
      message: 'Review comment must be 2000 characters or fewer.',
    });
  }

  try {
    const result = await execute(
      supabase.rpc('localfix_create_booking_review', {
        p_customer_id: req.user.id,
        p_booking_id: bookingId,
        p_rating: rating,
        p_comment: comment || null,
      })
    );
    return res.status(201).json({
      success: true,
      message: 'Thanks for reviewing your completed booking.',
      ...result,
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This booking has already been reviewed.',
      });
    }
    return handleBookingRpcError(err, res, next);
  }
}

async function createBookingComplaint(req, res, next) {
  const bookingId = parseId(req.body?.booking_id);
  const subject =
    typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  if (!bookingId || subject.length < 3 || subject.length > 180) {
    return res.status(400).json({
      success: false,
      message: 'Enter a complaint subject between 3 and 180 characters.',
    });
  }
  if (description.length < 10 || description.length > 4000) {
    return res.status(400).json({
      success: false,
      message: 'Complaint details must be between 10 and 4000 characters.',
    });
  }

  try {
    const booking = await execute(
      supabase
        .from('bookings')
        .select('id')
        .eq('id', bookingId)
        .eq('customer_id', req.user.id)
        .maybeSingle()
    );
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found.',
      });
    }

    const complaint = await execute(
      supabase
        .from('complaints')
        .insert({
          booking_id: bookingId,
          user_id: req.user.id,
          subject,
          description,
        })
        .select('id, booking_id, subject, description, status, created_at')
        .single()
    );
    return res.status(201).json({ success: true, complaint });
  } catch (err) {
    return next(err);
  }
}

async function recordBookingPayment(req, res, next) {
  const bookingId = parseId(req.body?.booking_id);
  const method =
    typeof req.body?.method === 'string' ? req.body.method.trim().toLowerCase() : '';
  if (!bookingId || !['cash', 'online'].includes(method)) {
    return res.status(400).json({
      success: false,
      message: 'Choose a valid booking and cash or online test mode.',
    });
  }

  try {
    const payment = await execute(
      supabase.rpc('localfix_record_booking_payment', {
        p_customer_id: req.user.id,
        p_booking_id: bookingId,
        p_method: method,
      })
    );
    return res.status(201).json({ success: true, payment });
  } catch (err) {
    return handleBookingRpcError(err, res, next);
  }
}

module.exports = {
  cancelBooking,
  createBooking,
  createBookingComplaint,
  createBookingReview,
  getMyBookings,
  getProviderAvailability,
  recordBookingPayment,
  rescheduleBooking,
};
