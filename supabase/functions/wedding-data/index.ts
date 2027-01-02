
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const origin = "*"; // Anyone with the journal URL can access; no password gate.
const cors = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const allowedTables = new Set([
  "tasks", "expenses", "guests", "vendors", "payments", "hantaran_items",
  "timeline_events", "inspirations", "documents", "gifts"
]);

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

