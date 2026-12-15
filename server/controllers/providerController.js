const { supabase, execute } = require('../config/db');

async function findProviderByUserId(userId) {
  const provider = await execute(
    supabase
      .from('providers')
      .select(
        'id, user_id, skills, service_area, latitude, longitude, bio, experience_years, service_radius, verification_status, is_available, avg_rating, total_reviews'
      )
      .eq('user_id', userId)
      .maybeSingle()
  );
  if (!provider) return null;

  const user = await execute(
    supabase.from('users').select('full_name, email, phone').eq('id', userId).maybeSingle()
  );
  return user ? { ...provider, ...user } : null;
}

async function getMyProfile(req, res, next) {
  try {
    const provider = await findProviderByUserId(req.user.id);
    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found for this account.',
      });
    }

    const documents = await execute(
      supabase
        .from('provider_documents')
        .select('id, doc_type, file_path, status, admin_note, uploaded_at')
        .eq('provider_id', provider.id)
        .order('uploaded_at', { ascending: false })
        .order('id', { ascending: false })
    );

    return res.json({ success: true, provider, documents });
  } catch (err) {
    return next(err);
  }
}

async function updateMyProfile(req, res, next) {
  try {
    const provider = await findProviderByUserId(req.user.id);
    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    const skills = typeof req.body.skills === 'string' ? req.body.skills.trim() : '';
    const serviceArea =
      typeof req.body.service_area === 'string' ? req.body.service_area.trim() : '';
    const bio = typeof req.body.bio === 'string' ? req.body.bio.trim() : '';
    const experienceYears = Number(req.body.experience_years);
    const serviceRadius = Number(req.body.service_radius);
    const hasLatitude = Object.prototype.hasOwnProperty.call(req.body, 'latitude');
    const hasLongitude = Object.prototype.hasOwnProperty.call(req.body, 'longitude');
    let latitude = provider.latitude;
    let longitude = provider.longitude;

    const errors = {};
    if (skills.length < 2) {
      errors.skills = 'Please list at least one trade skill.';
    }
    if (serviceArea.length < 2) {
      errors.service_area = 'Please enter your service area.';
    }
    if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 60) {
      errors.experience_years = 'Experience must be a whole number between 0 and 60.';
    }
    if (!Number.isInteger(serviceRadius) || serviceRadius < 1 || serviceRadius > 100) {
      errors.service_radius = 'Service radius must be between 1 and 100.';
    }
    if (hasLatitude !== hasLongitude) {
      errors.location = 'Provide both latitude and longitude.';
    } else if (hasLatitude) {
      const latitudeIsEmpty = req.body.latitude === null || req.body.latitude === '';
      const longitudeIsEmpty = req.body.longitude === null || req.body.longitude === '';
      if (latitudeIsEmpty && longitudeIsEmpty) {
        latitude = null;
        longitude = null;
      } else {
        latitude = Number(req.body.latitude);
        longitude = Number(req.body.longitude);
        if (
          !Number.isFinite(latitude) ||
          latitude < -90 ||
          latitude > 90 ||
          !Number.isFinite(longitude) ||
          longitude < -180 ||
          longitude > 180
        ) {
          errors.location = 'Enter valid latitude and longitude coordinates.';
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Please fix the highlighted profile fields.',
        errors,
      });
    }

    await execute(
      supabase
        .from('providers')
        .update({
          skills: skills,
          service_area: serviceArea,
          latitude,
          longitude,
          bio: bio || null,
          experience_years: experienceYears,
          service_radius: serviceRadius,
        })
        .eq('id', provider.id)
    );

    const updated = await findProviderByUserId(req.user.id);
    return res.json({
      success: true,
      message: 'Provider profile updated successfully.',
      provider: updated,
    });
  } catch (err) {
    return next(err);
  }
}

