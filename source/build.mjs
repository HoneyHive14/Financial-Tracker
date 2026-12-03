import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const [html, css, svg, shared, schedules, sync, calendar, app, sound, sw, manifest, worker] = await Promise.all(
  ['public/index.html', 'public/styles.css', 'public/tracker.svg', 'shared/records.js', 'public/schedules.js',
    'public/sync.js', 'public/calendar.js',
    'public/app.js', 'public/sound.js', 'public/sw.js', 'public/manifest.webmanifest', 'worker/index.js'].map(read),
);
const javascript = [shared, schedules, sync, calendar, app, sound].join('\n');
const revision = createHash('sha256').update(css).update(javascript).digest('hex').slice(0, 16);
const cssPath = '/styles-' + revision + '.css';
const scriptPath = '/app-' + revision + '.js';
const hostedHtml = html.replace('/styles.css', cssPath).replace('/app.js', scriptPath);
const assets = {
  '/': ['text/html; charset=utf-8', hostedHtml],
  '/styles.css': ['text/css; charset=utf-8', css],
  '/app.js': ['text/javascript; charset=utf-8', javascript],
  '/tracker.svg': ['image/svg+xml', svg],
  '/manifest.webmanifest': ['application/manifest+json', manifest],
};
assets[cssPath] = assets['/styles.css'];
assets[scriptPath] = assets['/app.js'];
for (const size of [192, 512]) {
  const file = '/icon-' + size + '.png';
  const png = await readFile(new URL('public' + file, import.meta.url));
  assets[file] = ['image/png', png.toString('base64'), true];
}
const hash = createHash('sha256').update(JSON.stringify(assets)).update(sw).digest('hex').slice(0, 16);
assets['/sw.js'] = ['text/javascript; charset=utf-8', sw.replace('BUILD_FINGERPRINT', hash)
  .replace('STYLESHEET_PATH', cssPath).replace('JAVASCRIPT_PATH', scriptPath)];
await mkdir(new URL('dist/server/', import.meta.url), { recursive: true });
await writeFile(new URL('dist/server/index.js', import.meta.url),
  'const assets = ' + JSON.stringify(assets) + ';\n' + shared + '\n' + worker);

const embeddedIcon = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
const standalone = html.replace('<html lang="en-PH">', '<html lang="en-PH" data-standalone>')
  .replace(/^.*rel="(?:manifest|apple-touch-icon)".*$/gm, '')
  .replace(/\/tracker\.svg/g, embeddedIcon)
  .replace('<link rel="stylesheet" href="/styles.css">', () => '<style>' + css + '</style>')
  .replace('  <script type="module" src="/app.js"></script>\n', '')
  .replace('</body>', () => '<script>\n' + javascript.replace(/<\/script/gi, '<\\/script') + '\n</script>\n</body>');
await writeFile(new URL('dist/Finance-Tracker-Offline.html', import.meta.url), standalone);
