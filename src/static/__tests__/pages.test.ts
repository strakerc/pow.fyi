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
} from '../pages';

const vail = getResortBySlug('vail-co')!;
const shell = await readFile(new URL('../../../index.html', import.meta.url), 'utf-8');

describe('static pages', () => {
  it('lists and links every resort on the home page', () => {
    const body = renderHomeBody(RESORTS);
    for (const resort of RESORTS) {
      expect(body).toContain(`href="https://pow.fyi/resort/${resort.slug}"`);
    }
  });

  it('builds a forecast URL for the requested elevation', () => {
    const url = new URL(forecastUrl(vail, 'top', 'daily'));
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect(url.searchParams.get('elevation')).toBe(String(vail.elevation.top));
    expect(url.searchParams.get('daily')).toContain('snowfall_sum');
    expect(url.searchParams.has('hourly')).toBe(false);
    expect(new URL(forecastUrl(vail, 'top', 'hourly')).searchParams.has('daily')).toBe(false);
  });

  it('links daily and hourly forecasts for all three elevations', () => {
    const doc = new DOMParser().parseFromString(renderResortBody(vail), 'text/html');
    const hrefs = [...doc.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    for (const band of ['base', 'mid', 'top'] as const) {
      expect(hrefs).toContain(forecastUrl(vail, band, 'daily'));
      expect(hrefs).toContain(forecastUrl(vail, band, 'hourly'));
    }
  });

  it('links the National Weather Service for US resorts only', () => {
    const canadian = RESORTS.find((r) => r.country === 'CA')!;
    expect(renderResortBody(vail)).toContain('api.weather.gov');
    expect(renderResortBody(canadian)).not.toContain('api.weather.gov');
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
    const json = JSON.parse(renderResortsJson(RESORTS)) as { resorts: Array<Resort & { url: string }> };
    expect(json.resorts).toHaveLength(RESORTS.length);
    expect(json.resorts[0]).toMatchObject({ slug: 'vail-co', url: 'https://pow.fyi/resort/vail-co' });
    expect(renderSitemap(RESORTS).match(/<loc>/g)).toHaveLength(RESORTS.length + 1);
  });
});