async function uploadDocument(req, res, next) {
  try {
    const provider = await findProviderByUserId(req.user.id);
    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select a PDF, JPG, or PNG file to upload.',
      });
    }

    const docType =
      typeof req.body.doc_type === 'string' && req.body.doc_type.trim().length > 0
        ? req.body.doc_type.trim().slice(0, 80)
        : 'ID Proof';
    const relativePath = `uploads/${req.file.filename}`;
    const document = await execute(
      supabase
        .from('provider_documents')
        .insert({
          provider_id: provider.id,
          doc_type: docType,
          file_path: relativePath,
          status: 'pending',
        })
        .select('id, doc_type, file_path, status, admin_note, uploaded_at')
        .single()
    );

    return res.status(201).json({
      success: true,
      message: 'Document uploaded and marked as Pending review.',
      document,
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyStats(req, res, next) {
  try {
    const provider = await findProviderByUserId(req.user.id);
    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    const bookings = await execute(
      supabase
        .from('bookings')
        .select('id, customer_id, service_id, address_id, scheduled_date, scheduled_slot, status, total_amount')
        .eq('provider_id', provider.id)
    );
    const today = new Date().toISOString().slice(0, 10);
    const todaysRows = bookings.filter((booking) => booking.scheduled_date === today);
    const todaysJobs = todaysRows.filter((booking) =>
      ['accepted', 'in_progress', 'completed', 'pending'].includes(booking.status)
    );
    const todaysBookings = todaysRows.filter((booking) => booking.scheduled_date === today);
    const [services, customers, addresses] = await Promise.all([
      bookings.length
        ? execute(
            supabase
              .from('services')
              .select('id, name')
              .in('id', [...new Set(bookings.map((booking) => booking.service_id))])
          )
        : [],
      bookings.length
        ? execute(
            supabase
              .from('users')
              .select('id, full_name')
              .in('id', [...new Set(bookings.map((booking) => booking.customer_id))])
          )
        : [],
      todaysRows.some((booking) => booking.address_id)
        ? execute(
            supabase
              .from('addresses')
              .select('id, address_line, city')
              .in(
                'id',
                [...new Set(todaysRows.map((booking) => booking.address_id).filter(Boolean))]
              )
          )
        : [],
    ]);
    const serviceById = new Map(services.map((service) => [service.id, service]));
    const customerById = new Map(customers.map((customer) => [customer.id, customer]));
    const addressById = new Map(addresses.map((address) => [address.id, address]));

    return res.json({
      success: true,
      stats: {
        new_requests: bookings.filter((booking) => booking.status === 'pending').length,
        todays_jobs_count: todaysJobs.length,
        in_progress_count: todaysRows.filter((booking) => booking.status === 'in_progress').length,
        avg_rating: Number(provider.avg_rating || 0),
        total_reviews: Number(provider.total_reviews || 0),
        verification_status: provider.verification_status,
      },
      todays_jobs: todaysBookings
        .sort(
          (a, b) =>
            a.scheduled_slot.localeCompare(b.scheduled_slot) || a.id - b.id
        )
        .map((booking) => ({
          id: booking.id,
          scheduled_date: booking.scheduled_date,
          scheduled_slot: booking.scheduled_slot,
          status: booking.status,
          total_amount: booking.total_amount,
          service_name: serviceById.get(booking.service_id)?.name,
          customer_name: customerById.get(booking.customer_id)?.full_name,
          address_line: addressById.get(booking.address_id)?.address_line ?? null,
          city: addressById.get(booking.address_id)?.city ?? null,
        })),
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyRequests(req, res, next) {
  try {
    const provider = await findProviderByUserId(req.user.id);
    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    const bookings = await execute(
      supabase
        .from('bookings')
        .select(
          'id, customer_id, service_id, address_id, scheduled_date, scheduled_slot, status, total_amount, notes, created_at'
        )
        .eq('provider_id', provider.id)
        .in('status', ['pending', 'accepted', 'in_progress'])
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
    );

    const customerIds = [...new Set(bookings.map((booking) => booking.customer_id))];
    const serviceIds = [...new Set(bookings.map((booking) => booking.service_id))];
    const addressIds = [
      ...new Set(bookings.map((booking) => booking.address_id).filter(Boolean)),
    ];
    const [customers, services, addresses] = await Promise.all([
      customerIds.length
        ? execute(
            supabase
              .from('users')
              .select('id, full_name')
              .in('id', customerIds)
          )
        : [],
      serviceIds.length
        ? execute(
            supabase
              .from('services')
              .select('id, name')
              .in('id', serviceIds)
          )
        : [],
      addressIds.length
        ? execute(
            supabase
              .from('addresses')
              .select('id, address_line, city')
              .in('id', addressIds)
          )
        : [],
    ]);

    const customerById = new Map(customers.map((customer) => [customer.id, customer]));
    const serviceById = new Map(services.map((service) => [service.id, service]));
    const addressById = new Map(addresses.map((address) => [address.id, address]));

    return res.json({
      success: true,
      requests: bookings.map((booking) => {
        const address = addressById.get(booking.address_id);
        return {
          id: booking.id,
          scheduled_date: booking.scheduled_date,
          scheduled_slot: booking.scheduled_slot,
          status: booking.status,
          total_amount: booking.total_amount,
          notes: booking.notes,
          created_at: booking.created_at,
          customer_name: customerById.get(booking.customer_id)?.full_name ?? null,
          service_name: serviceById.get(booking.service_id)?.name ?? null,
          address_line: address?.address_line ?? null,
          city: address?.city ?? null,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateMyRequest(req, res, next) {
  const bookingId = Number(req.params.id);
  const status =
    typeof req.body?.status === 'string' ? req.body.status.trim().toLowerCase() : '';
  const expectedCurrentStatus = {
    accepted: 'pending',
    rejected: 'pending',
    in_progress: 'accepted',
    completed: 'in_progress',
  }[status];

  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Invalid booking ID.',
    });
  }
  if (typeof expectedCurrentStatus !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Choose a valid next booking status.',
    });
  }

  try {
    const provider = await findProviderByUserId(req.user.id);
    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    const updatedBooking = await execute(
      supabase
        .from('bookings')
        .update({ status })
        .eq('id', bookingId)
        .eq('provider_id', provider.id)
        .eq('status', expectedCurrentStatus)
        .select('id, status')
        .maybeSingle()
    );

    if (!updatedBooking) {
      const existingBooking = await execute(
        supabase
          .from('bookings')
          .select('id, status')
          .eq('id', bookingId)
          .eq('provider_id', provider.id)
          .maybeSingle()
      );
      if (!existingBooking) {
        return res.status(404).json({
          success: false,
          message: 'Job request not found.',
        });
      }
      return res.status(409).json({
        success: false,
        message: 'This booking has already changed. Refresh the job list and try again.',
      });
    }

    return res.json({
      success: true,
      message:
        status === 'accepted'
          ? 'Job request accepted.'
          : status === 'rejected'
            ? 'Job request rejected.'
            : status === 'in_progress'
              ? 'Service marked as in progress.'
              : 'Booking marked as completed.',
      request: updatedBooking,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getMyProfile,
  updateMyProfile,
  uploadDocument,
  getMyStats,
  getMyRequests,
  updateMyRequest,
};
