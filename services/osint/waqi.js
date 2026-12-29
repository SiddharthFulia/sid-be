// City air quality. WAQI's shared `demo` token answers every city with the
// Shanghai station, so without a WAQI_TOKEN we geocode the city and read the US
// AQI from Open-Meteo (keyless), returned in the same shape WAQI uses.
import { fetchJson, cached, required } from './_common.js';

const POLLUTANTS = { pm25: 'pm2_5', pm10: 'pm10', o3: 'ozone', no2: 'nitrogen_dioxide', so2: 'sulphur_dioxide', co: 'carbon_monoxide' };

async function fromOpenMeteo(city) {
  const name = city.replace(/-/g, ' ');
  const geo = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1`);
  const place = geo.results?.[0];
  if (!place) {
    const e = new Error(`No city called "${city}" found`);
    e.status = 404;
    throw e;
  }
  const fields = ['us_aqi', ...Object.values(POLLUTANTS).map((f) => `us_aqi_${f}`)].join(',');
  const { current } = await fetchJson(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${place.latitude}&longitude=${place.longitude}&current=${fields}`);
  const iaqi = {};
  for (const [key, field] of Object.entries(POLLUTANTS)) {
    const v = current[`us_aqi_${field}`];
    if (v != null) iaqi[key] = { v };
  }
  return {
    status: 'ok',
    data: {
      aqi: current.us_aqi,
      city: { name: [place.name, place.admin1, place.country].filter(Boolean).join(', '), geo: [place.latitude, place.longitude] },
      iaqi,
      time: { iso: `${current.time}Z` },
      attributions: [{ name: 'Open-Meteo / CAMS', url: 'https://open-meteo.com/' }],
    },
  };
}

export default {
  name: 'waqi',
  description: 'Current air-quality index (US AQI) for a city, with a pollutant breakdown.',
  paramSchema: [
    { key: 'city', label: 'City', type: 'text', placeholder: 'delhi', helper: 'City name, e.g. delhi or new york', required: true, source: 'path' },
  ],
  needsKey: null,
  async run({ city }) {
    const q = required(city, 'city').toLowerCase();
    const token = process.env.WAQI_TOKEN;
    return cached(`waqi:${q}`, 5 * 60 * 1000, () => (token
      ? fetchJson(`https://api.waqi.info/feed/${encodeURIComponent(q)}/?token=${token}`)
      : fromOpenMeteo(q)));
  },
};
