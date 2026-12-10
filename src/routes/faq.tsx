import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { InfoShell } from "@/components/info-shell";
import { pageMeta, withPublicCanonical } from "@/components/equip/program-header";
import { cn } from "@/lib/utils";
import { faqPage } from "@/lib/content";
import { getFaq } from "@/lib/content/live";
import { Disclosure, DisclosureGroup } from "@/components/kit/disclosure";
import { SearchField } from "@/components/kit/search-field";

export const Route = createFileRoute("/faq")({
  /* Written in WordPress; the bundled copy if the site cannot be reached (see lib/content/live). */
  loader: () => getFaq(),
  head: ({ loaderData: f = faqPage }) =>
    withPublicCanonical(
      pageMeta(f.heroTitle, f.heroSubtitle, "/faq", [
        "iKAN FAQ",
        "mental health app privacy",
        "how iKAN assessments work",
      ]),
      "/faq/",
    ),
  component: FaqPage,
});

function FaqPage() {
  const f = Route.useLoaderData();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const q = query.trim().toLowerCase();
  const groups = f.categories
    .filter((c) => category === "all" || c.id === category)
    .map((c) => ({
      ...c,
      items: c.items.filter(
        (i) => !q || i.question.toLowerCase().includes(q) || i.answer.toLowerCase().includes(q),
      ),
    }))
    .filter((c) => c.items.length);

  return (
    <InfoShell wide>
      <header className="px-5">
        <h1 className="type-headline-lg">{f.heroTitle}</h1>
        <p className="mt-2 text-[16px] leading-6 text-muted-foreground">{f.heroSubtitle}</p>
      </header>

      <SearchField
        value={query}
        onChange={setQuery}
        label={f.searchPlaceholder}
        className="mx-5 mt-5"
      />

      <div
        className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-5"
        role="tablist"
        aria-label="Topics"
      >
        {[{ id: "all", title: "All" }, ...f.categories].map((c) => {
          const on = c.id === category;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setCategory(c.id)}
              className={cn(
                "type-label-lg inline-flex h-9 shrink-0 items-center rounded-[8px] border px-3.5",
                on ? "border-transparent bg-foreground text-background" : "border-foreground/20",
              )}
            >
              {c.title}
            </button>
          );
        })}
      </div>

      {groups.length === 0 ? (
        <p className="type-action mx-5 mt-8 text-center text-muted-foreground">{f.noResultsText}</p>
      ) : (
        groups.map((g) => (
          <section key={g.id} className="mt-7 px-5">
            <h2 className="type-subhead">{g.title}</h2>
            <DisclosureGroup className="mt-3">
              {g.items.map((i) => (
                <Disclosure
                  key={i.question}
                  tone="plain"
                  radius={0}
                  title={i.question}
                  open={Boolean(q)}
                >
                  <p className="type-body text-muted-foreground">{i.answer}</p>
                </Disclosure>
              ))}
            </DisclosureGroup>
          </section>
        ))
      )}

      <section className="mx-5 mt-10 rounded-[24px] bg-secondary p-5">
        <p className="font-display text-[19px] font-semibold">{f.ctaTitle}</p>
        <p className="type-body mt-1 text-muted-foreground">{f.ctaDescription}</p>
        <Link
          to="/contact"
          className="type-action mt-4 inline-flex h-11 items-center rounded-full bg-foreground px-5 text-background"
        >
          {f.ctaButtonText}
        </Link>
      </section>
      <div className="h-6" />
    </InfoShell>
  );
}
