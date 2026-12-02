# Put norvexcollectables.com live (Cloudflare, about 15 minutes)

The site is ready to deploy as its own Cloudflare Worker, built straight from this folder.
It is completely separate from Norvex Gaming: norvexgaming.com keeps publishing through
GitHub Pages exactly as before, and nothing here touches it.

| Setting | Value |
|---------|-------|
| Repository | `fr22nf557s-cell/ui-ux-pro-max-skill` |
| Production branch | `claude/magical-clarke-xcr355` |
| Path (root directory) | `norvex-collectables/site` |
| Build command | `bash build.sh` |
| Deploy command | `npx wrangler deploy` |
| Worker name | `norvexcollectables` (must match `wrangler.jsonc`) |

## 1. Create the Worker

1. Sign in at dash.cloudflare.com (the same account that runs the Norvex Gaming checkout).
2. **Workers & Pages → Create → Import a repository → GitHub**, pick `ui-ux-pro-max-skill`.
3. Fill in the table above (open *Advanced settings* for the path) and press **Deploy**.
4. When it finishes you get `https://norvexcollectables.<your-subdomain>.workers.dev`. Open it: that is the live site.

Every push to the production branch redeploys automatically.

## 2. Connect the domain

**If norvexcollectables.com is not on Cloudflare yet:**
1. **Websites → Add a site →** `norvexcollectables.com` → Free plan.
2. Cloudflare shows two nameservers. At the registrar where you bought the domain, replace the
   domain's nameservers with those two. This usually takes 5–30 minutes to switch over.

**Then:** Worker `norvexcollectables` → **Settings → Domains & Routes → Add → Custom domain** →
`norvexcollectables.com`, and again for `www.norvexcollectables.com`. Cloudflare creates the DNS
records and the HTTPS certificate itself.

## 3. Email (so info@norvexcollectables.com works)

**Websites → norvexcollectables.com → Email → Email Routing → Enable**, then add a rule
forwarding `info@norvexcollectables.com` to the inbox you already read. Free.

## 4. Taking orders (when you're ready)

Orders are **paused** at launch: everything is browsable, nothing can be bought.

1. Worker → **Settings → Variables and Secrets → Add → Secret** `STRIPE_SECRET_KEY`
   (start with a `sk_test_…` key; never paste keys into chat or commits).
2. In `assets/js/catalog.js` set `"orders": { "paused": false, … }` and push (or use the product
   manager at `/manage.html`).
3. Place a test order, then swap in a restricted live key.

Checkout is already pointed at this Worker's own `/session`, so it uses this site's catalogue and
prices — not Norvex Gaming's.
