/* Refresh the bundled copy of the content written in WordPress (ikanhealth.in):
 *   src/lib/content/pages.json     About, FAQ, Contact and the four legal pages
 *   src/lib/content/articles.json  the text of every article, keyed by resource id
 * The app loads these from WordPress when a page opens (src/lib/content/live.ts); this copy is
 * the backup it falls back to. Run: bun run sync:wp. The content-sync workflow runs it daily.
 *
 * It refuses to write a copy that is clearly broken (a page or an article missing) and prints
 * what changed, so a bad reply from the site never empties the backup. */
import { readFileSync, writeFileSync } from "node:fs";
import { resources, slugOf } from "../src/lib/resources";

const API = "https://ikanhealth.in/wp-json/ikan/v1/app-content";
const PAGES = "src/lib/content/pages.json";
const ARTICLES = "src/lib/content/articles.json";

type Legal = { title: string; subtitle: string; html: string } | null;
type WpArticle = { slug: string; author: string; description: string; html: string };
type Bundle = {
  pages: Record<"about" | "faq" | "contact", { data: Record<string, unknown> }>;
  legal: Record<string, Legal>;
  articles: Record<string, WpArticle>;
};

const res = await fetch(API, {
  headers: { accept: "application/json", "user-agent": "ikan2-sync" },
});
if (!res.ok) throw new Error(`${API} answered ${res.status}`);
const wp = (await res.json()) as Bundle;

const oldPages = JSON.parse(readFileSync(PAGES, "utf8"));
const oldArticles = JSON.parse(readFileSync(ARTICLES, "utf8")) as Record<string, unknown>;

const problems: string[] = [];
const pages: Record<string, unknown> = { ...oldPages };
for (const key of ["about", "faq", "contact"] as const) {
  const data = wp.pages?.[key]?.data;
  if (data && Object.keys(data).length) pages[key] = data;
  else problems.push(`page ${key} missing`);
}
const legal: Record<string, unknown> = { ...oldPages.legal };
for (const slug of Object.keys(oldPages.legal)) {
  const l = wp.legal?.[slug];
  if (l?.html?.trim()) legal[slug] = { title: l.title, subtitle: l.subtitle, html: l.html };
  else problems.push(`legal ${slug} missing`);
}
pages.legal = legal;

/* Articles: every resource the app lists with text gets the website post of the same slug. */
const articles: Record<string, unknown> = {};
for (const r of resources) {
  const a = wp.articles?.[slugOf(r)];
  if (a?.html?.trim()) {
    articles[r.id] = { author: a.author, description: a.description, html: a.html };
  } else if (oldArticles[r.id]) {
    articles[r.id] = oldArticles[r.id];
    problems.push(`article ${slugOf(r)} not on the website; kept the bundled copy`);
  }
}

const changed = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
const report = [
  ...["about", "faq", "contact"]
    .filter((k) => changed(oldPages[k], pages[k]))
    .map((k) => `page ${k}`),
  ...Object.keys(legal)
    .filter((k) => changed(oldPages.legal[k], legal[k]))
    .map((k) => `legal ${k}`),
  ...Object.keys(articles)
    .filter((k) => changed(oldArticles[k], articles[k]))
    .map((k) => `article ${k}`),
];

const fatal = problems.filter((p) => p.startsWith("page") || p.startsWith("legal"));
if (fatal.length) {
  console.error(`Not written, the website reply is incomplete:\n  ${fatal.join("\n  ")}`);
  process.exit(1);
}
writeFileSync(PAGES, JSON.stringify(pages, null, 2) + "\n");
writeFileSync(ARTICLES, JSON.stringify(articles, null, 2) + "\n");
for (const p of problems) console.warn(`warning: ${p}`);
console.log(
  report.length ? `Updated from WordPress:\n  ${report.join("\n  ")}` : "Already up to date.",
);
