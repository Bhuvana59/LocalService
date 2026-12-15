const geocodeCache = new Map();
let lastGeocodeRequestAt = 0;
let geocodeRequestQueue = Promise.resolve();

function fetchNominatim(url) {
  const request = geocodeRequestQueue.then(async () => {
    const wait = Math.max(0, 1000 - (Date.now() - lastGeocodeRequestAt));
    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }

    lastGeocodeRequestAt = Date.now();
    return fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'LocalFix/1.0',
      },
      signal: AbortSignal.timeout(8000),
    });
  });

  geocodeRequestQueue = request.then(
    () => undefined,
    () => undefined
  );
  return request;
}

async function searchLocations(req, res) {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (query.length < 2 || query.length > 120) {
    return res.status(400).json({
      success: false,
      message: 'Enter a location between 2 and 120 characters.',
    });
  }

  const cacheKey = query.toLowerCase();
  const cachedResults = geocodeCache.get(cacheKey);
  if (cachedResults) {
    return res.json({ success: true, locations: cachedResults });
  }

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.search = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    limit: '5',
    addressdetails: '0',
    'accept-language': 'en',
  }).toString();

  let response;
  try {
    response = await fetchNominatim(url);
  } catch (error) {
    console.error('[Location lookup] Nominatim request failed:', error.name);
    return res.status(502).json({
      success: false,
      message: 'Location search is temporarily unavailable. Please try again.',
    });
  }

  if (!response.ok) {
    console.error('[Location lookup] Nominatim returned HTTP', response.status);
    return res.status(502).json({
      success: false,
      message: 'Location search is temporarily unavailable. Please try again.',
    });
  }

  let results;
  try {
    results = await response.json();
  } catch {
    console.error('[Location lookup] Nominatim returned invalid JSON.');
    return res.status(502).json({
      success: false,
      message: 'Location search is temporarily unavailable. Please try again.',
    });
  }

  if (!Array.isArray(results)) {
    console.error('[Location lookup] Nominatim returned an invalid response.');
    return res.status(502).json({
      success: false,
      message: 'Location search is temporarily unavailable. Please try again.',
    });
  }

  const locations = results.flatMap((result) => {
    const latitude = Number(result.lat);
    const longitude = Number(result.lon);
    if (
      typeof result.display_name !== 'string' ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      return [];
    }
    return [{ label: result.display_name, latitude, longitude }];
  });

  geocodeCache.set(cacheKey, locations);
  if (geocodeCache.size > 100) {
    geocodeCache.delete(geocodeCache.keys().next().value);
  }

  return res.json({ success: true, locations });
}

module.exports = { searchLocations };
