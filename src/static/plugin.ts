import { existsSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { RESORTS } from '../data/resorts';
import {
  FORECASTS_FILE,
  insertBody,
  renderHomeBody,
  renderResortPage,
  renderResortsJson,
  renderSitemap,
  type StaticForecasts,
} from './pages';

/**
 * At build time, fills index.html with a readable resort list and emits one
 * HTML page per resort, plus resorts.json and sitemap.xml.
 *
 * Keep forecast numbers out of index.html. It is precached, so a change there
 * makes a new service worker, which reloads the app for everyone.
 */
export function staticPages(): Plugin {
  return {
    name: 'pow-static-pages',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset') {
          this.error('index.html is missing from the build output');
        }
        const shell = String(index.source);

        const forecasts: StaticForecasts = existsSync(FORECASTS_FILE)
          ? JSON.parse(readFileSync(FORECASTS_FILE, 'utf-8'))
          : {};

        for (const resort of RESORTS) {
          this.emitFile({
            type: 'asset',
            fileName: `resort/${resort.slug}/index.html`,
            source: renderResortPage(shell, resort, forecasts[resort.slug]),
          });
        }
        index.source = insertBody(shell, renderHomeBody(RESORTS));

        this.emitFile({ type: 'asset', fileName: 'resorts.json', source: renderResortsJson(RESORTS, forecasts) });
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemap(RESORTS) });
      },
    },
  };
}
