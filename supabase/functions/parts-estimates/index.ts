const adminId = Deno.env.get("HQ_HCP_ADMIN_ID");
import { handle } from "./handler.mjs";
Deno.serve((req: Request) =>
  handle(req, {
    admin: adminId,
    url: Deno.env.get("SUPABASE_URL"),
    pub: Deno.env.get("SUPABASE_ANON_KEY"),
    key: Deno.env.get("PARTS_ESTIMATE_HCP_KEY"),
  }),
);
