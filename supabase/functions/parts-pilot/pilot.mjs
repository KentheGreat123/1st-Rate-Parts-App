import {catalog,categoryRows} from "./book.mjs";
class Stop extends Error {}
function requireThat(ok, msg = "Invalid request") {
  if (!ok) throw new Stop(msg);
}
const id = (s) => typeof s === "string" && /^[a-zA-Z0-9_-]{1,150}$/.test(s);
const normalize = (s) => (typeof s === "string" ? s.trim().toLowerCase() : "");
function clean(s, max) {
  requireThat(
    typeof s === "string" &&
      s.trim() &&
      s.length <= max &&
      [...s].every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127),
    "Check part number and description",
  );
  return s.trim();
}
function cleanTitle(value,sku){
 const raw=clean(value,140)
 const s=sku.toUpperCase()
 let name=raw
 if(raw.toUpperCase().startsWith(s)&&/^[ ·:–-]/.test(raw.slice(s.length)))name=raw.slice(s.length).replace(/^[ ·:–-]+/,"")
 requireThat(name&&name.toUpperCase()!==s,"Enter a part description separate from the number.")
 return name
}
function unitOf(x){
 const u=x.unit===undefined?'each':x.unit
 requireThat(u==='each'||u==='foot','Choose each or per foot.')
 return u
}
function bookUnit(x){
 const unit=normalize(x.unit_of_measure)
 if(['foot','feet','ft'].includes(unit))return 'foot'
 if(['each','ea',''].includes(unit))return 'each'
 return unit
}
function material(x) {
  const sku = clean(x.sku, 64),
    description = cleanTitle(x.description,sku);
  requireThat(
    typeof x.ahs === "boolean" && typeof x.taxable === "boolean",
    "Choose taxability for each line",
  );
  requireThat(
    (unitOf(x)==='foot'?Math.round(x.qty*100)/100===x.qty:Number.isInteger(x.qty)) && x.qty > 0 && x.qty <= 999,
    "Check quantity",
  );
  for (const n of [x.unitCost, x.unitPrice])
    requireThat(
      Number.isSafeInteger(n) && n >= 0 && Number.isSafeInteger(n * Math.round(x.qty*100)),
      "Check prices",
    );
  requireThat(
    !x.ahs || (!x.unitPrice && !x.unitCost),
    "AHS cost and price must be zero",
  );
  return {
    name: (x.ahs ? "American Home Shield · " : "") + description,
    description,
    kind: "materials",
    unit_cost: x.unitCost,
    unit_price: x.unitPrice,
    quantity: x.qty,
    taxable: x.taxable,
  };
}
const sig = (x) =>
  JSON.stringify([
    x.name,
    x.description,
    x.kind,
    x.quantity,
    x.unit_price,
    x.unit_cost,
    x.taxable,
  ]);
async function digest(value) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(value)),
  );
  return [...new Uint8Array(bytes)]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
