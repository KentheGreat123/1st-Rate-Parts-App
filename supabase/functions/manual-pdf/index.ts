import { manualPdf } from "./reader.mjs";
Deno.serve((request: Request) => manualPdf(request, {
  url: Deno.env.get("SUPABASE_URL"),
  key: Deno.env.get("SUPABASE_ANON_KEY"),
  origins: Deno.env.get("HQ_MANUAL_ORIGINS") || ""
}));
