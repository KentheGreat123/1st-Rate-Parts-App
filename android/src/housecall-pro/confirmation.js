const validEstimateNumber = value => /^[A-Za-z0-9_-]{1,50}$/.test(String(value??""))
let sending = false;
function directReview(order) {
  const {
    target,
    items: [item],
  } = order;
  const eligible =
    target.kind === "estimates" && validEstimateNumber(target.number);
  paint(
    "<h2>" +
      (target.kind==="jobs"?"Review job use":eligible ? "Review one part" : "Read-only review") +
      "</h2>" +
      destination(target) +
      "<article><strong>" +
      item.qty +
      " × " +
      esc(item.name) +
      "</strong><p>" +
      amounts(item) +
      "</p><small>Your cart is unchanged.</small></article>" +
      (target.kind==="jobs"?"<p>"+esc([item.model,item.symptom,outcomes[item.outcome]].filter(Boolean).join(" · "))+"</p>":eligible
        ? ""
        : "<p>This record cannot be changed. Select a valid estimate.</p>") +
      '<button id="more" class="link">Choose another record</button><button id="editDirect" class="link">Edit part</button>',
  );
  action("more", () =>
    target.kind === "jobs" ? askNumber(item, "jobs") : pickEstimate(item),
  );
  action("editDirect", () => partView(item, null, item));
  if(target.kind==='jobs'){
   button(sheet,'Edit symptom',()=>jobSymptom(item,target,()=>directReview(order),()=>directReview(order))).className='link'
   jobActions(order,true)
  }else offerPilot(order, true);
}
function offerPilot(order = cart, direct = false) {
  if (
    order.target.kind !== "estimates" ||
    !validEstimateNumber(order.target.number)
  )
    return;
  const number = String(order.target.number);
  const wrap = document.createElement("article");
  wrap.innerHTML =
    '<strong>Estimate '+esc(number)+'</strong><p>Check the existing lines and confirm your new materials on the next screen.</p><form id="taxForm">' +
    order.items
      .map(
        (x, i) =>
          "<label>" +
          esc(x.name) +
          '<select id="tax' +
          i +
          '" required><option value="">Choose tax treatment</option><option value="yes">Taxable</option><option value="no">Non-taxable</option></select></label>',
      )
      .join("") +
    '<button class="primary" id="reviewPilot">Add to Estimate</button></form><div id="pilotError" role="status"></div>';
  $("more").before(wrap);
  simpleWalk($("taxForm"));
  const notice = $("pilotError");
  const review = $("reviewPilot");
  function blocked(reason) {
    const saved = document.createDocumentFragment();
    while (sheet.firstChild) saved.append(sheet.firstChild);
    paint('<h2>Nothing added to estimate '+esc(number)+'</h2><article role="alert" style="border-left:5px solid #dc8628"><strong>Option check failed</strong><p id="why"></p></article><button class="primary" id="backCheck">Back to review</button>');
    $("why").textContent = reason;
    $("backCheck").onclick = () => {
      sheet.replaceChildren(saved);
      sheet.scrollTop = 0;
      review.focus();
    };
  }

  $("taxForm").onsubmit = async (e) => {
    e.preventDefault();
    const target = order.target;
    const payload = {
      kind: target.kind,
      company: target.company,
      id: target.id,
      option: target.option.id,
      preserve: true,
      optionName: target.option.name,
      number: String(target.number),
      items: order.items.map((x, i) => ({
        sku: x.sku,
        description: materialTitle(x.description,x.sku),
        qty: x.qty, unit:x.unit,
        unitCost: x.unitCost,
        unitPrice: x.unitPrice,
        ahs: x.ahs,
        taxable: $("tax" + i).value === "yes",
      })),
    };
    const ticket = ++sequence,
      form = e.target;
    const controls = [...sheet.querySelectorAll("select,button")];
    controls.forEach((b) => (b.disabled = true));
    review.textContent = "Checking estimate " + number + "…";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const { data: r, error } = await sb.functions.invoke("parts-pilot", {
        body: { op: "review", ...payload }, signal: controller.signal,
      });
      if (ticket !== sequence || !form.isConnected) return;
      if (error || !r) {
        const status = error?.context?.status;
        return blocked(status === 401 || status === 403 ? "Sign in again with the authorized administrator account." : "Could not reach the estimate service. Check your connection." + (status ? " HTTP " + status : ""));
      }
      if (r.error) return blocked(r.error);
      if (r.target?.address !== target.address) return blocked("The service address changed. Look up the estimate again.");
      if (
        !r.ticket ||
        r.target.estimate !== target.id ||
        r.target.option !== target.option.id ||
        r.target.number !== number ||
        r.target.address !== target.address ||
        r.lines.length !== payload.items.length
      )
        throw Error();
      finalReview(payload, r, order, direct);
    } catch {
      if (ticket === sequence && form.isConnected)
        blocked(controller.signal.aborted ? "The check timed out. Check your connection and try again." : "Could not verify the estimate or option. Look up the estimate again.");
    } finally {
      clearTimeout(timer);
      review.textContent = "Add to Estimate";
      controls.forEach((b) => (b.disabled = false));
    }
  };
}
function materialTitle(description,sku){
 const text=description.trim(),id=sku.trim().toUpperCase()
 if(!id||!text.toUpperCase().endsWith(id))return text
 const before=text.slice(0,-id.length)
 return /[ ·:–]$/.test(before)?before.replace(/[ ·:–]+$/,'')||text:text
}
function partNumberHelp(payload,r){
 const area=document.createElement('article')
 area.innerHTML='<strong>Part numbers</strong><p>The HCP Part number field is unverified. Copy the number below, open the existing material in HCP, paste into Part number and save. Do not add it again.</p>'
 payload.items.forEach((item,i)=>{
  const sku=String(item.sku)
  const b=document.createElement('button')
  b.type='button';b.style.cssText='width:100%;overflow-wrap:anywhere;margin:4px 0'
  b.textContent='Copy '+sku+' · '+(r.lines[i]?.name||'Material')
  b.onclick=async()=>{
    try{if(!window.PartsShortcut?.copyPart?.(sku))await navigator.clipboard.writeText(sku);b.textContent='Copied '+sku}
    catch{b.textContent='Enter '+sku+' in Part number'}
  }
  area.append(b)
 })
 sheet.append(area)
}
function finalReview(payload, r, order, direct) {
  const number = String(payload.number);
  if (!validEstimateNumber(number) || r.target.number!==number) return;
  const sum = (k) =>
    r.lines.reduce((total, line) => total + lineCents(line[k],line.quantity), 0);
  paint(
    "<h2>Confirm estimate " + esc(number) + "</h2>" +
      destination(order.target) +
      "<small>Confirm within five minutes. Please avoid editing this option elsewhere.</small>" +
      "<p>HCP may leave Part number blank. You can copy it after saving.</p><h3>Already on this option</h3>" +
      (r.existing?.length ? r.existing.map(l => "<article>" + esc(l.name) + "<br><small>" + l.quantity + " × " + dollars(l.unit_price) + " · " + esc(l.kind) + "</small></article>").join("") : "<p>No existing lines</p>") +
      "<h3>New materials</h3>" +
      r.lines
        .map(
          (l) =>
            "<article><strong>" +
            l.quantity +
            " × " +
            esc(l.name) + (payload.items[r.lines.indexOf(l)].unit==="foot"?" · per foot":" · each") +
            "</strong><small>" + (l.standalone?"Estimate only · Part ":"Price Book number · ") + esc(l.partNumber||payload.items[r.lines.indexOf(l)].sku) + "</small><p>Unit cost " +
            dollars(l.unit_cost) +
            " · Unit retail " +
            dollars(l.unit_price) +
            "</p><small>" +
            (l.taxable ? "Taxable" : "Non-taxable") +
            " · Line retail " +
            dollars(lineCents(l.unit_price,l.quantity)) +
            "</small></article>",
        )
        .join("") +
      "<article>New materials cost " +
      dollars(sum("unit_cost")) +
      "<p><strong>New retail before tax " +
      dollars(sum("unit_price")) +
      "</strong></p></article>" +
      "<p>Housecall Pro will receive the existing lines with their current details plus the new materials. This does not order parts or adjust stock.</p>" +
      '<p class="note">The Price Book link may leave the material’s Part number blank. Check that field in Housecall Pro after saving.</p><form id="finalForm"><label>Type '+esc(number)+' to confirm<input required autocapitalize="off" spellcheck="false" autocomplete="off" id="verifyNumber"></label><button id="sendPilot" class="primary" disabled>Confirm and add to estimate '+esc(number)+'</button></form><button id="cancelPilot" class="link">Back to cart</button><p role="status" id="sending"></p>',
  );
  if (direct) $("cancelPilot").textContent = "Back to part review";
  action("cancelPilot", direct ? () => directReview(order) : showCart);
  $("verifyNumber").oninput = () => {
    $("sendPilot").disabled = $("verifyNumber").value !== number;
  };
  $("finalForm").onsubmit = async (e) => {
    e.preventDefault();
    if (sending || $("verifyNumber").value !== number) return;
    sending = true;
    const form = e.target;
    sheet.oncancel = (e) => e.preventDefault();
    sheet.querySelectorAll("input,button").forEach((b) => (b.disabled = true));
    $("sending").textContent = "Submitting once and checking Housecall Pro…";
    let receipt;
    try {
      const { data: result, error } = await sb.functions.invoke("parts-pilot", {
        body: { ...payload, op: "submit", ticket: r.ticket, confirmed: true },
      });
      if (!error) receipt = result;
    } catch {
      /* Never automatically retry */
    } finally {
      sending = false;
      sheet.oncancel = () => {
        sequence++;
      };
    }
    if (!form.isConnected) return;
    if (receipt?.verified === true && receipt.ticket === r.ticket) {
      if (!direct) clearCart();
      paint(
        "<h2>Material added</h2><p>" +
          receipt.count +
          " material line(s) added to estimate " + esc(number) + " · " +
          esc(r.target.name) +
          "</p><small>Receipt " +
          esc(r.ticket) +
          "</small>",
      );verified("Material added");
    } else {
      paint(
        "<h2>Submission not verified</h2><p>" +
          esc(
            receipt?.error ||
              "Check the estimate in Housecall Pro. Do not submit again.",
          ) +
          "</p><small>Reference " +
          esc(r.ticket) +
          "</small>",
      );
    }
    partNumberHelp(payload,r)
  };
}
