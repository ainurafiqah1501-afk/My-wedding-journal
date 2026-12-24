import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { password } = await req.json();
    const expected = Deno.env.get("WEDDING_PASSWORD");
    if (!expected || typeof password !== "string" || password.length > 200) {
      return Response.json({ error: "Invalid credentials" }, { status: 401, headers: cors });
    }
    const a = await sha256(password);
    const b = await sha256(expected);
    if (a !== b) return Response.json({ error: "Invalid credentials" }, { status: 401, headers: cors });

    const token = crypto.randomUUID() + crypto.randomUUID();
    const token_hash = await sha256(token);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { error } = await admin.from("access_sessions").insert({
      token_hash, expires_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString()
    });
    if (error) throw error;
    return Response.json({ token }, { headers: cors });
  } catch {
    return Response.json({ error: "Unable to verify access" }, { status: 500, headers: cors });
  }
});
