import { describe, expect, it } from 'bun:test';
import { readFile } from 'node:fs/promises';
import { RESORTS, getResortBySlug } from '@/data/resorts';
import type { Resort } from '@/types';
import {
  forecastUrl,
  insertBody,
  renderHomeBody,
  renderResortBody,
  renderResortPage,
  renderResortsJson,
  renderSitemap,
  type StaticForecast,
} from '../pages';

const vail = getResortBySlug('vail-co')!;
const shell = await readFile(new URL('../../../index.html', import.meta.url), 'utf-8');

const day = { weather: 'Snow', precipitationMm: 8, highC: -0.2, lowC: -10, windGustsKmh: 40 };
const forecast: StaticForecast = {
  fetchedAt: '2026-12-24T06:17:00.000Z',
  days: [
    { ...day, date: '2026-12-24', snowfallCm: 10.16 },
    { ...day, date: '2026-12-25', snowfallCm: 2.54 },
  ],
};

describe('static pages', () => {
  it('lists and links every resort on the home page', () => {
    const body = renderHomeBody(RESORTS);
    for (const resort of RESORTS) {
      expect(body).toContain(`href="https://pow.fyi/resort/${resort.slug}"`);
    }
  });

  it('shows the forecast in both unit systems', () => {
    const body = renderResortBody(vail, forecast);
    expect(body).toContain('Total snowfall: 5.0 in (12.7 cm)');
    expect(body).toContain('<td>2026-12-24</td><td>Snow</td><td>4.0 in (10.2 cm)</td><td>32°F (0°C)</td>');
    expect(body).toContain(forecast.fetchedAt);
  });

  it('says so when there is no forecast', () => {
    expect(renderResortBody(vail)).toContain('not available');
    expect(renderResortBody(vail)).not.toContain('<table>');
  });

  it('links the raw forecast for each elevation', () => {
    const doc = new DOMParser().parseFromString(renderResortBody(vail), 'text/html');
    const hrefs = [...doc.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    for (const band of ['base', 'mid', 'top'] as const) {
      expect(hrefs).toContain(forecastUrl(vail, band));
      expect(new URL(forecastUrl(vail, band)).searchParams.get('elevation'))
        .toBe(String(vail.elevation[band]));
    }
  });

  it('renders a resort page from the real app shell', () => {
    const page = renderResortPage(shell, vail);
    expect(page).toContain('<title>Vail Snow Forecast — Pow.fyi</title>');
    expect(page).toContain('content="Snow forecast for Vail, Colorado');
    expect(page).toContain('<h1>Vail snow forecast</h1>');
    expect(page).toContain('src="/src/main.tsx"');
  });

  it('escapes resort text and keeps replacement patterns literal', () => {
    const odd: Resort = { ...vail, name: 'A & B <i> $& "x"' };
    const page = renderResortPage(shell, odd);
    expect(page).toContain('<h1>A &amp; B &lt;i&gt; $&amp; &quot;x&quot; snow forecast</h1>');
  });

  it('fails loudly if the app shell has no empty root', () => {
    expect(() => insertBody('<body></body>', 'x')).toThrow('index.html');
  });

  it('includes every resort in resorts.json and the sitemap', () => {
    const json = JSON.parse(renderResortsJson(RESORTS, { 'vail-co': forecast })) as { resorts: Resort[] };
    expect(json.resorts).toHaveLength(RESORTS.length);
    expect(json.resorts[0]).toMatchObject({ slug: 'vail-co', url: 'https://pow.fyi/resort/vail-co', snowfall7DaysCm: 12.7 });
    expect(json.resorts[1]).not.toHaveProperty('snowfall7DaysCm');
    expect(renderSitemap(RESORTS).match(/<loc>/g)).toHaveLength(RESORTS.length + 1);
  });
});
