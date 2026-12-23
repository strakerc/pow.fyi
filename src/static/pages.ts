/**
 * Static HTML and data files for clients that don't run JavaScript, such as AI
 * agents and crawlers. Loaded from vite.config.ts, so use relative imports only.
 */

import type { ElevationBand, Resort } from '../types';

export const SITE_URL = 'https://pow.fyi';

/** Written by scripts/fetch-forecasts.ts, read by the build. */
export const FORECASTS_FILE = '.static-forecasts.json';

export interface StaticForecastDay {
  date: string;
  weather: string;
  snowfallCm: number;
  precipitationMm: number;
  highC: number;
  lowC: number;
  windGustsKmh: number;
}

export interface StaticForecast {
  fetchedAt: string;
  /** Mid-mountain, in the resort's local dates */
  days: StaticForecastDay[];
}

export type StaticForecasts = Record<string, StaticForecast>;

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

/** Raw 7-day Open-Meteo forecast for one elevation band. */
export function forecastUrl(resort: Resort, band: ElevationBand): string {
  return `https://api.open-meteo.com/v1/forecast?latitude=${resort.lat}&longitude=${resort.lon}`
    + `&elevation=${resort.elevation[band]}&timezone=auto&forecast_days=7`
    + '&daily=snowfall_sum,precipitation_sum,temperature_2m_max,temperature_2m_min,wind_gusts_10m_max';
}

function fmt(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return 'n/a';
  return value.toFixed(digits).replace(/^-(0(\.0+)?)$/, '$1'); // no "-0"
}

function snow(cm: number): string {
  return `${fmt(cm / 2.54, 1)} in (${fmt(cm, 1)} cm)`;
}

function temperature(celsius: number): string {
  return `${fmt(celsius * 9 / 5 + 32)}°F (${fmt(celsius)}°C)`;
}

function totalSnowfallCm(forecast: StaticForecast): number {
  return forecast.days.reduce((sum, day) => sum + day.snowfallCm, 0);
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
<p>Each resort page below has a 7-day forecast. See also ${link(`${SITE_URL}/resorts.json`, 'all resorts as JSON')} and ${link(`${SITE_URL}/llms.txt`, 'the guide for AI agents')}.</p>
<h2>Resorts</h2>
${regions}
</main>`;
}

function renderForecast(resort: Resort, forecast: StaticForecast): string {
  const rows = forecast.days.map((day) => {
    const cells = [
      day.date,
      day.weather,
      snow(day.snowfallCm),
      temperature(day.highC),
      temperature(day.lowC),
      `${fmt(day.precipitationMm, 1)} mm`,
      `${fmt(day.windGustsKmh / 1.609344)} mph (${fmt(day.windGustsKmh)} km/h)`,
    ];
    return `<tr>${cells.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`;
  });
  return `<p>Mid-mountain (${resort.elevation.mid} m). Forecast fetched ${escapeHtml(forecast.fetchedAt)}. Dates are local to the resort.</p>
<p>Total snowfall: ${snow(totalSnowfallCm(forecast))}</p>
<table>
<thead><tr><th>Date</th><th>Weather</th><th>Snowfall</th><th>High</th><th>Low</th><th>Precipitation</th><th>Wind gusts</th></tr></thead>
<tbody>
${rows.join('\n')}
</tbody>
</table>`;
}

export function renderResortBody(resort: Resort, forecast?: StaticForecast): string {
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

  const rawForecasts = BANDS
    .map((band) => `<li>${link(forecastUrl(resort, band), `${band} (${elevation[band]} m)`)}</li>`)
    .join('\n');

  return `<main class="static-page">
<h1>${escapeHtml(resort.name)} snow forecast</h1>
<ul>
${facts.join('\n')}
</ul>
<h2>7-day forecast</h2>
${forecast ? renderForecast(resort, forecast) : '<p>Forecast numbers are not available on this page right now.</p>'}
<h2>Raw forecasts by elevation (JSON)</h2>
<ul>
${rawForecasts}
</ul>
<p>Weather data by ${link('https://open-meteo.com/', 'Open-Meteo')} (CC BY 4.0). Pow.fyi averages several models and recalculates snowfall, so its totals differ from the raw forecasts. Open-Meteo blocks some AI fetch tools.</p>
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
export function renderResortPage(shell: string, resort: Resort, forecast?: StaticForecast): string {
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
  return insertBody(head, renderResortBody(resort, forecast));
}

/* ── Data files ─────────────────────────────────── */

export function renderResortsJson(resorts: Resort[], forecasts: StaticForecasts = {}): string {
  return JSON.stringify({
    units: { elevation: 'm', verticalDrop: 'm', snowfall7DaysCm: 'cm, mid-mountain' },
    resorts: resorts.map((resort) => {
      const forecast = forecasts[resort.slug];
      return {
        ...resort,
        url: resortUrl(resort),
        ...(forecast && {
          snowfall7DaysCm: +totalSnowfallCm(forecast).toFixed(1),
          forecastFetchedAt: forecast.fetchedAt,
        }),
      };
    }),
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
