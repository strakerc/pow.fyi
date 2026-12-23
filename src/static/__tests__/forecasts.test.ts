import { describe, expect, it, mock, spyOn } from 'bun:test';
import { getResortBySlug } from '@/data/resorts';
import type { BandForecast, DailyMetrics, HourlyMetrics } from '@/types';
import { fetchStaticForecast, fetchStaticForecasts } from '../forecasts';

const vail = getResortBySlug('vail-co')!;
const alta = getResortBySlug('alta-ut')!;

const band = {
  band: 'mid',
  elevation: vail.elevation.mid,
  daily: [{
    date: '2026-12-24',
    weatherCode: 73,
    snowfallSum: 99,
    precipitationSum: 8,
    temperatureMax: -1,
    temperatureMin: -9,
    windGustsMax: 40,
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
      precipitationMm: 8,
      highC: -1,
      lowC: -9,
      windGustsKmh: 40,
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
});
