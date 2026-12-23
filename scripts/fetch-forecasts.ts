/**
 * Fetches a forecast for every resort and saves it for the next build, which
 * writes the numbers into the static pages. Run it from the repository root.
 */
import { writeFile } from 'node:fs/promises';
import { RESORTS } from '../src/data/resorts';
import { fetchStaticForecasts } from '../src/static/forecasts';
import { FORECASTS_FILE } from '../src/static/pages';

const forecasts = await fetchStaticForecasts(RESORTS);
const count = Object.keys(forecasts).length;
console.log(`Fetched ${count} of ${RESORTS.length} forecasts`);

// Fail rather than let a scheduled deploy replace good pages with empty ones
if (count < RESORTS.length * 0.9) process.exit(1);
await writeFile(FORECASTS_FILE, JSON.stringify(forecasts));
