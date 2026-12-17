# Prompt: rebuild maliksaroma.com around the 3D boutique

> **Superseded by `docs/PITCH_PLAN.md`.** Banks narrowed the scope: visual experience only, no checkout, payments or policy pages. Keep this file for reference if the client later commissions the full shop.

Paste everything below the line into a Claude Code session that has the
`TheApeAcademy/maliks-aroma` repository attached, and the hosts
`maliksaroma.com` and `www.maliksaroma.com` allowed on its network.

---

You are rebuilding the full website for Malik's Aroma, a London luxury oud oil
brand, for the studio Zebraish. The client's current live site is
https://maliksaroma.com. This repository already contains a finished 3D walk
through of a boutique (Blender build in `blender/`, Next.js app in `web/`,
live at https://malikaroma.vercel.app). The new website must wrap that 3D
world: the boutique is the centrepiece, not a separate demo.

## Working rules

- Work stage by stage. At the end of each stage, stop, show screenshots and a
  live preview link, and wait for Banks to approve before starting the next.
  Do not build ahead of approval.
- Never touch the client's live domain, DNS, Netlify site, Stripe account or
  payment keys. Everything ships to the Vercel project `malikaroma` only.
  Production on maliksaroma.com is a later, separate decision by Banks.
- Never invent prices, ingredients, reviews, stock levels, addresses or
  policies. Copy real ones from the current site, or mark the gap and ask.
- No em dashes anywhere in code comments, commits or site copy.
- QA goes to a fresh reviewer (the `zebraish-inspector` agent), never the
  session that built the page. Run real Playwright tests on desktop and phone
  before every preview.
- Push to `main`; Vercel deploys production from `main` automatically.

## Stage A: audit the current site (no code)

The current site is a Create React App single page app. Its HTML is an empty
shell, so read it with a real browser (Playwright, Chromium is preinstalled),
not with a plain HTTP fetch.

1. Visit every page and state of the site: Home, Shop / Collection (including
   "Shop by mood" filters), each product page, Cart, Checkout and the
   "Checkout cancelled" state, Contact, FAQ, Delivery & Returns, Privacy,
   Terms & Payment. Screenshot each at 1440 wide and on an iPhone 13.
2. Extract the full real catalogue into `web/src/data/catalogue.json`: name,
   description, notes, mood or category, size, price, image URL, slug. The
   bundle currently lists 44 fragrances (Adventure through White Oud), each
   12 ml at 30 GBP, free UK delivery. Verify every field from the live pages.
3. Download all product photography and brand assets into `reference/site/`.
   The logo is already saved at `reference/maliks-logo.webp` (gold crown,
   black ground).
4. Record how checkout works today. Known so far: the site calls Netlify
   functions `/.netlify/functions/create-checkout-session` and
   `/.netlify/functions/order-details` (a Stripe Checkout flow), and posts a
   hidden Netlify form `order-notification` with order and customer fields.
   Do not call these endpoints or submit any form. Describe the flow only.
5. Write `docs/SITE_AUDIT.md`: page map, catalogue summary, brand palette and
   fonts (currently Cormorant Garamond and Inter, background #0b0909, gold
   #e8c787), what works, what is weak (speed, mobile, SEO, accessibility,
   conversion), and a list of open questions for Banks.

Stop. Present the audit and wait for approval.

## Stage B: site plan and design direction (no code)

Propose in `docs/SITE_PLAN.md`:

- Sitemap and the user journey from landing to paid order.
- How the 3D boutique integrates. Default proposal: the home page opens on the
  store entrance (the existing `StoreExperience`), scrolling or tapping a
  bottle leads into real product pages, and every product shown in 3D links to
  its shop page. The 3D store currently uses an invented demo catalogue
  (`blender/config/catalogue*.json`); propose how to map the 44 real products
  onto the shelves and the prestige stand.
- A fast, non-3D fallback for low-end phones and for search engines, so the
  shop still sells when WebGL is slow or absent.
- Checkout plan. Options to present, not decide: (a) keep the client's
  existing Stripe Checkout by porting the two functions to Next.js route
  handlers, with keys supplied by the client as Vercel environment variables;
  (b) Shopify or another hosted cart. State that no checkout goes live
  without the client's own keys and a test-mode run.
- Visual direction: three page mockups (home, product, collection) as static
  images or a Claude Design artifact, matching the boutique's warm travertine,
  burgundy and pine palette blended with the brand's black and gold.

Stop. Present the plan and wait for approval.

## Stage C: build

In `web/` (Next.js 16, React 19, three, React Three Fiber, drei; keep the
existing 3D code and its tests passing):

1. Routes: `/` (3D boutique hero plus editorial sections), `/shop`,
   `/shop/[slug]`, `/cart`, `/about`, `/faq`, `/delivery-returns`,
   `/privacy`, `/terms`, `/contact`. Real copy from the audit.
2. Products from `catalogue.json`, statically generated, with proper metadata,
   Open Graph images and Product structured data.
3. Cart in local state with persistence. Checkout behind a feature flag that
   stays off until Stage D.
4. The 3D store loads lazily and only on the home page and a dedicated
   `/boutique` route; every other page is light and fast.
5. Remove `noindex` only when Banks says the site is going public.

Stop after each route group (home, shop, info pages) for review.

## Stage D: checkout (only with the client's keys)

Port the checkout to Next.js route handlers, run it end to end in Stripe test
mode, and show Banks a recorded test order. Live keys go in only when Banks
confirms with the client.

## Stage E: QA and handover

Playwright suite on desktop and phone for every route, Lighthouse scores for
home and a product page, the `zebraish-inspector` review, then a short client
walkthrough video and a handover note.
