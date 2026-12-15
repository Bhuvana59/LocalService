const { supabase, execute } = require('../config/db');

const EARTH_RADIUS_KM = 6371;

function parseCoordinate(value) {
  if (value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getBoundingBox(latitude, longitude, radiusKm) {
  const angularDistance = radiusKm / EARTH_RADIUS_KM;
  const latitudeDelta = (angularDistance * 180) / Math.PI;
  const minLatitude = Math.max(-90, latitude - latitudeDelta);
  const maxLatitude = Math.min(90, latitude + latitudeDelta);
  const furthestLatitudeRadians =
    (Math.max(Math.abs(minLatitude), Math.abs(maxLatitude)) * Math.PI) / 180;
  const longitudeDelta =
    Math.cos(furthestLatitudeRadians) <= 0
      ? 180
      : Math.min(
          180,
          (angularDistance / Math.cos(furthestLatitudeRadians) * 180) / Math.PI
        );
  const minLongitude = ((longitude - longitudeDelta + 540) % 360) - 180;
  const maxLongitude = ((longitude + longitudeDelta + 540) % 360) - 180;

  return {
    minLatitude,
    maxLatitude,
    minLongitude,
    maxLongitude,
    crossesAntimeridian: minLongitude > maxLongitude,
    includesAllLongitudes: longitudeDelta >= 180,
  };
}

function distanceKm(latitude, longitude, providerLatitude, providerLongitude) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latDelta = radians(providerLatitude - latitude);
  const lngDelta = radians(providerLongitude - longitude);
  const haversine =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(radians(latitude)) *
      Math.cos(radians(providerLatitude)) *
      Math.sin(lngDelta / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

function normalizeLocationText(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

async function getProviders(req, res, next) {
  const latitude = parseCoordinate(req.query.lat);
  const longitude = parseCoordinate(req.query.lng);
  const hasLatitude = req.query.lat !== undefined && req.query.lat !== '';
  const hasLongitude = req.query.lng !== undefined && req.query.lng !== '';
  const radiusKm =
    req.query.radius === undefined || req.query.radius === ''
      ? 25
      : Number(req.query.radius);
  const sort = req.query.sort || 'top_rated';
  const verifiedOnly = req.query.verified_only !== 'false';
  const category =
    typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const area = typeof req.query.area === 'string' ? req.query.area.trim() : '';
  const areaTerms = area
    .split(/[,;]+/)
    .map((term) => term.trim())
    .filter((term) => term.length >= 2);

  if (
    req.query.verified_only !== undefined &&
    !['true', 'false'].includes(req.query.verified_only)
  ) {
    return res.status(400).json({
      success: false,
      message: 'verified_only must be true or false.',
    });
  }
  if (hasLatitude !== hasLongitude) {
    return res.status(400).json({
      success: false,
      message: 'Provide both latitude and longitude to search by distance.',
    });
  }
  if (
    (hasLatitude &&
      (latitude === null ||
        latitude < -90 ||
        latitude > 90 ||
        longitude === null ||
        longitude < -180 ||
        longitude > 180)) ||
    (req.query.radius !== undefined &&
      (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 500))
  ) {
    return res.status(400).json({
      success: false,
      message: 'Coordinates or radius are outside the supported range.',
    });
  }
  if (!['nearest', 'top_rated', 'lowest_price'].includes(sort)) {
    return res.status(400).json({
      success: false,
      message: 'Sort must be nearest, top_rated, or lowest_price.',
    });
  }
  if (sort === 'nearest' && !hasLatitude) {
    return res.status(400).json({
      success: false,
      message: 'Provide your location to sort providers by distance.',
    });
  }
  if (category.length > 120) {
    return res.status(400).json({
      success: false,
      message: 'Category must be 120 characters or fewer.',
    });
  }
  if (area.length > 120) {
    return res.status(400).json({
      success: false,
      message: 'Area must be 120 characters or fewer.',
    });
  }

  try {
    const buildProviderQuery = () => {
      let query = supabase
        .from('providers')
        .select(
          'id, user_id, skills, service_area, experience_years, service_radius, avg_rating, total_reviews, verification_status, latitude, longitude'
        )
        .eq('is_available', 1);
      if (verifiedOnly) {
        query = query.eq('verification_status', 'approved');
      }
      return query;
    };

    let providerQuery = buildProviderQuery();
    if (hasLatitude) {
      const bounds = getBoundingBox(latitude, longitude, radiusKm);
      providerQuery = providerQuery
        .gte('latitude', bounds.minLatitude)
        .lte('latitude', bounds.maxLatitude);
      if (!bounds.includesAllLongitudes) {
        providerQuery = bounds.crossesAntimeridian
          ? providerQuery.or(
              `longitude.gte.${bounds.minLongitude},longitude.lte.${bounds.maxLongitude}`
            )
          : providerQuery
              .gte('longitude', bounds.minLongitude)
              .lte('longitude', bounds.maxLongitude);
      }
    }

    let providers =
      !hasLatitude && areaTerms.length > 0
        ? []
        : await execute(providerQuery);
    if (areaTerms.length > 0) {
      const areaProviderLists = await Promise.all(
        areaTerms.map((term) => {
          const escapedArea = term.replace(/[\\%_]/g, '\\$&');
          return execute(
            buildProviderQuery().ilike('service_area', `%${escapedArea}%`)
          );
        })
      );
      const areaProviders = areaProviderLists.flat();
      const providersById = new Map(
        [...providers, ...areaProviders].map((provider) => [provider.id, provider])
      );
      providers = [...providersById.values()];
    }
    if (providers.length === 0) {
      return res.json({ success: true, providers: [] });
    }

    const userIds = [...new Set(providers.map((provider) => provider.user_id))];
    const users = await execute(
      supabase
        .from('users')
        .select('id, full_name, photo_path')
        .eq('is_active', 1)
        .in('id', userIds)
    );
    const activeUsers = new Map(users.map((user) => [user.id, user]));
    const activeProviders = providers.filter((provider) => activeUsers.has(provider.user_id));
    if (activeProviders.length === 0) {
      return res.json({ success: true, providers: [] });
    }

    const providerIds = activeProviders.map((provider) => provider.id);
    const providerServices = await execute(
      supabase
        .from('provider_services')
        .select('provider_id, service_id, custom_price, price_type')
        .eq('is_active', 1)
        .in('provider_id', providerIds)
    );
    const serviceIds = [...new Set(providerServices.map((service) => service.service_id))];
    const services = serviceIds.length
      ? await execute(
          supabase
            .from('services')
            .select('id, category_id, name, duration_mins')
            .eq('is_active', 1)
            .in('id', serviceIds)
        )
      : [];
    const categoryIds = [...new Set(services.map((service) => service.category_id))];
    const categories = categoryIds.length
      ? await execute(
          supabase
            .from('categories')
            .select('id, name, slug')
            .eq('is_active', 1)
            .in('id', categoryIds)
        )
      : [];
    const serviceById = new Map(services.map((service) => [service.id, service]));
    const categoryById = new Map(categories.map((item) => [item.id, item]));
    const offeringsByProvider = new Map();
    const normalizedAreaTerms = areaTerms
      .map(normalizeLocationText)
      .filter(Boolean);

    for (const offering of providerServices) {
      const service = serviceById.get(offering.service_id);
      const serviceCategory = service && categoryById.get(service.category_id);
      if (!serviceCategory) continue;
      if (
        category &&
        serviceCategory.slug !== category &&
        serviceCategory.name.toLowerCase() !== category.toLowerCase()
      ) {
        continue;
      }
      const offers = offeringsByProvider.get(offering.provider_id) || {
        categoryNames: new Set(),
        prices: [],
        services: [],
      };
      offers.categoryNames.add(serviceCategory.name);
      offers.prices.push(Number(offering.custom_price));
      offers.services.push({
        id: service.id,
        name: service.name,
        category: serviceCategory.name,
        custom_price: Number(offering.custom_price),
        price_type: offering.price_type,
        duration_mins: Number(service.duration_mins),
      });
      offeringsByProvider.set(offering.provider_id, offers);
    }

    const results = activeProviders.flatMap((provider) => {
      const offers = offeringsByProvider.get(provider.id);
      if (!offers) return [];
      const normalizedServiceArea = normalizeLocationText(
        String(provider.service_area || '')
      );
      const matchesServiceArea = normalizedAreaTerms.some((term) =>
        normalizedServiceArea.includes(term)
      );
      if (areaTerms.length > 0 && !hasLatitude && !matchesServiceArea) {
        return [];
      }
      const providerLocation =
        hasLatitude &&
        provider.latitude !== null &&
        provider.latitude !== undefined &&
        provider.longitude !== null &&
        provider.longitude !== undefined;
      const distance = providerLocation
        ? distanceKm(latitude, longitude, Number(provider.latitude), Number(provider.longitude))
        : null;
      if (
        hasLatitude &&
        ((distance === null && !matchesServiceArea) ||
          (distance !== null && distance > radiusKm))
      ) {
        return [];
      }
      const user = activeUsers.get(provider.user_id);
      return [{
        id: provider.id,
        user_id: provider.user_id,
        full_name: user.full_name,
        photo_path: user.photo_path,
        skills: provider.skills,
        service_area: provider.service_area,
        experience_years: provider.experience_years,
        service_radius: provider.service_radius,
        avg_rating: provider.avg_rating,
        total_reviews: provider.total_reviews,
        verification_status: provider.verification_status,
        latitude: provider.latitude,
        longitude: provider.longitude,
        categories: [...offers.categoryNames].sort().join(', '),
        services: offers.services.sort((a, b) => a.name.localeCompare(b.name)),
        starting_price: Math.min(...offers.prices),
        distance_km: distance,
      }];
    });

    const sorters = {
      nearest: (a, b) =>
        (a.distance_km ?? Number.POSITIVE_INFINITY) -
          (b.distance_km ?? Number.POSITIVE_INFINITY) ||
        Number(b.avg_rating) - Number(a.avg_rating),
      top_rated: (a, b) =>
        Number(b.avg_rating) - Number(a.avg_rating) ||
        Number(b.total_reviews) - Number(a.total_reviews),
      lowest_price: (a, b) =>
        a.starting_price - b.starting_price || Number(b.avg_rating) - Number(a.avg_rating),
    };
    results.sort((a, b) => sorters[sort](a, b) || a.id - b.id);

    return res.json({ success: true, providers: results });
  } catch (err) {
    return next(err);
  }
}

async function getCategories(req, res, next) {
  try {
    const categories = await execute(
      supabase
        .from('categories')
        .select('id, name, slug, description, icon')
        .eq('is_active', 1)
        .order('id', { ascending: true })
    );
    const categoryIds = categories.map((category) => category.id);
    const services = categoryIds.length
      ? await execute(
          supabase
            .from('services')
            .select('id, category_id, base_price')
            .eq('is_active', 1)
            .in('category_id', categoryIds)
        )
      : [];
    const serviceStats = new Map();
    for (const service of services) {
      const stats = serviceStats.get(service.category_id) || { minPrice: Infinity, count: 0 };
      stats.minPrice = Math.min(stats.minPrice, Number(service.base_price));
      stats.count += 1;
      serviceStats.set(service.category_id, stats);
    }

    return res.json({
      success: true,
      categories: categories.map((category) => {
        const stats = serviceStats.get(category.id);
        return {
          ...category,
          min_price: stats ? stats.minPrice : null,
          service_count: stats ? stats.count : 0,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function getTopProviders(req, res, next) {
  try {
    const providers = await execute(
      supabase
        .from('providers')
        .select(
          'id, user_id, skills, service_area, experience_years, verification_status, avg_rating, total_reviews'
        )
        .eq('verification_status', 'approved')
        .order('avg_rating', { ascending: false })
        .order('total_reviews', { ascending: false })
        .order('id', { ascending: true })
    );
    const userIds = providers.map((provider) => provider.user_id);
    const users = userIds.length
      ? await execute(
          supabase
            .from('users')
            .select('id, full_name')
            .eq('is_active', 1)
            .in('id', userIds)
        )
      : [];
    const usersById = new Map(users.map((user) => [user.id, user]));
    const results = providers
      .filter((provider) => usersById.has(provider.user_id))
      .slice(0, 4)
      .map((provider) => ({
        id: provider.id,
        full_name: usersById.get(provider.user_id).full_name,
        skills: provider.skills,
        service_area: provider.service_area,
        experience_years: provider.experience_years,
        verification_status: provider.verification_status,
        avg_rating: provider.avg_rating,
        total_reviews: provider.total_reviews,
      }));

    return res.json({ success: true, providers: results });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCategories,
  getProviders,
  getTopProviders,
};
