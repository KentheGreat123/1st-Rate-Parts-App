const adminId = Deno.env.get("HQ_HCP_ADMIN_ID");
import { pilot } from "./pilot.mjs";
Deno.serve((req: Request) =>
  pilot(req, {
    admin: adminId,
    url: Deno.env.get("SUPABASE_URL"),
    pub: Deno.env.get("SUPABASE_ANON_KEY"),
    service: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    key: Deno.env.get("PARTS_ESTIMATE_HCP_KEY"),
  }),
);
