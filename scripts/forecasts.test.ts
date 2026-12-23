import { describe, expect, it, mock, spyOn } from 'bun:test';
import { getResortBySlug } from '../src/data/resorts';
import type { BandForecast, DailyMetrics, HourlyMetrics } from '../src/types';
import { buildCatalog } from './build-catalog';
import { fetchStaticForecast, fetchStaticForecasts } from './forecasts';

const vail = getResortBySlug('vail-co')!;
const alta = getResortBySlug('alta-ut')!;

const band = {
  band: 'mid',
  elevation: vail.elevation.mid,
  daily: [{
    date: '2026-12-24',
    weatherCode: 73,
    snowfallSum: 99,
    rainSum: 1.23,
    temperatureMax: -1,
    temperatureMin: -9,
    windSpeedMax: 40,
  } as DailyMetrics],
  hourly: [
    { time: '2026-12-24T03:00', snowfall: 2 },
    { time: '2026-12-24T20:00', snowfall: 3 },
    { time: '2026-12-25T03:00', snowfall: 7 },
  ] as HourlyMetrics[],
} satisfies BandForecast;

describe('static forecasts', () => {
  it('uses the mid-mountain models and the calendar-day snowfall the app shows', async () => {
    const fetchBand = mock(async () => band);
    const forecast = await fetchStaticForecast(vail, fetchBand);

    expect(fetchBand).toHaveBeenCalledWith(
      vail.lat, vail.lon, vail.elevation.mid, 'mid',
      ['gfs_seamless', 'ecmwf_ifs025', 'ncep_hrrr_conus'],
    );
    expect(forecast.days).toEqual([{
      date: '2026-12-24',
      weather: 'Snow',
      snowfallCm: 5,
      rainMm: 1.2,
      temperatureMinC: -9,
      temperatureMaxC: -1,
      windSpeedMaxKmh: 40,
    }]);
  });

  it('leaves out a resort that fails and keeps the rest', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {});
    const forecasts = await fetchStaticForecasts([vail, alta], 0, async (lat) => {
      if (lat === vail.lat) throw new Error('down');
      return band;
    });
    expect(Object.keys(forecasts)).toEqual(['alta-ut']);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('puts the numbers in the resort HTML and JSON, only where there is a forecast', async () => {
    const template = await Bun.file(new URL('../index.html', import.meta.url)).text();
    const forecast = await fetchStaticForecast(vail, async () => band);
    const files = buildCatalog(template, [vail, alta], { [vail.slug]: forecast });

    const html = files.get('resort/vail-co.html');
    expect(html).toContain('Total snowfall: 2.0 in (5.0 cm)');
    expect(html).toContain('<td>2026-12-24</td><td>Snow</td><td>2.0 in (5.0cm)</td>');
    expect(html).toContain(forecast.fetchedAt);
    expect(JSON.parse(files.get('resort/vail-co.json')!).forecast).toEqual(forecast);

    expect(files.get('resort/alta-ut.html')).not.toContain('<table>');
    expect(JSON.parse(files.get('resort/alta-ut.json')!)).not.toHaveProperty('forecast');
    // The service worker precaches the home page, so it must not change on every refresh
    expect(files.get('index.html')).toBe(buildCatalog(template, [vail, alta]).get('index.html'));
  });
});
