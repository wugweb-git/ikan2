import { createFileRoute, Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { InfoShell } from "@/components/info-shell";
import { Button } from "@/components/equip/m3";
import { pageMeta } from "@/components/equip/program-header";

export const Route = createFileRoute("/delete-data")({
  head: () =>
    pageMeta(
      "Delete your user data",
      "Delete specific iKAN data and keep your account: remove synced Health Connect steps and sleep, or ask us to erase journal entries, assessments or progress.",
      "/delete-data",
    ),
  component: DeleteDataPage,
});

const CATEGORIES = [
  "Synced Health Connect data (daily steps and sleep metrics)",
  "Mood journal entries — check-ins, notes, and tags",
  "Assessment responses and score history",
  "Equip programme progress, reflections, and habit logs",
  "Notification and reminder registrations",
];

function DeleteDataPage() {
  return (
    <InfoShell title="Delete your user data">
      <div className="px-5 pb-16 pt-6">
        <h1 className="type-headline-sm">Delete your user data</h1>
        <p className="mt-3 text-[16px] leading-7 text-muted-foreground">
          You can request deletion of some or all of your user data in iKAN (by Wugweb) without
          deleting your account.
        </p>

        <h2 className="type-title-md mt-8">Data categories you can remove</h2>
        <ul className="type-body mt-3 space-y-2 text-muted-foreground">
          {CATEGORIES.map((item) => (
            <li key={item} className="flex gap-2.5">
              <Trash2 className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>

        <div className="mt-8 rounded-[20px] border border-foreground/15 p-5">
          <p className="type-action">1. In-app Health Connect deletion (Immediate)</p>
          <p className="mt-2 text-[14px] leading-6 text-muted-foreground">
            Open <strong>Settings → Health Connect → Delete synced health data</strong> to remove
            all synced steps and sleep records immediately while keeping your account active.
          </p>
          <Link to="/settings" className="mt-4 inline-block">
            <Button variant="tonal">Open Settings</Button>
          </Link>
        </div>

        <div className="mt-4 rounded-[20px] border border-foreground/15 p-5">
          <p className="type-action">2. Selective content deletion via email</p>
          <p className="mt-2 text-[14px] leading-6 text-muted-foreground">
            To delete specific journal entries, assessment history, or programme progress without
            closing your account, email{" "}
            <a
              href="mailto:privacy@ikanhealth.in?subject=Delete%20my%20iKAN%20user%20data"
              className="underline"
            >
              privacy@ikanhealth.in
            </a>{" "}
            from your registered address. Requests are completed within 30 days.
          </p>
        </div>

        <p className="type-body-sm mt-8 text-muted-foreground">
          Want to delete your entire account instead?{" "}
          <Link to="/delete-account" className="underline">
            Delete your account
          </Link>
          . See also the{" "}
          <Link to="/legal/$slug" params={{ slug: "privacy-policy" }} className="underline">
            privacy policy
          </Link>
          .
        </p>
      </div>
    </InfoShell>
  );
}
