// iKAN account deletion.
//
//   POST /   (signed-in user, Authorization: Bearer <access token>)
//     → deletes every row this account owns, then the account itself
//
// Google Play requires an app that creates accounts to offer deletion of the ACCOUNT, not just
// its data, from inside the app and from a web page. Settings' "Clear all data" only ever
// removed ikan2_user_state rows, leaving health data, push tokens and the auth user behind.
//
// Storage is included: the avatar bucket is public, so a photo left behind after deletion
// stays fetchable by anyone holding the url.
//
// Deleting an auth user needs the service role, which must never reach the client - hence a
// function. The caller's own access token is what proves whose account it is: the id comes from
// verifying that token, never from the request body, so nobody can delete someone else's
// account by naming them.
//
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (all provided by default).

import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { removeFolderObjects } from "./storage-cleanup.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

/* Every table that holds something belonging to a person. Anything added later must be listed
 * here too, or deletion quietly stops being complete. */
const OWNED_TABLES = ["ikan2_user_state", "ikan2_health_daily", "ikan2_push_subscriptions"];

/* Profile photos live at <uid>/avatar-<timestamp>.jpg in a PUBLIC bucket, and a new file is
 * written on every upload rather than overwriting - so one person can own several, each at a
 * url that needs no authentication. Deleting the rows and leaving those behind would mean a
 * deleted account's photograph stays fetchable forever by anyone who saw the link. */
const AVATAR_BUCKET = "ikan2-avatars";

/* WordPress (ikanhealth.in) is the main store for member data; Supabase is the buffer the app
 * writes to first. The website keeps journals, assessment results, scores, programme progress,
 * the CRM contact and a WordPress user for each account. It is cleared FIRST, with the person's
 * own token (the website checks it with Supabase itself), and if that fails nothing here is
 * touched: the person can retry, rather than end up with no account but their data still held. */
const WP_DELETE_URL = "https://ikanhealth.in/wp-json/ikan/v1/account/delete";

async function deleteOnWebsite(auth: string): Promise<string | null> {
  try {
    const res = await fetch(WP_DELETE_URL, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(20000),
    });
    if (res.ok) return null;
    return `website: ${res.status} ${(await res.text()).slice(0, 200)}`;
  } catch (e) {
    return `website: ${e instanceof Error ? e.message : String(e)}`;
  }
}

async function deleteAvatars(userId: string): Promise<string | null> {
  const bucket = admin.storage.from(AVATAR_BUCKET);
  return removeFolderObjects(
    userId,
    ({ limit, offset }) => bucket.list(userId, { limit, offset }),
    (paths) => bucket.remove(paths),
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST")
    return new Response(JSON.stringify({ error: "Use POST." }), { status: 405, headers });

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer "))
    return new Response(JSON.stringify({ error: "Sign in first." }), { status: 401, headers });

  // Verify the token rather than trusting anything the caller says about who they are.
  const asUser = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false },
    global: { headers: { Authorization: auth } },
  });
  const { data, error } = await asUser.auth.getUser();
  const user = data?.user;
  if (error || !user)
    return new Response(JSON.stringify({ error: "Sign in again." }), { status: 401, headers });

  const websiteError = await deleteOnWebsite(auth);
  if (websiteError)
    return new Response(
      JSON.stringify({
        error: "Your data on ikanhealth.in could not be removed.",
        failed: [websiteError],
      }),
      { status: 502, headers },
    );

  const failed: string[] = [];
  for (const table of OWNED_TABLES) {
    const { error: e } = await admin.from(table).delete().eq("user_id", user.id);
    if (e) failed.push(`${table}: ${e.message}`);
  }
  const avatarError = await deleteAvatars(user.id);
  if (avatarError) failed.push(avatarError);
  // Stop before removing the account if any data survived: an account that is gone while its
  // rows remain is worse than a failed attempt the person can retry.
  if (failed.length)
    return new Response(JSON.stringify({ error: "Some data could not be removed.", failed }), {
      status: 500,
      headers,
    });

  const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
  if (delErr)
    return new Response(JSON.stringify({ error: delErr.message }), { status: 500, headers });

  return new Response(JSON.stringify({ deleted: true }), { headers });
});
