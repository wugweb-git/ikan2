/* Writes public/sitemap.xml from the app's own route data, at build time.
 *
 * Why a build step rather than a server route: the list only changes when the code changes, so
 * generating it once per deploy costs nothing at runtime and cannot fail in production. It runs
 * from the "build" script, so it can never drift from what is deployed.
 *
 * Only pages a signed-OUT visitor can actually load are listed, which today means the routes in
 * the PUBLIC allowlist in src/components/auth-ui.tsx. Everything else - home, resources,
 * assessments, programmes, journal - redirects to the sign-in screen, so listing those URLs
 * would hand Googlebot 22 identical sign-in pages and earn soft-404s rather than traffic.
 *
 * Pages whose canonical is the website copy (About, FAQ, Contact, the legal pages, and the
 * articles: see withPublicCanonical in src/components/equip/program-header.tsx) are not listed
 * either: a sitemap lists only canonical URLs, and ikanhealth.in's own sitemap carries them.
 */

import { writeFileSync } from "node:fs";

const ORIGIN = "https://app.ikanhealth.in";

type Entry = { path: string; changefreq: string; priority: string; lastmod?: string };

const staticPages: Entry[] = [
  { path: "/support", changefreq: "monthly", priority: "0.6" },
  { path: "/login", changefreq: "yearly", priority: "0.5" },
  { path: "/signup", changefreq: "yearly", priority: "0.5" },
  { path: "/delete-account", changefreq: "yearly", priority: "0.3" },
];

const entries = staticPages;

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (e) =>
      `  <url>\n    <loc>${ORIGIN}${e.path}</loc>\n${
        e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>\n` : ""
      }    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`,
  )
  .join("\n")}
</urlset>
`;

writeFileSync(new URL("../public/sitemap.xml", import.meta.url), xml);
console.log(`sitemap.xml: ${entries.length} urls`);
