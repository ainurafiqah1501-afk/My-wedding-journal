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

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") {
    if (originIsBlocked(req)) return new Response("Origin not allowed", { status: 403, headers: cors });
    return new Response("ok", { status: 200, headers: cors });
  }
  if (originIsBlocked(req)) return Response.json({ error: "This website origin is not allowed." }, { status: 403, headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });

  try {
    const body = await req.json();
    const password = body?.password;
    const expected = Deno.env.get("WEDDING_PASSWORD");
    if (!expected || typeof password !== "string" || password.length > 200) {
      return Response.json({ error: "Invalid credentials" }, { status: 401, headers: cors });
    }

    const [providedHash, expectedHash] = await Promise.all([sha256(password), sha256(expected)]);
    if (providedHash !== expectedHash) {
      return Response.json({ error: "Invalid credentials" }, { status: 401, headers: cors });
    }

    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const projectUrl = Deno.env.get("SUPABASE_URL");
    if (!serviceKey || !projectUrl) {
      console.error("Required Supabase server environment is missing.");
      return Response.json({ error: "The access function is missing its server configuration." }, { status: 500, headers: cors });
    }

    const token = crypto.randomUUID() + crypto.randomUUID();
    const token_hash = await sha256(token);
    const admin = createClient(projectUrl, serviceKey);
    const { error } = await admin.from("access_sessions").insert({
      token_hash,
      expires_at: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
    });
    if (error) {
      console.error("Could not create an access session:", error.message);
      return Response.json({ error: "Password accepted, but the shared session could not be created. Check the access_sessions table and server key." }, { status: 500, headers: cors });
    }

    return Response.json({ token }, { headers: cors });
  } catch (error) {
    console.error("wedding-access failed:", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Unable to verify access because the server encountered an error." }, { status: 500, headers: cors });
  }
});
