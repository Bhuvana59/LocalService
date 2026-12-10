const { supabase, execute } = require('../config/db');

async function getProviderIdForUser(userId) {
  const provider = await execute(
    supabase.from('providers').select('id').eq('user_id', userId).maybeSingle()
  );
  return provider?.id || null;
}

function validateServicePayload(body) {
  const errors = {};
  const serviceId = Number(body.service_id);
  const customPrice = Number(body.custom_price);
  const priceType =
    typeof body.price_type === 'string'
      ? body.price_type.trim().toLowerCase()
      : '';

  const rawDays = Array.isArray(body.available_days) ? body.available_days : [];
  const days = [...new Set(rawDays.map(Number))].filter(
    (d) => Number.isInteger(d) && d >= 0 && d <= 6
  );
  const startTime =
    typeof body.start_time === 'string' &&
    /^\d{2}:\d{2}(:\d{2})?$/.test(body.start_time)
      ? body.start_time.slice(0, 5)
      : '';
  const endTime =
    typeof body.end_time === 'string' &&
    /^\d{2}:\d{2}(:\d{2})?$/.test(body.end_time)
      ? body.end_time.slice(0, 5)
      : '';

  if (!Number.isInteger(serviceId) || serviceId <= 0) {
    errors.service_id = 'Please choose a service.';
  }
  if (!Number.isFinite(customPrice) || customPrice <= 0) {
    errors.custom_price = 'Please enter a price greater than 0.';
  }
  if (!['fixed', 'hourly'].includes(priceType)) {
    errors.price_type = 'Price type must be fixed or hourly.';
  }
  if (days.length === 0) {
    errors.available_days = 'Select at least one available day.';
  }
  if (!startTime || !endTime || startTime >= endTime) {
    errors.hours = 'Enter valid working hours with the end time after the start time.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    clean: {
      service_id: serviceId,
      custom_price: Number(customPrice.toFixed(2)),
      price_type: priceType,
      days,
      start_time: startTime,
      end_time: endTime,
    },
  };
}

async function getServiceCatalog(req, res, next) {
  try {
    const [categories, services] = await Promise.all([
      execute(
        supabase
          .from('categories')
          .select('id, name, slug')
          .eq('is_active', 1)
          .order('id', { ascending: true })
      ),
      execute(
        supabase
          .from('services')
          .select('id, category_id, name, base_price, duration_mins')
          .eq('is_active', 1)
          .order('category_id', { ascending: true })
          .order('name', { ascending: true })
      ),
    ]);

    return res.json({ success: true, categories, services });
  } catch (err) {
    return next(err);
  }
}

async function getMyServices(req, res, next) {
  try {
    const providerId = await getProviderIdForUser(req.user.id);
    if (!providerId) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    const providerServices = await execute(
      supabase
        .from('provider_services')
        .select('id, service_id, custom_price, price_type, is_active')
        .eq('provider_id', providerId)
        .order('id', { ascending: false })
    );
    const serviceIds = [...new Set(providerServices.map((service) => service.service_id))];
    const services = serviceIds.length
      ? await execute(
          supabase
            .from('services')
            .select('id, name, category_id')
            .in('id', serviceIds)
        )
      : [];
    const categoryIds = [...new Set(services.map((service) => service.category_id))];
    const categories = categoryIds.length
      ? await execute(
          supabase.from('categories').select('id, name').in('id', categoryIds)
        )
      : [];
    const serviceById = new Map(services.map((service) => [service.id, service]));
    const categoryById = new Map(categories.map((category) => [category.id, category]));
    const serviceRows = providerServices.map((providerService) => {
      const service = serviceById.get(providerService.service_id);
      return {
        ...providerService,
        service_name: service?.name,
        category_id: service?.category_id,
        category_name: categoryById.get(service?.category_id)?.name,
      };
    });
    const availability = await execute(
      supabase
        .from('availability')
        .select('id, day_of_week, start_time, end_time, is_available')
        .eq('provider_id', providerId)
        .eq('is_available', 1)
        .order('day_of_week', { ascending: true })
    );

    return res.json({ success: true, services: serviceRows, availability });
  } catch (err) {
    return next(err);
  }
}

