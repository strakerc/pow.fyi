import type { Plugin } from 'vite';
import { RESORTS } from '../data/resorts';
import {
  insertBody,
  renderHomeBody,
  renderResortPage,
  renderResortsJson,
  renderSitemap,
} from './pages';

/**
 * At build time, fills index.html with a readable resort list and emits one
 * HTML page per resort, plus resorts.json and sitemap.xml.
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

        for (const resort of RESORTS) {
          this.emitFile({
            type: 'asset',
            fileName: `resort/${resort.slug}/index.html`,
            source: renderResortPage(shell, resort),
          });
        }
        index.source = insertBody(shell, renderHomeBody(RESORTS));

        this.emitFile({ type: 'asset', fileName: 'resorts.json', source: renderResortsJson(RESORTS) });
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemap(RESORTS) });
      },
    },
  };
}
