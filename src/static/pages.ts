/**
 * Static HTML and data files for clients that don't run JavaScript, such as AI
 * agents and crawlers. Loaded from vite.config.ts, so use relative imports only.
 */

import type { ElevationBand, Resort } from '../types';
import { DAILY_VARS, HOURLY_VARS, OPEN_METEO_BASE, qs } from '../data/openmeteoUrl';

export const SITE_URL = 'https://pow.fyi';

const BANDS: ElevationBand[] = ['base', 'mid', 'top'];

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function link(url: string, text: string): string {
  return `<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>`;
}

export function resortUrl(resort: Resort): string {
  return `${SITE_URL}/resort/${resort.slug}`;
}

/** Live Open-Meteo forecast for one elevation band, fetchable with a plain GET. */
export function forecastUrl(
  resort: Resort,
  band: ElevationBand,
  resolution: 'daily' | 'hourly',
): string {
  return `${OPEN_METEO_BASE}/forecast?${qs({
    latitude: resort.lat,
    longitude: resort.lon,
    elevation: resort.elevation[band],
    ...(resolution === 'daily' ? { daily: DAILY_VARS } : { hourly: HOURLY_VARS }),
    timezone: 'auto',
    forecast_days: resolution === 'daily' ? 7 : 3,
  })}`;
}

/* ── Page bodies ────────────────────────────────── */

export function renderHomeBody(resorts: Resort[]): string {
  const byRegion = new Map<string, Resort[]>();
  for (const resort of resorts) {
    const key = `${resort.region}, ${resort.country}`;
    byRegion.set(key, [...(byRegion.get(key) ?? []), resort]);
  }

  const regions = [...byRegion.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([region, list]) => {
      const items = list.map((r) => `<li>${link(resortUrl(r), r.name)}</li>`).join('\n');
      return `<h3>${escapeHtml(region)}</h3>\n<ul>\n${items}\n</ul>`;
    })
    .join('\n');

  return `<main class="static-page">
<h1>Pow.fyi: ski resort snow forecasts</h1>
<p>Free and open-source snow forecasts for ${resorts.length} ski resorts in North America.</p>
<p>Each resort page below links to its live forecast as JSON. See also ${link(`${SITE_URL}/resorts.json`, 'all resorts as JSON')} and ${link(`${SITE_URL}/llms.txt`, 'the guide for AI agents')}.</p>
<h2>Resorts</h2>
${regions}
</main>`;
}

export function renderResortBody(resort: Resort): string {
  const { elevation } = resort;
  const facts = [
    `Location: ${resort.region}, ${resort.country} (${resort.lat}, ${resort.lon})`,
    `Elevation: base ${elevation.base} m, mid ${elevation.mid} m, top ${elevation.top} m`,
    `Vertical drop: ${resort.verticalDrop} m`,
    ...(resort.lifts !== undefined ? [`Lifts: ${resort.lifts}`] : []),
    ...(resort.acres !== undefined ? [`Skiable acres: ${resort.acres}`] : []),
  ].map((fact) => `<li>${escapeHtml(fact)}</li>`);
  if (resort.website) facts.push(`<li>${link(resort.website, 'Resort website')}</li>`);
  if (resort.camsUrl) facts.push(`<li>${link(resort.camsUrl, 'Webcams')}</li>`);

  const forecasts = BANDS.map((band) => {
    const daily = link(forecastUrl(resort, band, 'daily'), `${band} daily forecast, 7 days`);
    const hourly = link(forecastUrl(resort, band, 'hourly'), `${band} hourly forecast, 3 days`);
    return `<li>${daily}</li>\n<li>${hourly}</li>`;
  }).join('\n');

  const nws = resort.country === 'US'
    ? `\n<p>US National Weather Service: ${link(
      `https://api.weather.gov/points/${resort.lat.toFixed(4)},${resort.lon.toFixed(4)}`,
      'grid lookup for this resort',
    )}. Its <code>forecastGridData</code> URL returns forecaster-adjusted <code>snowfallAmount</code>.</p>`
    : '';

  return `<main class="static-page">
<h1>${escapeHtml(resort.name)} snow forecast</h1>
<ul>
${facts.join('\n')}
</ul>
<h2>Live forecast data (JSON)</h2>
<p>This static page has no forecast numbers. Fetch a link below for the current forecast. No API key is needed.</p>
<ul>
${forecasts}
</ul>
<p>Units: snowfall in cm, rain and precipitation in mm, temperature in °C, wind in km/h, freezing level and snow depth in m. Times are local to the resort.</p>
<p>These are raw forecasts from ${link('https://open-meteo.com/', 'Open-Meteo')} (CC BY 4.0). The Pow.fyi app averages several models and recalculates snowfall in the browser, so its snowfall totals can differ.</p>${nws}
<p>${link(`${SITE_URL}/`, 'All resorts')}</p>
</main>`;
}

/* ── Whole documents ────────────────────────────── */

const EMPTY_ROOT = '<div id="root"></div>';

/** Put static content inside #root. React replaces it when the app renders. */
export function insertBody(html: string, body: string): string {
  if (!html.includes(EMPTY_ROOT)) {
    throw new Error(`index.html must contain ${EMPTY_ROOT}`);
  }
  return html.replace(EMPTY_ROOT, () => `<div id="root">${body}</div>`);
}

/** Turn the built app shell (with an empty #root) into one resort's page. */
export function renderResortPage(shell: string, resort: Resort): string {
  const title = escapeHtml(`${resort.name} Snow Forecast — Pow.fyi`);
  const description = escapeHtml(
    `Snow forecast for ${resort.name}, ${resort.region}: 7-day snowfall, temperature, wind and freezing level at base, mid and top elevations.`,
  );
  const head = shell
    .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
    .replace(
      /<meta name="description"[^>]*>/,
      () => `<meta name="description" content="${description}" />`,
    );
  return insertBody(head, renderResortBody(resort));
}

/* ── Data files ─────────────────────────────────── */

export function renderResortsJson(resorts: Resort[]): string {
  return JSON.stringify({
    units: { elevation: 'm', verticalDrop: 'm' },
    forecasts: 'Each resort url is an HTML page that links to its live forecast JSON.',
    resorts: resorts.map((resort) => ({ ...resort, url: resortUrl(resort) })),
  }, null, 1);
}

export function renderSitemap(resorts: Resort[]): string {
  const urls = [`${SITE_URL}/`, ...resorts.map(resortUrl)]
    .map((url) => `  <url><loc>${escapeHtml(url)}</loc></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}