async function createMyService(req, res, next) {
  const { isValid, errors, clean } = validateServicePayload(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      message: 'Please fix the highlighted fields.',
      errors,
    });
  }

  try {
    const providerId = await getProviderIdForUser(req.user.id);
    if (!providerId) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    const service = await execute(
      supabase
        .from('services')
        .select('id')
        .eq('id', clean.service_id)
        .eq('is_active', 1)
        .maybeSingle()
    );
    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Selected service does not exist.',
      });
    }

    const duplicate = await execute(
      supabase
        .from('provider_services')
        .select('id')
        .eq('provider_id', providerId)
        .eq('service_id', clean.service_id)
        .maybeSingle()
    );
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'You already added this service. Edit the existing row instead.',
      });
    }

    const createdId = await execute(
      supabase.rpc('localfix_save_provider_service', {
        p_provider_id: providerId,
        p_row_id: null,
        p_service_id: clean.service_id,
        p_custom_price: clean.custom_price,
        p_price_type: clean.price_type,
        p_days: clean.days,
        p_start_time: clean.start_time,
        p_end_time: clean.end_time,
      })
    );

    return res.status(201).json({
      success: true,
      message: 'Service added successfully.',
      id: createdId,
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'You already added this service. Edit the existing row instead.',
      });
    }
    return next(err);
  }
}

async function updateMyService(req, res, next) {
  const rowId = Number(req.params.id);
  if (!Number.isInteger(rowId) || rowId <= 0) {
    return res.status(400).json({ success: false, message: 'Invalid service ID.' });
  }

  const { isValid, errors, clean } = validateServicePayload(req.body);
  if (!isValid) {
    return res.status(400).json({
      success: false,
      message: 'Please fix the highlighted fields.',
      errors,
    });
  }

  try {
    const providerId = await getProviderIdForUser(req.user.id);
    if (!providerId) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    const owned = await execute(
      supabase
        .from('provider_services')
        .select('id')
        .eq('id', rowId)
        .eq('provider_id', providerId)
        .maybeSingle()
    );
    if (!owned) {
      return res.status(404).json({
        success: false,
        message: 'Service not found for your account.',
      });
    }

    const duplicate = await execute(
      supabase
        .from('provider_services')
        .select('id')
        .eq('provider_id', providerId)
        .eq('service_id', clean.service_id)
        .neq('id', rowId)
        .maybeSingle()
    );
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'You already have another listing for this service.',
      });
    }

    await execute(
      supabase.rpc('localfix_save_provider_service', {
        p_provider_id: providerId,
        p_row_id: rowId,
        p_service_id: clean.service_id,
        p_custom_price: clean.custom_price,
        p_price_type: clean.price_type,
        p_days: clean.days,
        p_start_time: clean.start_time,
        p_end_time: clean.end_time,
      })
    );

    return res.json({
      success: true,
      message: 'Service updated successfully.',
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'You already have another listing for this service.',
      });
    }
    if (err.code === 'P0001' && err.message.includes('SERVICE_NOT_FOUND')) {
      return res.status(404).json({
        success: false,
        message: 'Selected service does not exist.',
      });
    }
    if (err.code === 'P0001' && err.message.includes('SERVICE_LISTING_NOT_FOUND')) {
      return res.status(404).json({
        success: false,
        message: 'Service not found for your account.',
      });
    }
    return next(err);
  }
}

async function deleteMyService(req, res, next) {
  const rowId = Number(req.params.id);
  if (!Number.isInteger(rowId) || rowId <= 0) {
    return res.status(400).json({ success: false, message: 'Invalid service ID.' });
  }

  try {
    const providerId = await getProviderIdForUser(req.user.id);
    if (!providerId) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found.',
      });
    }

    const deleted = await execute(
      supabase
        .from('provider_services')
        .delete()
        .eq('id', rowId)
        .eq('provider_id', providerId)
        .select('id')
    );
    if (deleted.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Service not found for your account.',
      });
    }

    return res.json({ success: true, message: 'Service removed.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getServiceCatalog,
  getMyServices,
  createMyService,
  updateMyService,
  deleteMyService,
};
