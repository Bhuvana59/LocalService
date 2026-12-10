const path = require('path');
const { supabase, execute, executeAll, executeCount } = require('../config/db');

const USER_FIELDS =
  'id, full_name, email, phone, role, is_active, created_at';

function formatUser(row) {
  const isActive = Number(row.is_active) === 1;
  let status = 'active';
  if (!isActive) {
    status = 'blocked';
  } else if (row.role === 'provider') {
    status = row.verification_status === 'approved' ? 'verified' : row.verification_status;
  }

  return { ...row, is_active: isActive, status };
}

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function asDateString(date) {
  return date.toISOString().slice(0, 10);
}

async function getDashboard(req, res, next) {
  try {
    const now = new Date();
    const today = asDateString(now);
    const startDay = new Date(`${today}T00:00:00.000Z`);
    startDay.setUTCDate(startDay.getUTCDate() - 6);
    const startDate = asDateString(startDay);
    const [
      totalUsers,
      totalProviders,
      totalBookings,
      pendingProviders,
      bookingsInRange,
      allBookings,
      paidPayments,
    ] = await Promise.all([
      executeCount(supabase.from('users').select('id', { count: 'exact', head: true })),
      executeCount(supabase.from('providers').select('id', { count: 'exact', head: true })),
      executeCount(supabase.from('bookings').select('id', { count: 'exact', head: true })),
      executeAll(() =>
        supabase
          .from('providers')
          .select('id, user_id, skills, service_area, created_at')
          .eq('verification_status', 'pending')
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
      ),
      executeAll(() =>
        supabase
          .from('bookings')
          .select('scheduled_date, status')
          .gte('scheduled_date', startDate)
          .lte('scheduled_date', today)
          .in('status', ['accepted', 'completed'])
      ),
      executeAll(() => supabase.from('bookings').select('service_id')),
      executeAll(() =>
        supabase.from('payments').select('amount').eq('status', 'paid')
      ),
    ]);

    const userIds = [...new Set(pendingProviders.map((provider) => provider.user_id))];
    const users = userIds.length
      ? await executeAll(() =>
          supabase
            .from('users')
            .select('id, full_name, photo_path, is_active')
            .eq('is_active', 1)
            .in('id', userIds)
        )
      : [];
    const usersById = new Map(users.map((user) => [user.id, user]));
    const visiblePendingProviders = pendingProviders.filter((provider) =>
      usersById.has(provider.user_id)
    );
    const pendingProviderIds = visiblePendingProviders.map((provider) => provider.id);
    const documents = pendingProviderIds.length
      ? await executeAll(() =>
          supabase
            .from('provider_documents')
            .select('provider_id')
            .in('provider_id', pendingProviderIds)
        )
      : [];
    const documentCounts = new Map();
    for (const document of documents) {
      documentCounts.set(
        document.provider_id,
        (documentCounts.get(document.provider_id) || 0) + 1
      );
    }

    const bookingsByDay = new Map();
    for (let offset = 0; offset < 7; offset += 1) {
      const date = new Date(`${startDate}T00:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() + offset);
      bookingsByDay.set(asDateString(date), 0);
    }
    for (const booking of bookingsInRange) {
      bookingsByDay.set(
        booking.scheduled_date,
        (bookingsByDay.get(booking.scheduled_date) || 0) + 1
      );
    }

    const serviceIds = [...new Set(allBookings.map((booking) => booking.service_id))];
    const services = serviceIds.length
      ? await executeAll(() =>
          supabase.from('services').select('id, category_id').in('id', serviceIds)
        )
      : [];
    const categoryIds = [...new Set(services.map((service) => service.category_id))];
    const categories = categoryIds.length
      ? await executeAll(() =>
          supabase.from('categories').select('id, name').in('id', categoryIds)
        )
      : [];
    const serviceById = new Map(services.map((service) => [service.id, service]));
    const categoryById = new Map(categories.map((category) => [category.id, category]));
    const bookingCounts = new Map();
    for (const booking of allBookings) {
      const service = serviceById.get(booking.service_id);
      const category = service && categoryById.get(service.category_id);
      if (category) {
        bookingCounts.set(category.name, (bookingCounts.get(category.name) || 0) + 1);
      }
    }
    const popularServices = [...bookingCounts.entries()]
      .map(([service, bookings]) => ({ service, bookings }))
      .sort((a, b) => b.bookings - a.bookings || a.service.localeCompare(b.service))
      .slice(0, 6);
    const totalRevenue = paidPayments.reduce(
      (total, payment) => total + Number(payment.amount || 0),
      0
    );

    return res.json({
      success: true,
      stats: {
        total_users: totalUsers,
        total_providers: totalProviders,
        pending_providers: users.length,
        total_bookings: totalBookings,
        total_revenue: totalRevenue,
      },
      bookings_per_day: [...bookingsByDay.entries()].map(([date, bookings]) => ({
        date,
        bookings,
      })),
      popular_services: popularServices,
      awaiting_approval: visiblePendingProviders.slice(0, 6).map((provider) => ({
        provider_id: provider.id,
        user_id: provider.user_id,
        full_name: usersById.get(provider.user_id).full_name,
        photo_path: usersById.get(provider.user_id).photo_path,
        skills: provider.skills,
        service_area: provider.service_area,
        created_at: provider.created_at,
        document_count: documentCounts.get(provider.id) || 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

async function getUsers(req, res, next) {
  try {
    const rows = await executeAll(() =>
      supabase
        .from('users')
        .select(USER_FIELDS)
        .in('role', ['customer', 'provider'])
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
    );
    const userIds = rows.filter((row) => row.role === 'provider').map((row) => row.id);
    const providers = userIds.length
      ? await executeAll(() =>
          supabase
            .from('providers')
            .select('id, user_id, skills, service_area, verification_status')
            .in('user_id', userIds)
        )
      : [];
    const providersByUserId = new Map(providers.map((provider) => [provider.user_id, provider]));

    return res.json({
      success: true,
      users: rows.map((row) => {
        const provider = providersByUserId.get(row.id);
        return formatUser({
          ...row,
          provider_id: provider?.id ?? null,
          skills: provider?.skills ?? null,
          service_area: provider?.service_area ?? null,
          verification_status: provider?.verification_status ?? null,
        });
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  const userId = parseId(req.params.id);
  const action = req.body?.action;
  const allowedActions = new Set(['approve', 'reject', 'block', 'unblock']);
  if (!userId) {
    return res.status(400).json({ success: false, message: 'A valid user ID is required.' });
  }
  if (!allowedActions.has(action)) {
    return res.status(400).json({
      success: false,
      message: 'Action must be approve, reject, block, or unblock.',
    });
  }

  try {
    const target = await execute(
      supabase
        .from('users')
        .select('id, role, is_active')
        .eq('id', userId)
        .in('role', ['customer', 'provider'])
        .maybeSingle()
    );
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if ((action === 'approve' || action === 'reject') && target.role !== 'provider') {
      return res.status(400).json({
        success: false,
        message: 'Only provider accounts can be approved or rejected.',
      });
    }

    await execute(
      supabase.rpc('localfix_update_user_action', {
        p_user_id: userId,
        p_action: action,
      })
    );

    const updatedUser = await execute(
      supabase
        .from('users')
        .select(USER_FIELDS)
        .eq('id', userId)
        .single()
    );
    const provider = updatedUser.role === 'provider'
      ? await execute(
          supabase
            .from('providers')
            .select('id, skills, service_area, verification_status')
            .eq('user_id', userId)
            .maybeSingle()
        )
      : null;

    return res.json({
      success: true,
      message: {
        approve: 'Provider approved successfully.',
        reject: 'Provider rejected successfully.',
        block: 'User blocked successfully.',
        unblock: 'User unblocked successfully.',
      }[action],
      user: formatUser({
        ...updatedUser,
        provider_id: provider?.id ?? null,
        skills: provider?.skills ?? null,
        service_area: provider?.service_area ?? null,
        verification_status: provider?.verification_status ?? null,
      }),
    });
  } catch (err) {
    if (err.code === 'P0001' && err.message.includes('PROVIDER_NOT_FOUND')) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }
    return next(err);
  }
}

async function getProviderDocuments(req, res, next) {
  const providerId = parseId(req.params.id);
  if (!providerId) {
    return res.status(400).json({
      success: false,
      message: 'A valid provider ID is required.',
    });
  }

  try {
    const provider = await execute(
      supabase.from('providers').select('id').eq('id', providerId).maybeSingle()
    );
    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider not found.' });
    }
    const documents = await executeAll(() =>
      supabase
        .from('provider_documents')
        .select('id, doc_type, status, admin_note, uploaded_at')
        .eq('provider_id', providerId)
        .order('uploaded_at', { ascending: false })
        .order('id', { ascending: false })
    );
    return res.json({ success: true, documents });
  } catch (err) {
    return next(err);
  }
}

async function getProviderDocumentFile(req, res, next) {
  const providerId = parseId(req.params.id);
  const documentId = parseId(req.params.documentId);
  if (!providerId || !documentId) {
    return res.status(400).json({
      success: false,
      message: 'Valid provider and document IDs are required.',
    });
  }

  try {
    const document = await execute(
      supabase
        .from('provider_documents')
        .select('file_path')
        .eq('id', documentId)
        .eq('provider_id', providerId)
        .maybeSingle()
    );
    if (!document) {
      return res.status(404).json({
        success: false,
        message: 'Provider document not found.',
      });
    }

    const uploadsDirectory = path.resolve(__dirname, '..', 'uploads');
    const filePath = path.resolve(uploadsDirectory, path.basename(document.file_path));
    const relativePath = path.relative(uploadsDirectory, filePath);
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      return res.status(404).json({
        success: false,
        message: 'Provider document not found.',
      });
    }

    return res.sendFile(filePath, (err) => {
      if (err) {
        if (err.code === 'ENOENT') {
          return res.status(404).json({
            success: false,
            message: 'Provider document file is unavailable.',
          });
        }
        return next(err);
      }
    });
  } catch (err) {
    return next(err);
  }
}

async function loadComplaint(complaintId) {
  const complaints = await executeAll(() => {
    let query = supabase.from('complaints').select(
      'id, booking_id, user_id, subject, description, status, refund_amount, admin_resolution, created_at, updated_at'
    );
    if (complaintId !== undefined) query = query.eq('id', complaintId);
    return query.order('created_at', { ascending: false });
  });
  if (complaints.length === 0) return [];

  const bookingIds = [...new Set(complaints.map((complaint) => complaint.booking_id))];
  const [bookings, customers] = await Promise.all([
    executeAll(() =>
      supabase
        .from('bookings')
        .select('id, provider_id, service_id, status, scheduled_date, scheduled_slot, total_amount')
        .in('id', bookingIds)
    ),
    executeAll(() =>
      supabase
        .from('users')
        .select('id, full_name')
        .in('id', [...new Set(complaints.map((complaint) => complaint.user_id))])
    ),
  ]);
  const providerIds = [...new Set(bookings.map((booking) => booking.provider_id))];
  const serviceIds = [...new Set(bookings.map((booking) => booking.service_id))];
  const [providers, services, payments] = await Promise.all([
    providerIds.length
      ? executeAll(() =>
          supabase.from('providers').select('id, user_id, skills').in('id', providerIds)
        )
      : [],
    serviceIds.length
      ? executeAll(() =>
          supabase.from('services').select('id, name, category_id').in('id', serviceIds)
        )
      : [],
    executeAll(() =>
      supabase
        .from('payments')
        .select('booking_id, amount, status, method')
        .in('booking_id', bookingIds)
    ),
  ]);
  const providerUserIds = [...new Set(providers.map((provider) => provider.user_id))];
  const categoryIds = [...new Set(services.map((service) => service.category_id))];
  const [providerUsers, categories] = await Promise.all([
    providerUserIds.length
      ? executeAll(() =>
          supabase.from('users').select('id, full_name').in('id', providerUserIds)
        )
      : [],
    categoryIds.length
      ? executeAll(() =>
          supabase.from('categories').select('id, name').in('id', categoryIds)
        )
      : [],
  ]);

  const bookingsById = new Map(bookings.map((booking) => [booking.id, booking]));
  const customersById = new Map(customers.map((user) => [user.id, user]));
  const providersById = new Map(providers.map((provider) => [provider.id, provider]));
  const providerUsersById = new Map(providerUsers.map((user) => [user.id, user]));
  const servicesById = new Map(services.map((service) => [service.id, service]));
  const categoriesById = new Map(categories.map((category) => [category.id, category]));
  const paymentsByBookingId = new Map();
  for (const payment of payments) {
    const rows = paymentsByBookingId.get(payment.booking_id) || [];
    rows.push(payment);
    paymentsByBookingId.set(payment.booking_id, rows);
  }

  return complaints.map((complaint) => {
    const booking = bookingsById.get(complaint.booking_id);
    const provider = booking && providersById.get(booking.provider_id);
    const service = booking && servicesById.get(booking.service_id);
    const category = service && categoriesById.get(service.category_id);
    const paymentRows = paymentsByBookingId.get(complaint.booking_id) || [];
    const paymentMethods = [...new Set(paymentRows.map((payment) => payment.method))].sort();
    const amountPaid = paymentRows
      .filter((payment) => payment.status === 'paid')
      .reduce((sum, payment) => sum + Number(payment.amount), 0);
    const refundableAmount = paymentRows
      .filter((payment) => ['paid', 'pending'].includes(payment.status))
      .reduce((sum, payment) => sum + Number(payment.amount), 0);
    let paymentStatus = 'unpaid';
    if (paymentRows.length) {
      if (paymentRows.some((payment) => payment.status === 'paid')) paymentStatus = 'paid';
      else if (paymentRows.some((payment) => payment.status === 'pending')) paymentStatus = 'pending';
      else if (paymentRows.some((payment) => payment.status === 'refunded')) paymentStatus = 'refunded';
      else paymentStatus = 'failed';
    }

    return {
      ...complaint,
      booking_status: booking?.status,
      scheduled_date: booking?.scheduled_date,
      scheduled_slot: booking?.scheduled_slot,
      total_amount: Number(booking?.total_amount || 0),
      service_name: service?.name,
      customer_name: customersById.get(complaint.user_id)?.full_name,
      provider_name: providerUsersById.get(provider?.user_id)?.full_name,
      provider_skills: provider?.skills,
      category_name: category?.name,
      amount_paid: amountPaid,
      refundable_amount: refundableAmount,
      payment_status: paymentStatus,
      payment_methods: paymentMethods.length ? paymentMethods.join(', ') : null,
      refund_amount: Number(complaint.refund_amount || 0),
    };
  });
}

async function getComplaints(req, res, next) {
  try {
    const complaints = await loadComplaint();
    complaints.sort((a, b) => {
      const statusOrder = { open: 0, in_review: 1 };
      return (
        (statusOrder[a.status] ?? 2) - (statusOrder[b.status] ?? 2) ||
        new Date(b.created_at) - new Date(a.created_at) ||
        b.id - a.id
      );
    });
    return res.json({ success: true, complaints });
  } catch (err) {
    return next(err);
  }
}

async function updateComplaint(req, res, next) {
  const complaintId = parseId(req.params.id);
  const status = req.body?.status;
  const resolution =
    typeof req.body?.resolution === 'string' ? req.body.resolution.trim() : '';

  if (!complaintId) {
    return res.status(400).json({
      success: false,
      message: 'A valid complaint ID is required.',
    });
  }
  if (!['refunded', 'rejected', 'resolved'].includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Status must be refunded, rejected, or resolved.',
    });
  }
  if (resolution.length === 0 || resolution.length > 5000) {
    return res.status(400).json({
      success: false,
      message: 'Enter a resolution note of 1 to 5000 characters.',
    });
  }

  try {
    const resolutionResult = await execute(
      supabase.rpc('localfix_resolve_complaint', {
        p_complaint_id: complaintId,
        p_status: status,
        p_resolution: resolution,
      })
    );
    const updatedComplaint = (await loadComplaint(complaintId))[0];
    return res.json({
      success: true,
      message: `Complaint ${resolutionResult.status_label}.`,
      complaint: updatedComplaint,
    });
  } catch (err) {
    if (err.code === 'P0001') {
      if (err.message.includes('COMPLAINT_NOT_FOUND')) {
        return res.status(404).json({ success: false, message: 'Complaint not found.' });
      }
      if (err.message.includes('COMPLAINT_ALREADY_RESOLVED')) {
        return res.status(409).json({
          success: false,
          message: 'This complaint has already been resolved.',
        });
      }
      if (err.message.includes('NO_REFUNDABLE_PAYMENT')) {
        return res.status(409).json({
          success: false,
          message: 'No paid or pending payment is available to refund.',
        });
      }
    }
    return next(err);
  }
}

module.exports = {
  getDashboard,
  getComplaints,
  updateComplaint,
  getUsers,
  updateUser,
  getProviderDocuments,
  getProviderDocumentFile,
};
