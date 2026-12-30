// Build the Expo Hosting routes manifest separately from the native application.
// Only explicit public assets can be uploaded to the static file service.
const { buildSync } = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(path.dirname(process.argv[1]), '..');
const output = path.join(root, 'dist', 'hosting');
const client = path.join(output, 'client');
const server = path.join(output, 'server');
const apiFile = '_expo/functions/schedule+api.js';
const routes = {
  apiRoutes: [{ page: '/schedule', file: apiFile, namedRegex: '^/schedule$', routeKeys: {} }],
  htmlRoutes: [],
  notFoundRoutes: [],
  redirects: [],
  rewrites: [],
  headers: {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
  },
};

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(client, { recursive: true });
buildSync({
  entryPoints: [path.join(root, 'server', 'schedule+api.ts')],
  outfile: path.join(server, apiFile),
  bundle: true,
  format: 'cjs',
  platform: 'neutral',
  target: 'es2022',
});

for (const name of ['index.html', 'support.html', 'privacy.html', 'slate.css']) {
  const file = path.join(root, 'hosting', 'public', name);
  if (!fs.existsSync(file)) continue;
  if (!fs.lstatSync(file).isFile()) throw new Error('Public assets must be regular files.');
  fs.copyFileSync(file, path.join(client, name));
  if (name.endsWith('.html')) {
    // Expo's server renderer reads static page content from the server directory.
    fs.copyFileSync(file, path.join(server, name));
    const slug = name.slice(0, -5);
    routes.htmlRoutes.push({
      file: name,
      page: '/' + slug,
      namedRegex: slug === 'index' ? '^/$' : '^/' + slug + '/?$',
      routeKeys: {},
    });
  }
}
fs.writeFileSync(path.join(server, '_expo', 'routes.json'), JSON.stringify(routes, null, 2));
console.log('Expo Hosting export ready in dist/hosting');
