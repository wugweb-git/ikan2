import { createServerFn } from "@tanstack/react-start";
import {
  aboutPage,
  articles,
  contactPage,
  faqPage,
  legalPages,
  type AboutPage,
  type Article,
  type ContactPage,
  type FaqPage,
  type LegalPage,
  type LegalSlug,
} from "./index";

/* WordPress (ikanhealth.in) is where About, FAQ, Contact, the legal pages and the articles are
 * written. Pages here load them from its API on the server, and fall back to the bundled copy in
 * this folder (articles.json, pages.json) when the site is slow or down. The bundled copy is the
 * backup: `bun run sync:wp` refreshes it, and the content-sync workflow runs that every day.
 * See includes/class-ikan-content.php in the website repo for the other end. */

const API = "https://ikanhealth.in/wp-json/ikan/v1/app-content";
const TIMEOUT_MS = 2500;
const FRESH_MS = 5 * 60 * 1000;

const cache = new Map<string, { at: number; value: unknown }>();

async function fromWordPress(path: string): Promise<unknown> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.value;
  try {
    const res = await fetch(`${API}/${path}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return hit?.value; // a stale copy beats the bundled one
    const value = await res.json();
    cache.set(path, { at: Date.now(), value });
    return value;
  } catch {
    return hit?.value;
  }
}

type Reply = {
  data?: unknown;
  title?: unknown;
  subtitle?: unknown;
  author?: unknown;
  description?: unknown;
  html?: unknown;
};
const isObject = (v: unknown): v is Reply =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/* A page reply is used only if it has every key the page cannot render without. */
async function page<T extends object>(key: string, bundled: T, required: string[]): Promise<T> {
  const reply = await fromWordPress(`page/${key}`);
  const data = isObject(reply) ? reply.data : undefined;
  return isObject(data) && required.every((k) => k in data) ? (data as T) : bundled;
}

export const getAbout = createServerFn({ method: "GET" }).handler((): Promise<AboutPage> =>
  page("about", aboutPage, [
    "hero",
    "story",
    "mission",
    "vision",
    "values",
    "howItWorks",
    "whoFor",
    "founders",
    "team",
  ]),
);
export const getFaq = createServerFn({ method: "GET" }).handler((): Promise<FaqPage> =>
  page("faq", faqPage, ["heroTitle", "categories"]),
);
export const getContact = createServerFn({ method: "GET" }).handler((): Promise<ContactPage> =>
  page("contact", contactPage, ["heroTitle", "contactMethods", "crisisCard", "faqCard"]),
);

export const getLegal = createServerFn({ method: "GET" })
  .validator((slug: LegalSlug) => slug)
  .handler(async ({ data: slug }): Promise<LegalPage> => {
    const reply = await fromWordPress(`legal/${slug}`);
    return isObject(reply) && typeof reply.html === "string" && reply.html.trim()
      ? {
          title: String(reply.title || legalPages[slug].title),
          subtitle: String(reply.subtitle || ""),
          html: reply.html,
        }
      : legalPages[slug];
  });

import {
  resources as bundledResources,
  slugOf,
  type Resource,
  type ResourceCategory,
} from "../resources";

const RESOURCES_API = "https://ikanhealth.in/wp-json/ikan/v1/resources";

type WpResourceRow = {
  id?: string;
  slug?: string;
  title?: string;
  category?: string;
  date?: string;
  minutes?: number;
  medium?: string;
  src?: string;
  poster?: string;
  cover_url?: string;
  featured?: boolean;
};

/**
 * Live resource list from WordPress (/wp-json/ikan/v1/resources), merged with
 * bundled metadata so new posts published in WP Admin appear automatically in ikan2.
 */
export const getResourcesList = createServerFn({ method: "GET" }).handler(
  async (): Promise<Resource[]> => {
    const hit = cache.get("resources-list");
    if (hit && Date.now() - hit.at < FRESH_MS) return hit.value as Resource[];
    try {
      const res = await fetch(RESOURCES_API, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return (hit?.value as Resource[] | undefined) ?? bundledResources;
      const json = (await res.json()) as { data?: WpResourceRow[] };
      if (!Array.isArray(json?.data) || json.data.length === 0) {
        return (hit?.value as Resource[] | undefined) ?? bundledResources;
      }

      const bySlug = new Map(bundledResources.map((r) => [slugOf(r), r]));
      const merged: Resource[] = json.data
        .filter((row) => row.slug && row.title)
        .map((row) => {
          const slug = String(row.slug);
          const existing = bySlug.get(slug);
          const medium =
            row.medium === "video" || row.medium === "audio" || row.medium === "article"
              ? row.medium
              : existing?.medium;
          return {
            id: existing?.id ?? String(row.id || slug),
            title: String(row.title),
            category: (row.category || existing?.category || "General") as ResourceCategory,
            date: String(row.date || existing?.date || new Date().toISOString().slice(0, 10)),
            minutes: Number(row.minutes) || existing?.minutes || 5,
            art: existing?.art ?? "checkup",
            ...(medium ? { medium } : {}),
            ...(row.src || existing?.src ? { src: String(row.src || existing?.src) } : {}),
            ...(row.poster || row.cover_url || existing?.poster
              ? { poster: String(row.poster || row.cover_url || existing?.poster) }
              : {}),
            ...((row.featured ?? existing?.featured) ? { featured: true } : {}),
            ...(existing?.programme ? { programme: existing.programme } : {}),
            ...(existing?.journal ? { journal: existing.journal } : {}),
            ...(existing?.consult ? { consult: existing.consult } : {}),
            ...(existing?.source ? { source: existing.source } : {}),
            ...(existing?.embeddable !== undefined ? { embeddable: existing.embeddable } : {}),
          };
        });

      const wpSlugs = new Set(merged.map((r) => slugOf(r)));
      for (const b of bundledResources) {
        if (!wpSlugs.has(slugOf(b))) merged.push(b);
      }

      cache.set("resources-list", { at: Date.now(), value: merged });
      return merged;
    } catch {
      return (hit?.value as Resource[] | undefined) ?? bundledResources;
    }
  },
);

/** An article by its resource id and slug (the website post has the same slug). */
export const getArticle = createServerFn({ method: "GET" })
  .validator((d: { id: string; slug: string }) => d)
  .handler(async ({ data }): Promise<Article | null> => {
    const reply = await fromWordPress(`article/${encodeURIComponent(data.slug)}`);
    const bundled = articles[data.id] ?? null;
    return isObject(reply) && typeof reply.html === "string" && reply.html.trim()
      ? {
          author: String(reply.author || bundled?.author || ""),
          description: String(reply.description || bundled?.description || ""),
          html: reply.html,
        }
      : bundled;
  });
