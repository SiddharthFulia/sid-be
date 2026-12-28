// Current numbers from free, keyless public APIs.

const get = async (url, signal) => {
  const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; PageReader/1.0)' }, signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]) });
  if (!res.ok) throw new Error(`the source answered with ${res.status}`);
  return res.json();
};

const WEATHER = { 0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 80: 'rain showers', 81: 'rain showers', 82: 'violent showers', 95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with hail' };

export default [
  {
    name: 'weather',
    description: 'Current weather and a 5-day forecast for a place.',
    parameters: { type: 'object', properties: { place: { type: 'string', description: 'City name' } }, required: ['place'] },
    label: (a) => `Weather in ${a.place}`,
    async run({ place }, { signal }) {
      const geo = await get(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(String(place).slice(0, 80))}`, signal);
      const p = geo.results?.[0];
      if (!p) return { ok: false, text: `No place called "${place}" was found.` };
      const w = await get(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=5&timezone=auto`, signal);
      const c = w.current;
      const days = w.daily.time.map((d, i) => `${d}: ${w.daily.temperature_2m_min[i]} to ${w.daily.temperature_2m_max[i]} °C, ${WEATHER[w.daily.weather_code[i]] || 'mixed'}, rain chance ${w.daily.precipitation_probability_max[i] ?? '?'}%`);
      return `${p.name}, ${p.country} at ${c.time} local time: ${c.temperature_2m} °C (feels like ${c.apparent_temperature}), ${WEATHER[c.weather_code] || 'mixed'}, humidity ${c.relative_humidity_2m}%, wind ${c.wind_speed_10m} km/h.\n${days.join('\n')}\nSource: Open-Meteo`;
    },
  },
  {
    name: 'exchange_rate',
    description: 'Convert between currencies, or get the price of a cryptocurrency (use its full name, for example "bitcoin").',
    parameters: { type: 'object', properties: { from: { type: 'string', description: 'Currency code or crypto name' }, to: { type: 'string', description: 'Currency code' }, amount: { type: 'number' } }, required: ['from', 'to'] },
    label: (a) => `${a.from} to ${a.to}`,
    async run({ from, to, amount = 1 }, { signal }) {
      const n = Number(amount) || 1;
      const target = String(to).trim().toUpperCase();
      const source = String(from).trim();
      if (/^[A-Za-z]{3}$/.test(source)) {
        const d = await get(`https://open.er-api.com/v6/latest/${source.toUpperCase()}`, signal);
        const rate = d.rates?.[target];
        if (rate) return `${n} ${source.toUpperCase()} = ${(n * rate).toFixed(4)} ${target} (rate ${rate}, updated ${d.time_last_update_utc}). Source: open.er-api.com`;
      }
      const id = source.toLowerCase().replace(/\s+/g, '-');
      const d = await get(`https://api.coingecko.com/api/v3/simple/price?include_24hr_change=true&ids=${encodeURIComponent(id)}&vs_currencies=${encodeURIComponent(target.toLowerCase())}`, signal);
      const price = d[id]?.[target.toLowerCase()];
      if (price === undefined) return { ok: false, text: `No rate found for ${from} to ${to}.` };
      return `${n} ${id} = ${n * price} ${target}, ${Number(d[id][`${target.toLowerCase()}_24h_change`] || 0).toFixed(2)}% in 24h. Source: CoinGecko`;
    },
  },
];
