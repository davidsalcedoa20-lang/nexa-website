import { accessSync, cpSync } from 'node:fs';
import { join } from 'node:path';

// Next exports the homepage. Keep the Hub and the existing static pages at
// their original URLs. Vercel handles api/config.js and the MCP rewrites.
const output = 'nexa-next/out';
accessSync(join(output, 'index.html'));
for (const path of [
  'admin', 'assets', 'css', 'dashboard', 'demos', 'editor', 'js', 'pages', 'portal',
  'aceptar-invitacion.html', 'conectar-ia.html', 'manifest.json', 'robots.txt',
  'service-worker.js', 'sitemap.xml',
]) {
  cpSync(path, join(output, path), { recursive: true });
}
