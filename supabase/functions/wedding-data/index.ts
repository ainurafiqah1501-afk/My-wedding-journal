import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Public-link mode. Keep this function's database access on the server only.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const allowedTables = new Set([
  "tasks", "expenses", "guests", "vendors", "payments", "hantaran_items",
  "timeline_events", "inspirations", "documents", "gifts",
]);

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const { action, table, id, payload } = await req.json();
    const url = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceRoleKey) {
      console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY secret");
      return reply({ error: "Server configuration is incomplete." }, 500);
    }

    const admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (action === "get-settings") {
      const { data, error } = await admin
        .from("wedding_settings")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return reply({ data });
    }

    if (action === "save-settings") {
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return reply({ error: "Invalid wedding details." }, 400);
      }
      const clean = { ...payload };
      delete clean.id;
      delete clean.created_at;
      const { data: existing, error: lookupError } = await admin
        .from("wedding_settings")
        .select("id")
        .limit(1)
        .maybeSingle();
      if (lookupError) throw lookupError;

      const query = existing?.id
        ? admin.from("wedding_settings").update({ ...clean, updated_at: new Date().toISOString() }).eq("id", existing.id)
        : admin.from("wedding_settings").insert(clean);
      const { data, error } = await query.select().single();
      if (error) throw error;
      return reply({ data });
    }

    if (typeof table !== "string" || !allowedTables.has(table)) {
      return reply({ error: "This data section is not available." }, 400);
    }

    if (action === "list") {
      const { data, error } = await admin.from(table).select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return reply({ data: data ?? [] });
    }

    if (action === "insert" || action === "update") {
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return reply({ error: "Invalid record." }, 400);
      }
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
      if (typeof id !== "string" || !id) return reply({ error: "Missing record ID." }, 400);
      const { error } = await admin.from(table).delete().eq("id", id);
      if (error) throw error;
      return reply({ success: true });
    }

    return reply({ error: "Unknown action." }, 400);
  } catch (error) {
    console.error("wedding-data request failed:", error);
    return reply({ error: error instanceof Error ? error.message : "Unable to process wedding data request." }, 500);
  }
});
