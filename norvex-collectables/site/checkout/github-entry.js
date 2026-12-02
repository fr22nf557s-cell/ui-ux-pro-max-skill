/* Worker entry for the "served from GitHub" deployment (see wrangler.github.jsonc).

   Same behaviour as entry.js, but instead of static assets uploaded with the Worker, the site's
   files are read from this folder in the GitHub repository (public) and cached at Cloudflare's
   edge. A push to the branch — including a publish from manage.html — goes live within a few
   minutes, with no build or upload step.

   Only public site files are served (pages, assets/, the manifest); scripts/, checkout/, the
   README and everything else in the folder return 404. */
import checkout from './worker.js';

const DEFAULT_ORIGIN =
  'https://raw.githubusercontent.com/fr22nf557s-cell/ui-ux-pro-max-skill/refs/heads/claude/magical-clarke-xcr355/norvex-collectables/site';

const PAGES = ['index', 'shop', 'product', 'order', 'help', 'about', 'legal', '404', 'manage'];
const TYPES = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'application/javascript; charset=utf-8',
  json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif',
  woff2: 'font/woff2', ico: 'image/x-icon', xml: 'application/xml; charset=utf-8', txt: 'text/plain; charset=utf-8'
};
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(self)'
};

/* Map a request path to a file in the folder, or null if it is not a public file. */
function resolve(pathname) {
  let p = decodeURIComponent(pathname).replace(/\/+$/, '') || '/index';
  if (p.includes('..')) return null;
  p = p.replace(/^\//, '');
  const bare = p.replace(/\.html$/, '');
  if (PAGES.includes(bare)) return `${bare}.html`;
  if (p === 'site.webmanifest' || p === 'sitemap.xml') return p;
  if (/^assets\/(css|js|fonts|img)\/[\w./-]+\.\w+$/.test(p)) return p;
  return null;
}

function cacheControl(file) {
  if (file.startsWith('assets/img/products/') || file.startsWith('assets/fonts/')) return 'public, max-age=31536000, immutable';
  if (file.startsWith('assets/')) return 'public, max-age=300';
  // no-transform: Cloudflare must not rewrite pages (e.g. inject its analytics beacon) — the
  // privacy policy promises no analytics or tracking.
  return 'public, max-age=300, no-transform';
}

async function fromOrigin(file, env, ctx) {
  const origin = (env.ORIGIN_BASE || DEFAULT_ORIGIN).replace(/\/$/, '');
  const src = `${origin}/${file}`;
  const cache = caches.default;
  const key = new Request(`https://origin-cache.invalid/${file}?o=${encodeURIComponent(origin)}`);
  let res = await cache.match(key);
  if (!res) {
    const up = await fetch(src, { cf: { cacheTtl: 300, cacheEverything: true } });
    if (!up.ok) return null;
    const ext = file.split('.').pop().toLowerCase();
    const headers = new Headers({ 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': cacheControl(file), ...SECURITY });
    res = new Response(up.body, { status: 200, headers });
    const stored = new Headers(headers); stored.set('Cache-Control', 'public, max-age=300');
    ctx && ctx.waitUntil(cache.put(key, new Response(res.clone().body, { headers: stored })));
  }
  const out = new Headers(res.headers); out.set('Cache-Control', cacheControl(file));
  return new Response(res.body, { status: 200, headers: out });
}

/* The same interface as the static-assets binding, so worker.js reads the catalogue unchanged. */
function assetsBinding(env, ctx) {
  return {
    async fetch(request) {
      const file = resolve(new URL(request.url).pathname);
      return (file && (await fromOrigin(file, env, ctx))) || new Response('Not found', { status: 404 });
    }
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const runtimeEnv = { ...env, ASSETS: assetsBinding(env, ctx) };

    if (/^\/session\/?$/.test(url.pathname)) return checkout.fetch(request, runtimeEnv);

    // www → bare domain
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === '/robots.txt') {
      const site = env.SITE_URL || url.origin;
      return new Response(`User-agent: *\nDisallow: /order.html\nDisallow: /manage.html\nAllow: /\nSitemap: ${site}/sitemap.xml\n`,
        { headers: { 'Content-Type': TYPES.txt, ...SECURITY } });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });

    const file = resolve(url.pathname);
    const res = file && (await fromOrigin(file, env, ctx));
    if (res) return res;

    const nf = await fromOrigin('404.html', env, ctx);
    return new Response(nf ? nf.body : 'Not found', { status: 404, headers: nf ? nf.headers : { 'Content-Type': TYPES.txt } });
  }
};
