const validId = (s) =>
  typeof s === "string" && /^[A-Za-z0-9_-]{1,150}$/.test(s);
const text = (s) => (typeof s === "string" ? s : "");
const name = (c) =>
  [text(c?.first_name), text(c?.last_name)].join(" ").trim() ||
  text(c?.company);
const addr = (a) =>
  [a?.street, a?.street_line_2, a?.city, a?.state, a?.zip]
    .map(text)
    .filter(Boolean)
    .join(", ");
class Problem extends Error {}
function ensure(ok, msg = "Unexpected response") {
  if (!ok) throw new Problem(msg);
}
export async function read(input, key, send = fetch) {
  const { op, id, option, page = 1, q } = input;
  ensure(
    [
      "company",
      "customers",
      "estimates",
      "estimate",
      "lines",
      "lookup",
    ].includes(op),
    "Invalid request",
  );
  ensure(key, "HCP key missing in Supabase");
  ensure(
    Number.isSafeInteger(page) && page > 0 && page <= 2147483645,
    "Invalid page",
  );
  if (op === "lookup") {
    ensure(
      ["jobs", "estimates"].includes(input.kind) &&
        typeof input.number === "string" &&
        /^[A-Za-z0-9_-]{1,50}$/.test(input.number),
      "Check the number",
    );
    if (id !== undefined) ensure(validId(id), "Invalid customer");
  } else if (op === "customers")
    ensure(
      text(q).trim().length >= 2 && q.length <= 100,
      "Enter at least two characters",
    );
  else if (op !== "company") ensure(validId(id), "Invalid ID");
  if (op === "lines") ensure(validId(option), "Invalid option");
  const get = async (path, query = {}) => {
    const url = new URL("https://api.housecallpro.com" + path);
    url.search = new URLSearchParams(query);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await send(url, {
          method: "GET",
          headers: {
            Authorization: "Token " + key,
            Accept: "application/json",
          },
          redirect: "error",
          signal: AbortSignal.timeout(4500),
        });
        if (r.status === 200) return await r.json();
        if (r.status < 500 || attempt === 2)
          throw new Problem(
            {
              401: "Invalid HCP credentials",
              403: "HCP permission denied",
              404: "Record not found",
              429: "Rate limited. Try again later.",
            }[r.status] || "HCP unavailable",
          );
      } catch (e) {
        if (e instanceof Problem) throw e;
        if (e instanceof SyntaxError) throw new Problem("Unexpected response");
        if (attempt === 2)
          throw new Problem(
            e.name === "TimeoutError" ? "Timeout" : "Network unavailable",
          );
      }
      await new Promise((resolve) => setTimeout(resolve, 200 * 2 ** attempt));
    }
  };
  const c = await get("/company");
  ensure(validId(c?.id) && text(c.name).trim());
  if (op === "company") return { id: c.id, name: c.name };
  ensure(input.company === c.id, "Company changed. Sign in again.");
  const owned = (x) =>
    ensure(validId(x?.id) && (!x.company_id || x.company_id === c.id));
  const summary = (x) => {
    owned(x);
    ensure(x.company_id === c.id);
    if (x.customer) owned(x.customer);
    return {
      id: x.id,
      number: String(x.estimate_number ?? "").trim(),
      name: name(x.customer),
      address: addr(x.address),
      status: text(x.work_status),
    };
  };
  const listForPage = (r, k, n) => {
    ensure(
      r?.page === n &&
        Number.isSafeInteger(r.total_pages) &&
        r.total_pages >= 0 &&
        Array.isArray(r[k]),
    );
    return r[k];
  };
  const paging = { page, page_size: 10 };
  const list = (r, k, map) => {
    ensure(
      r?.page === page &&
        Number.isSafeInteger(r.total_pages) &&
        r.total_pages >= 0 &&
        Array.isArray(r[k]),
    );
    return { page, pages: r.total_pages, rows: r[k].map(map) };
  };

  if (op === "lookup") {
    const kind = input.kind;
    const estimates = kind === "estimates";
    const field = estimates ? "estimate_number" : "invoice_number";
    const results = [];
    const seen = new Set();
    let more = false;
    let nextPage = page;
    for (let n = page; n < page + 3; n++) {
      const r = await get("/" + kind, {
        page: n,
        page_size: 25,
        sort_by: "created_at",
        sort_direction: "desc",
        ...(id ? { customer_id: id } : {}),
      });
      const batch = listForPage(r, kind, n);
      for (const row of batch) {
        if (String(row[field] ?? "").trim() !== input.number) continue;
        if (id) ensure(row.customer?.id === id);
        const s = summary(row);
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        results.push({ ...s, number: String(row[field]).trim() });
      }
      more = n < r.total_pages;
      nextPage = n + 1;
      if (!more || results.length) break;
    }
    return { rows: results, more, nextPage: more ? nextPage : null };
  }
  if (op === "customers")
    return list(
      await get("/customers", { ...paging, q: q.trim() }),
      op,
      (x) => {
        owned(x);
        return {
          id: x.id,
          name: name(x),
          address: (x.addresses ?? []).map(addr).filter(Boolean).join(" · "),
        };
      },
    );
  if (op === "estimates")
    return list(
      await get("/estimates", { ...paging, customer_id: id }),
      op,
      (x) => {
        ensure(x.customer?.id === id);
        return summary(x);
      },
    );
  const path = "/estimates/" + id;
  const x = await get(path);
  ensure(x?.id === id && Array.isArray(x.options));
  const detail = {
    ...summary(x),
    options: x.options.map((o) => {
      ensure(validId(o?.id));
      return {
        id: o.id,
        name: text(o.name),
        number: text(o.option_number),
        status: text(o.approval_status) || text(o.status),
      };
    }),
  };
  if (op === "estimate") return detail;
  ensure(
    detail.options.some((o) => o.id === option),
    "Option no longer available",
  );
  return list(
    await get(path + "/options/" + option + "/line_items", paging),
    "line_items",
    (l) => {
      ensure(text(l?.kind) && text(l.name));
      return {
        kind: l.kind,
        name: l.name,
        description: text(l.description),
        quantity: Number.isFinite(l.quantity) ? l.quantity : null,
      };
    },
  );
}
export async function handle(req, config, send = fetch) {
  const headers = {
    "Access-Control-Allow-Origin": "https://parts.invalid",
    "Access-Control-Allow-Headers":
      "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
  };
  const reply = (data, status = 200) =>
    Response.json(data, { headers, status });
  if (req.method === "OPTIONS") return reply({});
  const token = req.headers.get("authorization") || "";
  if (req.method !== "POST" || !/^Bearer [^ ]+$/i.test(token))
    return reply({}, 401);
  const started = Date.now(),
    event = {
      request: crypto.randomUUID(),
      operation: "auth",
      result: "Denied",
    };
  try {
    const internal = async (path, post = false) => {
      const r = await send(config.url + path, {
        headers: {
          apikey: config.pub,
          Authorization: token,
          "Content-Type": "application/json",
        },
        method: post ? "POST" : "GET",
        body: post ? JSON.stringify({ p: { op: "read" } }) : undefined,
        signal: AbortSignal.timeout(8000),
        redirect: "error",
      });
      if (!r.ok) throw new Problem("Parts access denied");
      return r.json();
    };
    const verify = async () => {
      const u = await internal("/auth/v1/user");
      ensure(
        config.admin && u.id === config.admin && !u.is_anonymous,
        "Administrator required",
      );
      ensure(
        (await internal("/rest/v1/rpc/parts_live", true)).role === "admin",
        "Administrator required",
      );
    };
    await verify();
    const body = await req.json();
    ensure(
      [
        "company",
        "customers",
        "estimates",
        "estimate",
        "lines",
        "lookup",
      ].includes(body?.op),
      "Invalid request",
    );
    event.operation = body.op;
    const data = await read(body, config.key, send);
    await verify();
    event.result = "OK";
    return reply(data);
  } catch (e) {
    event.result =
      e instanceof Problem ? e.message : "Unable to load estimate data";
    return reply({ error: event.result });
  } finally {
    console.info(JSON.stringify({ ...event, ms: Date.now() - started }));
  }
}
