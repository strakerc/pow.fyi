import { getAttributedSnowfallTotal } from '@/components/snowTimelinePeriods';
import { fetchMultiModelForecast } from '@/data/openmeteo';
import type { Resort } from '@/types';
import { modelsForCountry } from '@/utils/modelAverage';
import { weatherDescription } from '@/utils/weather';
import type { StaticForecast } from './pages';

/** Mid-mountain forecast with the same daily snowfall totals the app shows by default. */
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
  return {
    fetchedAt: new Date().toISOString(),
    days: daily.map((day) => ({
      date: day.date,
      weather: weatherDescription(day.weatherCode).label,
      snowfallCm: getAttributedSnowfallTotal(day.date, day.snowfallSum, hourly, 'calendar'),
      precipitationMm: day.precipitationSum,
      highC: day.temperatureMax,
      lowC: day.temperatureMin,
      windGustsKmh: day.windGustsMax,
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
    const interval = new Promise((resolve) => setTimeout(resolve, intervalMs));
    try {
      forecasts[resort.slug] = await fetchStaticForecast(resort, fetchBand);
    } catch (error) {
      console.warn(`No forecast for ${resort.slug}:`, error);
    }
    await interval;
  }
  return forecasts;
}