export async function pilot(req, c, send = fetch) {
  const headers = {
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "https://parts.invalid",
    "Access-Control-Allow-Headers":
      "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  const reply = (data, status = 200) =>
    Response.json(data, { headers, status });
  if (req.method === "OPTIONS") return reply({});
  const auth = req.headers.get("Authorization") || "";
  if (req.method !== "POST" || !/^Bearer [^ ]+$/i.test(auth))
    return reply({}, 401);
  const event = {
    request: crypto.randomUUID(),
    op: "check",
    result: "blocked",
    http: null,
  };
  const start = Date.now();
  const gate = async (params,procedure="parts_pilot_gate") => {
    const r = await send(c.url + "/rest/v1/rpc/"+procedure, {
      method: "POST",
      headers: {
        apikey: c.service,
        Authorization: "Bearer " + c.service,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p: { ...params, actor: c.admin } }),
      signal: AbortSignal.timeout(6000),
      redirect: "error",
    });
    requireThat(
      r.ok,
      "Submission lock unavailable. Do not retry a submission.",
    );
    return r.json();
  };
  let reserved = false,
    ids = [],
    ticket = null;
  try {
    requireThat(c.admin && c.key && c.pub && c.service, "Estimate service is not configured");
    const u = await send(c.url + "/auth/v1/user", {
      headers: { apikey: c.pub, Authorization: auth },
      signal: AbortSignal.timeout(6000),
      redirect: "error",
    });
    requireThat(u.ok, "Sign in again");
    const who = await u.json();
    requireThat(
      who.id === c.admin && !who.is_anonymous,
      "Administrator required",
    );
    const membership = await send(c.url + "/rest/v1/rpc/parts_live", {
      method:"POST", headers:{apikey:c.pub,Authorization:auth,"Content-Type":"application/json"},
      body:JSON.stringify({p:{op:"read"}}),redirect:"error",signal:AbortSignal.timeout(8000)
    });
    requireThat(membership.ok && (await membership.json()).role==="admin","Administrator required");
    const body = await req.json();
    if(["priceReview","priceSave"].includes(body.op))return reply(await bookAction(body,c,send,gate));
    requireThat(
      ["review", "submit"].includes(body.op) &&
        body.kind === "estimates" &&
        typeof body.number==="string" && /^[A-Za-z0-9_-]{1,50}$/.test(body.number) &&
        id(body.id) &&
        id(body.option) &&
        id(body.company),
      "Select a valid estimate and option",
    );
    event.op = body.op;
    if (body.op === "submit")
      requireThat(
        body.confirmed === true &&
          typeof body.ticket === "string" &&
          /^[a-f0-9-]{36}$/.test(body.ticket),
        "Review and confirm first",
      );
    requireThat(
      Array.isArray(body.items) &&
        body.items.length > 0 &&
        body.items.length <= 50,
      "Check cart",
    );
    const lines = body.items.map(material);
    for (const key of ["unit_price", "unit_cost"])
      requireThat(
        Number.isSafeInteger(
          lines.reduce((s, l) => s + Math.round(Math.round(l.quantity*100)*l[key]/100), 0),
        ),
        "Check totals",
      );
    const base = "https://api.housecallpro.com";
    const hcpHeaders = {
      Authorization: "Token " + c.key,
      Accept: "application/json",
    };
    const get = async (path) => {
      const r = await send(base + path, {
        method: "GET",
        headers: hcpHeaders,
        signal: AbortSignal.timeout(6500),
        redirect: "error",
      });
      requireThat(r.status === 200, ({401:"Housecall Pro authentication failed. Contact the office.",403:"No access to this Housecall Pro record.",404:"Record not found. Check the estimate number or option.",429:"Housecall Pro is busy. Try again later."})[r.status] || "Unable to reach Housecall Pro. Check your connection.");
      return r.json();
    };
    const co = await get("/company");
    requireThat(co.id === body.company, "Company mismatch");
    const path = "/estimates/" + body.id;
    const estimate = await get(path);
    const customer = estimate.customer;
    requireThat(
      estimate.company_id === co.id &&
        estimate.id === body.id &&
        String(estimate.estimate_number??"").trim() === body.number &&
        id(customer?.id) &&
        (!customer.company_id || customer.company_id === co.id),
      "The company or estimate number changed. Search again.",
    );
    const opt = estimate.options?.find((o) => o.id === body.option);
    requireThat(
      opt && normalize(opt.name) && opt.name === body.optionName,
      "Check the option and select it again",
    );
    const open = ["open", "needs scheduling", "scheduled", "in progress"];
    requireThat(
      open.includes(normalize(opt.status)) &&
        open.includes(normalize(estimate.work_status)) &&
        !normalize(opt.approval_status) &&
        !estimate.locked_at &&
        !estimate.deleted_at &&
        !estimate.canceled_at,
      "Only open, undecided options are allowed",
    );
    const address = ["street", "street_line_2", "city", "state", "zip"]
      .map((k) => estimate.address?.[k])
      .filter(Boolean)
      .join(", ");
    const target = {
      company: co.id,
      estimate: estimate.id,
      option: opt.id,
      customer: customer.id,
      address,
      number: body.number,
      name: opt.name,
      optionNumber: String(opt.option_number ?? ""),
      updated: estimate.updated_at,
      status: opt.status,
    };
    const standard=body.items.filter(x=>!x.ahs)
    let found=[]
    try{if(standard.length)({found}=await catalog(get,standard.map(x=>x.sku)))}catch(e){throw new Stop(e.name==="BookError"?e.message:"Price Book lookup failed. Nothing submitted.")}
    let catalogIndex=0
    lines.forEach((line,i)=>{
      if(body.items[i].ahs){
        if(unitOf(body.items[i])==='foot')line.description+=' · per foot'
        return
      }
      const entry=found[catalogIndex++],sku=body.items[i].sku.trim()
      requireThat(entry,"No Price Book match for "+sku+". Reopen this part to choose its category.")
      requireThat(bookUnit(entry)===unitOf(body.items[i]),"Unit mismatch for "+sku+". Review the Price Book unit before submitting.")
      if(unitOf(body.items[i])==="foot")line.description+=" · per foot"
      line.service_item_id=entry.uuid
      line.service_item_type="pricebook_material"
    })
    const route = path + "/options/" + opt.id + "/line_items";
    const snapshot = async () => {
      const page = await get(route + "?page=1&page_size=50");
      const rows = page.line_items;
      requireThat(page.page === 1 && Array.isArray(rows) &&
        rows.length === page.total_items && rows.length <= 50 &&
        rows.every(l => id(l?.id)) && new Set(rows.map(l => l.id)).size === rows.length,
        "Housecall Pro did not return a complete list of lines. No update sent.");
      return rows;
    };
    const prior = await snapshot();
    requireThat(prior.length || opt.total_amount === 0,
      "This option has a balance but no verifiable lines. Check it in Housecall Pro.");
    requireThat(!prior.length || body.preserve === true,
      "This option already has lines. Update HQ to review them before adding parts.");
    requireThat(prior.length + lines.length <= 50, "Too many lines for one verified update.");
    // Existing items are addressed by their HCP IDs. Never invent defaults.
    const {keep,original,existing,signature} = prepareLines(prior);
    const lock = {number: body.number,
      company: co.id, estimate: estimate.id, option: opt.id,
      fingerprint: await digest([target, lines, original, opt.total_amount,body.items.map(x=>[x.sku,unitOf(x)])]),
    };
    if (body.op === "review") {
      const r = await gate({ ...lock, op: "review" });
      requireThat(
        r.ok,
        "Another submission is pending or unverified. Check the selected estimate before continuing.",
      );
      event.result = "review";
      return reply({ ticket: r.ticket, target, lines:lines.map((line,i)=>({...line,partNumber:body.items[i].sku,standalone:body.items[i].ahs})), existing });
    }
    ticket = body.ticket;
    const r = await gate({ ...lock, op: "reserve", ticket });
    requireThat(
      r.ok,
      "Already submitted, expired or changed. Check HCP first.",
    );
    reserved = true;
    requireThat(signature(await snapshot()) === original);
    const response = await send(base + route + "/bulk_update", {
      method: "PUT",
      headers: { ...hcpHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ line_items: [...keep,...lines] }),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    event.http = response.status;
    requireThat(response.status === 200);
    const previous = new Set(prior.map(l=>l.id));
    // The bulk response can omit the new IDs. Compare against a new GET.
    const after=await snapshot();
    const added = after.filter(l=>!isTax(l) && !previous.has(l.id));
    ids = added.map(l=>l.id);
    requireThat(ids.length === lines.length && ids.every(id) && new Set(ids).size === ids.length);
    const linkedSig=l=>JSON.stringify([sig({...l,quantity:Number(l.quantity)}),l.service_item_id])
    const expected = JSON.stringify(lines.map(linkedSig).sort());
    requireThat(JSON.stringify(added.map(linkedSig).sort()) === expected);

    // Tax is a calculated result. Verify its presence, but allow a new
    // amount and row ID. All non-tax lines must match exactly.
    const taxes=after.filter(isTax);
    const beforeTaxes=prior.filter(isTax);
    const current=after.filter(l=>!isTax(l));
    requireThat((!beforeTaxes.length || taxes.length===beforeTaxes.length) &&
      taxes.every(l=>Number.isSafeInteger(l.amount)) &&
      current.length === keep.length + lines.length &&
      signature(current.filter(l=>previous.has(l.id))) === signature(prior.filter(l=>!isTax(l))) &&
      JSON.stringify(current.filter(l=>ids.includes(l.id)).map(linkedSig).sort()) === expected);

    requireThat(
      (
        await gate({
          op: "finish",
          state: "verified",
          ticket,
          ids,
          status: event.http,
        })
      ).ok,
    );
    event.result = "verified";
    return reply({ verified: true, ticket, count: ids.length });
  } catch (e) {
    if (reserved) {
      event.result = "uncertain";
      try {
        await gate({
          op: "finish",
          state: "uncertain",
          ticket,
          ids,
          status: event.http,
        });
      } catch {
        /* Pending stays locked */
      }
      return reply({
        error:
          "Submission locked. Check the selected estimate in Housecall Pro. Do not resend.",
        locked: true,
        ticket,
      });
    }
    return reply({
      error:
        e instanceof Stop
          ? e.message
          : "Connection or verification failed. Check Housecall Pro before retrying.",
    });
  } finally {
    console.info(JSON.stringify({ ...event, ms: Date.now() - start }));
  }
}

const isTax = line => normalize(line.kind) === "tax";
export function prepareLines(prior){
    const editable = prior.filter(l=>!isTax(l));
    const keep = editable.map((l,index) => {
      const check = (ok,field) => requireThat(ok,
        "Existing line " + (index + 1) + " has an unsupported " + field + ". No update sent.");
      function numeric(raw,field,cents) {
        const n = typeof raw === "string" && /^-?\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : raw;
        check(cents ? Number.isSafeInteger(n) : Number.isFinite(n) && n > 0,field);
        return n;
      }
      check(typeof l.name === "string" && l.name.trim(),"name");
      const kind = normalize(l.kind).replace(/[_-]+/g, " ").replace(/ +/g," ");
      const known = ["labor","materials","fixed discount","percent discount","fixed gratuity"];
      const label = /^[A-Za-z _-]{1,40}$/.test(l.kind || "") ? l.kind : "missing or unrecognized";
      requireThat(known.includes(kind), "Line " + (index+1) + " has an unsupported Housecall Pro type (" + label + "). No update sent.");
      const item = {id:l.id,name:l.name,kind,
        quantity:numeric(l.quantity,"quantity",false),
        unit_price:numeric(l.unit_price,"unit price",true)};
      if(l.description != null) {
        check(typeof l.description === "string","description");
        item.description=l.description;
      }
      if(l.unit_cost != null) item.unit_cost=numeric(l.unit_cost,"cost",true);
      if(l.taxable != null) {
        check(typeof l.taxable === "boolean","tax setting");
        item.taxable=l.taxable;
      }
      // Existing lines retain their HCP line ID. Do not issue a price book
      // reassignment for response-only reference types. Check the original
      // link on review, immediately before writing and during readback.
      if(l.service_item_id&&l.service_item_type==="Pricebook::Material"){
        check(id(l.service_item_id),"service reference");
        item.service_item_id=l.service_item_id;
        item.service_item_type="pricebook_material";
      }
      if(l.service_item_id && ["market_place","organizational","pricebook_material"].includes(l.service_item_type)) {
        check(id(l.service_item_id),"service reference");
        item.service_item_id=l.service_item_id;
        item.service_item_type=l.service_item_type;
      }
      return item;
    });
    const signature = rows => JSON.stringify(rows.map(l => [l.id,sig({...l,quantity:Number(l.quantity),kind:normalize(l.kind).replace(/[_-]+/g," ").replace(/ +/g," ")}),l.service_item_id,l.service_item_type,l.amount,l.unit_of_measure,l.order_index]));
    const original = signature(prior);
    const existing = keep.map(({name,quantity,unit_price,kind},i) => {
      if(kind !== "percent discount") return {name,quantity,unit_price,kind};
      // The installed client formats every preview price as currency.
      // Show the current extended amount, never interpret a rate as cents.
      const amount = editable[i].amount;
      requireThat(Number.isSafeInteger(amount),"Line " + (i+1) + " is a percentage discount without a verified current amount. No update sent.");
      return {name,quantity:1,unit_price:amount,kind:"percent discount · current amount only. Housecall Pro may recalculate this when parts are added."};
    });

    for (const row of prior.filter(isTax)) {
      requireThat(Number.isSafeInteger(row.amount),"Cannot verify the current Housecall Pro tax amount. No update sent.");
      existing.push({name:row.name || "Tax",quantity:1,unit_price:row.amount,
        kind:"current tax · Housecall Pro calculates tax separately"});
    }
    return {keep,original,existing,signature};
}

async function bookAction(body,c,send,requestGate){
 let started=false
 try{
  const sku=clean(body.sku,64).toUpperCase(),name=cleanTitle(body.name,sku)
  const {price,cost}=body,unit=unitOf(body)
  requireThat(body.ahs===false && [price,cost].every(n=>Number.isInteger(n)&&n>=0&&n<=2147483647)&&price+cost>0,"Enter standard prices. Warranty prices cannot change the Price Book.")
  const root="https://api.housecallpro.com",headers={Authorization:"Token "+c.key,Accept:"application/json"}
  const get=async path=>{
   const r=await send(root+path,{method:"GET",headers,redirect:"error",signal:AbortSignal.timeout(9000)})
   requireThat(r.ok,"Price Book lookup failed. Check account access and try later.")
   return r.json()
  }
  const company=(await get("/company")).id
  requireThat(id(company),"Company not verified")
  const {cats,found:[old]}=await catalog(get,[sku])
  const category=old?cats.find(k=>k.id===old.material_category_uuid):null
  requireThat(!old||category,"Cannot verify the existing category.")
  const current=old?{unit:old.unit_of_measure||"Unspecified",id:old.uuid,name:old.name,category:category.name,price:old.price,cost:old.cost}:null
  if(old&&body.unit===undefined&&bookUnit(old)!=="each")throw new Stop("Update Parts to review the unit first.")
  const changes={cost,price}
  if(old&&bookUnit(old)!==unit)changes.unit_of_measure=unit
  const data=old?changes:{name,description:name,part_number:sku,unit_of_measure:unit,...changes}
  const fingerprint=await digest([company,sku,name,current,old?.updated_at,cats,changes,unit])
  const gate=(op)=>requestGate({op,sku,company,fingerprint,ticket:body.ticket},"parts_price_gate")
  if(body.op==="priceReview"){
    if(old&&old.price===price&&old.cost===cost&&bookUnit(old)===unit)return {same:true,current}
    const r=await gate("review")
    requireThat(r.ok,"Previous save unverified. Check the Price Book before continuing.")
    return {ticket:r.ticket,current,newName:name,cats:old?[]:cats}
  }
  requireThat(body.confirmed===true&&typeof body.ticket==="string"&&body.ticket.length===36,"Review before saving.")
  const cat=old?category.id:body.category
  requireThat(cats.some(k=>k.id===cat),"Choose a category.")
  requireThat((await gate("reserve")).ok,"Price Book changed or review expired. Review again.")
  started=true
  if(!old)data.material_category_uuid=cat
  const url=root+"/api/price_book/materials"+(old?"/"+old.uuid:"?material_category_uuid="+encodeURIComponent(cat))
  const result=await send(url,{method:old?"PUT":"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(data),redirect:"error",signal:AbortSignal.timeout(12000)})
  requireThat(result.ok)
  const saved=await result.json()
  requireThat(id(saved.uuid)&&(!old||saved.uuid===old.uuid))
  const rows=(await categoryRows(get,cat)).filter(x=>normalize(x.part_number)===normalize(sku))
  requireThat(rows.length===1&&rows[0].uuid===saved.uuid&&rows[0].name===(old?.name??name)&&rows[0].price===price&&rows[0].cost===cost&&bookUnit(rows[0])===unit)
  requireThat((await gate("finish")).ok)
  return {verified:true,created:!old}
 }catch(e){
  return {error:started?"Save not verified. Check Housecall Pro before retrying. Further saves for this part are locked.":e instanceof Stop||e.name==="BookError"?e.message:"Cannot verify the Price Book. Nothing saved."}
 }
}
