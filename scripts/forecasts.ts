/**
 * Fetches a mid-mountain forecast for every resort and saves it for
 * build-catalog.ts, which writes the numbers into the static resort pages.
 */
import { getAttributedSnowfallTotal } from '../src/components/snowTimelinePeriods';
import { fetchMultiModelForecast } from '../src/data/openmeteo';
import { RESORTS } from '../src/data/resorts';
import type { Resort } from '../src/types';
import { modelsForCountry } from '../src/utils/modelAverage';
import { weatherDescription } from '../src/utils/weather';

export const FORECASTS_FILE = '.static-forecasts.json';

export interface StaticForecast {
  fetchedAt: string;
  band: 'mid';
  /** Dates are local to the resort */
  days: Array<{
    date: string;
    weather: string;
    snowfallCm: number;
    rainMm: number;
    temperatureMinC: number;
    temperatureMaxC: number;
    windSpeedMaxKmh: number;
  }>;
}

/** Uses the same daily snowfall totals the app shows by default. */
export async function fetchStaticForecast(
  resort: Resort,
  fetchBand = fetchMultiModelForecast,
): Promise<StaticForecast> {
  const { daily, hourly } = await fetchBand(
    resort.lat,
    resort.lon,
    resort.elevation.mid,
    'mid',
    modelsForCountry(resort.country),
  );
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    fetchedAt: new Date().toISOString(),
    band: 'mid',
    days: daily.map((day) => ({
      date: day.date,
      weather: weatherDescription(day.weatherCode).label,
      snowfallCm: round(getAttributedSnowfallTotal(day.date, day.snowfallSum, hourly, 'calendar')),
      rainMm: round(day.rainSum),
      temperatureMinC: round(day.temperatureMin),
      temperatureMaxC: round(day.temperatureMax),
      windSpeedMaxKmh: round(day.windSpeedMax),
    })),
  };
}

/**
 * Fetch one resort at a time, starting at most one per `intervalMs`, to stay
 * under Open-Meteo's per-minute limit. Resorts that fail are left out.
 */
export async function fetchStaticForecasts(
  resorts: Resort[],
  intervalMs = 1000,
  fetchBand = fetchMultiModelForecast,
): Promise<Record<string, StaticForecast>> {
  const forecasts: Record<string, StaticForecast> = {};
  for (const resort of resorts) {
    const interval = Bun.sleep(intervalMs);
    try {
      forecasts[resort.slug] = await fetchStaticForecast(resort, fetchBand);
    } catch (error) {
      console.warn(`No forecast for ${resort.slug}:`, error);
    }
    await interval;
  }
  return forecasts;
}

if (import.meta.main) {
  const forecasts = await fetchStaticForecasts(RESORTS);
  const count = Object.keys(forecasts).length;
  console.log(`Fetched ${count} of ${RESORTS.length} forecasts`);

  // Fail rather than let a scheduled deploy replace good pages with empty ones
  if (count < RESORTS.length * 0.9) process.exit(1);
  await Bun.write(FORECASTS_FILE, JSON.stringify(forecasts));
}
