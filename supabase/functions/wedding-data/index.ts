
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const origin = Deno.env.get("ALLOWED_ORIGIN") ?? "*";
const cors = {
    "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const allowedTables = new Set([
    "tasks", "expenses", "guests", "vendors", "payments", "hantaran_items",
      "timeline_events", "inspirations", "documents", "gifts"
]);

async function sha256(value: string) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
      return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}

function reply(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
          status,
              headers: { ...cors, "Content-Type": "application/json" }
    });
}

Deno.serve(async req => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
      if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

        try {
              const { action, table, id, payload } = await req.json();

                      const admin = createClient(
                              Deno.env.get("SUPABASE_URL")!,
                                    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
                      );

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
                                                                          if (!payload || typeof payload !== "object") {
                                                                                    return reply({ error: "Invalid wedding details." }, 400);
                                                                          }
                                                                                const clean = { ...payload };
                                                                                      delete clean.id;
                                                                                            delete clean.created_at;

                                                                                                  const { data: existing } = await admin
                                                                                                          .from("wedding_settings")
                                                                                                                  .select("id")
                                                                                                                          .limit(1)
                                                                                                                                  .maybeSingle();

                                                                                                                                        const query = existing?.id
                                                                                                                                                ? admin.from("wedding_settings").update({
                                                                                                                                                              ...clean,
                                                                                                                                                                          updated_at: new Date().toISOString()
                                                                                                                                                }).eq("id", existing.id)
                                                                                                                                                        : admin.from("wedding_settings").insert(clean);

                                                                                                                                                              const { data, error } = await query.select().single();
                                                                                                                                                                    if (error) throw error;
                                                                                                                                                                          return reply({ data });
                                                                  }

                                                                      if (!allowedTables.has(table)) {
                                                                              return reply({ error: "This data section is not available." }, 400);
                                                                      }

                                                                          if (action === "list") {
                                                                                  const { data, error } = await admin
                                                                                          .from(table)
                                                                                                  .select("*")
                                                                                                          .order("created_at", { ascending: false });
                                                                                                                if (error) throw error;
                                                                                                                      return reply({ data: data ?? [] });
                                                                          }

                                                                              if (action === "insert" || action === "update") {
                                                                                      if (!payload || typeof payload !== "object") {
                                                                                                return reply({ error: "Invalid record." }, 400);
                                                                                      }

                                                                                            const clean = { ...payload };
                                                                                                  delete clean.id;
                                                                                                        delete clean.created_at;
                                                                                                              delete clean.updated_at;

                                                                                                                    const query = action === "insert"
                                                                                                                            ? admin.from(table).insert(clean)
                                                                                                                                    : admin.from(table).update({
                                                                                                                                                  ...clean,
                                                                                                                                                              updated_at: new Date().toISOString()
                                                                                                                                    }).eq("id", id);

                                                                                                                                          const { data, error } = await query.select().single();
                                                                                                                                                if (error) throw error;
                                                                                                                                                      return reply({ data });
                                                                              }

                                                                                  if (action === "delete") {
                                                                                          if (typeof id !== "string") {
                                                                                                    return reply({ error: "Missing record ID." }, 400);
                                                                                          }
                                                                                                const { error } = await admin.from(table).delete().eq("id", id);
                                                                                                      if (error) throw error;
                                                                                                            return reply({ success: true });
                                                                                  }

                                                                                      return reply({ error: "Unknown action." }, 400);
        } catch (error) {
              console.error(error);
                  return reply({
                          error: "Something went wrong while saving your journal. Please try again."
                  }, 500);
        }
});
