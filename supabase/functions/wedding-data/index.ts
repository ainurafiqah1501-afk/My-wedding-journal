import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const configuredOrigins = (Deno.env.get("ALLOWED_ORIGIN") ?? "")
  .split(",")
  .map(value => value.trim().replace(/\/+$/, ""))
  .filter(Boolean);

function isAllowedOrigin(origin: string) {
  if (!origin) return true; // Non-browser/server-to-server calls do not use CORS.
  if (configuredOrigins.includes(origin)) return true;
  if (origin === "https://my-wedding-journal.vercel.app") return true;
  // Vercel creates a new deployment hostname for each preview commit.
  // Restrict this exception to this project's exact Vercel project + owner suffix.
  return /^https:\/\/my-wedding-journal-[a-z0-9-]+-ainurafiqah1501-1378\.vercel\.app$/i.test(origin);
}

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  return {
    ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function originIsBlocked(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  return Boolean(origin) && !isAllowedOrigin(origin);
}

const allowedTables = new Set([
  "tasks", "expenses", "guests", "vendors", "payments", "hantaran_items",
  "timeline_events", "inspirations", "documents", "gifts"
]);

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async req => {
  const cors = corsHeaders(req);
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" }
  });

  if (req.method === "OPTIONS") {
    if (originIsBlocked(req)) return new Response("Origin not allowed", { status: 403, headers: cors });
    return new Response("ok", { status: 200, headers: cors });
  }
  if (originIsBlocked(req)) return reply({ error: "This website origin is not allowed." }, 403);
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const { token, action, table, id, payload } = await req.json();
    if (typeof token !== "string" || token.length < 30 || token.length > 200) {
      return reply({ error: "Your session is invalid. Please unlock the journal again." }, 401);
    }

    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const projectUrl = Deno.env.get("SUPABASE_URL");
    if (!serviceKey || !projectUrl) {
      console.error("Required Supabase server environment is missing.");
      return reply({ error: "The data function is missing its server configuration." }, 500);
    }

    const admin = createClient(projectUrl, serviceKey);
    const token_hash = await sha256(token);
    const { data: session, error: sessionError } = await admin
      .from("access_sessions")
      .select("id,expires_at")
      .eq("token_hash", token_hash)
      .maybeSingle();

    if (sessionError || !session || new Date(session.expires_at).getTime() < Date.now()) {
      return reply({ error: "Your session has expired. Please unlock the journal again." }, 401);
    }

    if (action === "get-settings") {
      const { data, error } = await admin.from("wedding_settings")
        .select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return reply({ data });
    }

    if (action === "save-settings") {
      if (!payload || typeof payload !== "object") return reply({ error: "Invalid wedding details." }, 400);
      const clean = { ...payload };
      delete clean.id;
      delete clean.created_at;
      const { data: existing, error: lookupError } = await admin.from("wedding_settings")
        .select("id").limit(1).maybeSingle();
      if (lookupError) throw lookupError;
      const query = existing?.id
        ? admin.from("wedding_settings").update({ ...clean, updated_at: new Date().toISOString() }).eq("id", existing.id)
        : admin.from("wedding_settings").insert(clean);
      const { data, error } = await query.select().single();
      if (error) throw error;
      return reply({ data });
    }

    if (!allowedTables.has(table)) return reply({ error: "This data section is not available." }, 400);

    if (action === "list") {
      const { data, error } = await admin.from(table).select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return reply({ data: data ?? [] });
    }

    if (action === "insert" || action === "update") {
      if (!payload || typeof payload !== "object") return reply({ error: "Invalid record." }, 400);
      const clean = { ...payload };
      delete clean.id;
      delete clean.created_at;
      delete clean.updated_at;
      const query = action === "insert"
        ? admin.from(table).insert(clean)
        : admin.from(table).update({ ...clean, updated_at: new Date().toISOString() }).eq("id", id);
      const { data, error } = await query.select().single();
      if (error) throw error;
      return reply({ data });
    }

    if (action === "delete") {
      if (typeof id !== "string") return reply({ error: "Missing record ID." }, 400);
      const { error } = await admin.from(table).delete().eq("id", id);
      if (error) throw error;
      return reply({ success: true });
    }

    return reply({ error: "Unknown action." }, 400);
  } catch (error) {
    console.error("wedding-data failed:", error instanceof Error ? error.message : "Unknown error");
    return reply({ error: "Something went wrong while loading or saving your journal. Please try again." }, 500);
  }
});
