# SEO: editorial freshness and sitemap

`editorialLastmod.json` tracks the curated pages updated during the SEO recovery
campaign. Initial dates are taken from the per-route content commits in Vietnam
time (including the airport hub's dedicated content commit).

When a route's main content, photos, useful links or structured data change:
1. Update that route's date in `editorialLastmod.json` to the actual revision date
   (YYYY-MM-DD). Add new curated routes to the manifest only after review.
2. Run `pnpm generate:sitemap` from `apps/web` with the existing API database
   configuration. The script reads SeoRoute rows; it does not change the DB.
3. Verify that `public/sitemap-editorial.xml` has the expected canonical URLs and
   that its dates match `public/sitemap-1.xml` (or the respective chunk).
4. Deploy the API editorial content and web build together. Verify both sitemap
   URLs are accessible and serve XML before submitting the editorial sitemap to GSC.

The separate editorial sitemap repeats a curated subset of the main sitemap
for monitoring. It does not change which database routes are indexable.
Only existing non-V2 routes and explicitly listed canonical static pages can
be included; missing paths are warned about and excluded. The existing main
sitemap stays in place. Do not update all timestamps on every deployment.

No new dependencies or database migration are required.
