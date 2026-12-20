function partView(part, editingLine = null, draft = null) {
  cachePart(part)
  const locations = data.stock.filter((x) => x.sku === part.sku && visibleStock(x));
  const onHand=locations.reduce((n,x)=>n+x.qty,0);
  paint(
    "<h2>" +
      esc(part.description) +
      "</h2><small>" +
      esc(part.sku) +
      "</small><article><b class='" + (onHand?"availableStock":"noStock") + "'>" +
      (locations.length
        ? (onHand?"In stock · "+onHand:"Out of stock")
        : "No inventory match") +
      "</b>" +
      locations
        .map((x) => "<p>" + esc(x.location) + " · " + x.qty + " on hand</p>")
        .join("") +
      "<a id='supplier'></a><small>Opens inside Parts. Check your account price, then return to enter cost and retail.</small></article>" +
      (cart ? destination(cart.target) : "") +
      '<form id="addLine"><label>Material type<select id="type"><option value="standard">Standard</option><option value="ahs">American Home Shield</option></select></label><label>How is this material sold?<select id="measure"><option value="each">Each</option><option value="foot">Per foot</option></select></label><div id="rates"><label>Our cost per part ($)<input id="unitCost" inputmode="decimal" autocomplete="off" placeholder="0.00" required></label><label>Retail per part ($)<input id="unitPrice" inputmode="decimal" autocomplete="off" placeholder="0.00" required></label></div><label>Quantity<input type="number" id="units" min="1" max="999" value="1" required></label><p id="price" role="status"></p><button class="primary">Add to Cart</button></form>',
  );

  if(!editingLine)chipHint(sheet.querySelector("h2 + small"),part);supplierLink($("supplier"), part.sku);if(!editingLine){const link=button($("supplier").parentElement,"Catalog & requests",()=>hqOpen(()=>hqPart(part)));link.type="button"}
if(!editingLine&&canCreate()){
 const manage=document.createElement('button')
 manage.type='button'
 manage.textContent=locations.length?'Manage stock by location':'＋ Add to inventory'
 manage.onclick=()=>{if(locations.length)stockLocations(part);else{closeSheet();stockForm(null,part.sku,part.description)}}
 $("supplier").parentElement.append(manage)
}
  if (draft) {
    $("type").value = draft.ahs ? "ahs" : "standard";
    $("units").value = draft.qty;
    if (!draft.ahs) {
      $("unitCost").value = (draft.unitCost / 100).toFixed(2);
      $("unitPrice").value = (draft.unitPrice / 100).toFixed(2);
    }
  }
  if (editingLine) {
    $("type").value = part.ahs ? "ahs" : "standard";
    $("units").value = part.qty;
    if (!part.ahs) {
      $("unitCost").value = (part.unitCost / 100).toFixed(2);
      $("unitPrice").value = (part.unitPrice / 100).toFixed(2);
    }
    $("addLine").querySelector("button").textContent = "Save changes";
  }
  if (!editingLine) {
    const form = $("addLine");
    const cartButton = form.querySelector("button");
    cartButton.className = "";
    cartButton.style.width = "100%";
    cartButton.insertAdjacentHTML(
      "afterend",
      '<button type="submit" id="directEstimate" class="primary">Add to Estimate</button><button type="submit" id="directJob" style="width:100%">Use on job</button><small>Direct actions skip the cart. Confirm materials before changing an open estimate. Job history saves in Parts only.</small>',
    );
  }
  const unitField=$('measure')
  unitField.value=(draft?.unit||part.unit)==='foot'?'foot':'each'
  const price = () => {
    const unit=unitField.value,foot=unit==='foot'
    $('unitCost').parentElement.firstChild.textContent=foot?'Our cost per foot ($)':'Our cost per item ($)'
    $('unitPrice').parentElement.firstChild.textContent=foot?'Retail per foot ($)':'Retail per item ($)'
    $('units').parentElement.firstChild.textContent=foot?'Length in feet':'Quantity (each)'
    $('units').min=foot?'0.01':'1'
    $('units').step=foot?'0.01':'1'
    $('units').inputMode=foot?'decimal':'numeric'
    const ahs = $("type").value === "ahs";
    $("rates").hidden = ahs;
    for (const key of ["unitCost", "unitPrice"]) {
      const field = $(key);
      field.disabled = ahs;
      field.setCustomValidity(
        ahs || !field.value || centsOf(field.value) !== null
          ? ""
          : "Enter a nonnegative dollar amount with up to two decimal places.",
      );
    }
    const unitCost = ahs ? 0 : centsOf($("unitCost").value);
    const unitPrice = ahs ? 0 : centsOf($("unitPrice").value);
    const qty = Number($("units").value);
    const valid =
      unitCost !== null &&
      unitPrice !== null &&
      (foot?Math.round(qty*100)/100===qty:Number.isSafeInteger(qty)) &&
      qty >= (foot?0.01:1) &&
      qty <= 999 &&
      Number.isSafeInteger(lineCents(unitCost,qty)) &&
      Number.isSafeInteger(lineCents(unitPrice,qty));
    $("price").innerHTML = valid
      ? amounts({ unitCost, unitPrice, qty, unit }) +
        (unitPrice < unitCost ? "<br>Check pricing. Retail is below cost." : "")
      : "Check prices and quantity for the selected unit.";
    return valid ? { unitCost, unitPrice, qty, ahs, unit } : null;
  };
  unitField.onchange=price;
  attachBook(part);
  $("type").onchange = price;
  $("addLine").oninput = price;
  price();
  $("addLine").onsubmit = (e) => {
    e.preventDefault();
    const values = price();
    if (!values) return;
    const { ahs } = values;
    const item = {
      sku: part.sku,model:part.model||'',
      description: part.description,
      ...values,
      name:
        (ahs ? "American Home Shield · " : "") +
        part.sku +
        " · " +
        part.description,
    };
    if (editingLine && cart?.items.includes(editingLine)) {
      Object.assign(editingLine, item);
      showCart();
      return;
    }
    if (e.submitter?.id === "directEstimate")
      return pickEstimate({ ...item, direct: true });
    if (e.submitter?.id === "directJob")
      return askNumber({ ...item, direct: true }, "jobs");
    if (cart) addItem(item, cart.target);
    else choose(item);
  };
  partSteps(part,editingLine);
}
function choose(item) {
  paint(
    "<h2>Where does this part go?</h2><p>" +
      esc(item.name) +
      '</p><div class="bubbles"><button class="bubble" id="job">Job</button><button class="bubble" id="estimate">Estimate</button></div>',
  );
  action("job", () => askNumber(item, "jobs"));
  action("estimate", () => pickEstimate(item));
}
function pickEstimate(item) {
  paint(
    "<small>"+esc(item.sku)+" · "+esc(item.description)+"</small><div id='estimatePicker'></div><button id='change' class='link'>Change destination type</button>",
  );
  if (item.direct) $("change").textContent = "Back to part";
  action("change", () =>
    item.direct ? partView(item, null, item) : choose(item),
  );
  load({ op: "company" }, $("estimatePicker"), (c) => {
    company = c;
    search(item);

  });
}
function askNumber(item, kind) {
  if(kind==="estimates")return pickEstimate(item);
  const est = kind === "estimates";
  paint(
    "<p>" +
      esc(item.name) +
      '</p><form id="numberForm"><label>' +
      (est ? "Estimate number" : "Job / invoice number") +
      '<input id="number" maxlength="50" required autocomplete="off"></label><button class="primary">Find ' +
      (est ? "estimate" : "job") +
      '</button></form><button class="link" id="change">Change destination type</button><div id="matchesCart" role="status"></div>',
  );
  if (item.direct) $("change").textContent = "Back to part";
  action("change", () =>
    item.direct ? partView(item, null, item) : choose(item),
  );
  $("numberForm").onsubmit = async (e) => {
    e.preventDefault();
    const number = $("number").value.trim().replace(/^#/, "");
    const root = $("matchesCart");
    const ticket = ++sequence;
    root.textContent = "Checking Housecall Pro…";
    const call = async (body, success) => {
      const current = ++sequence;
      root.textContent = "Looking up records…";
      try {
        const { data: r, error } = await sb.functions.invoke(
          "parts-estimates",
          { body },
        );
        if (current !== sequence) return;
        if (error || !r) throw Error();
        if (r.error) {
          root.textContent = r.error;
          return;
        }
        root.replaceChildren();
        cacheLookup(body,r);success(r);
      } catch {
        if (current === sequence)
          root.textContent = "Lookup failed. Check the connection and retry.";
      }
    };
    const pick = (label, fn) => {
      const b = document.createElement("button");
      b.className = "item";
      b.textContent = label;
      b.onclick = fn;
      root.append(b);
      return b;
    };
    const find = (company, id) =>
      call({ op: "lookup", company, kind, number, id }, (r) => {
        root.textContent = r.rows.length
          ? "Choose the correct record."
          : "No exact match in the records checked.";
        for (const row of r.rows)
          pick(
            "#" +
              row.number +
              " · " +
              row.name +
              " · " +
              row.address +
              " · " +
              row.status,
            () => {
              if (!est) return confirmItem(item, { ...row, kind, company });
              call({ op: "estimate", id: row.id, company }, (d) => {
                if (d.number !== number || d.id !== row.id) {
                  root.textContent = "Estimate changed. Search again.";
                  return;
                }
                root.innerHTML =
                  destination({ ...d, kind }) +
                  '<h2>Choose an option</h2><div class="bubbles"></div>';
                if (!d.options.length) root.append("No options available.");
                d.options.forEach((o, i) => {
                  const b = document.createElement("button");
                  b.className = "bubble";
                  b.innerHTML =
                    "<b>Option " +
                    esc(o.number || i + 1) +
                    "</b><span>" +
                    esc(o.name || "Unnamed option") +
                    "</span><small>" +
                    esc(o.status) +
                    "</small>";
                  b.onclick = () =>
                    confirmItem(item, {
                      ...d,
                      kind,
                      company,
                      option: { ...o, number: o.number || String(i + 1) },
                    });
                  root.querySelector(".bubbles").append(b);
                });
              });
            },
          );
        if (r.more)
          root.insertAdjacentHTML(
            "beforeend",
            "<small>Only recent records checked. Older results may exist.</small>",
          );
        const f = document.createElement("form");
        f.innerHTML =
          '<label>Filter by customer or address<input required minlength="2" maxlength="100"></label><button>Find customer</button>';
        root.append(f);
        f.onsubmit = (e) => {
          e.preventDefault();
          const q = f.querySelector("input").value.trim();
          const customers = (page) =>
            call({ op: "customers", company, q, page }, (c) => {
              if (!c.rows.length)
                root.textContent =
                  "No customers found. Try again with the number above.";
              for (const x of c.rows)
                pick(x.name + " · " + x.address, () => find(company, x.id));
              if (page > 1) pick("Previous", () => customers(page - 1));
              if (page < c.pages) pick("Next", () => customers(page + 1));
            });
          customers(1);
        };
      });
    if (ticket === sequence) await call({ op: "company" }, (c) => find(c.id));
  };
  $("number").oninput = () => {
    sequence++;
    $("matchesCart").replaceChildren();
  };
}
function confirmItem(item, d) {
  if(d.kind==='jobs'&&(!item.symptom||item.useJob!==d.id))return jobSymptom(item,d,()=>confirmItem(item,d))
  if (item.direct) return directReview({ target: d, items: [item] });
  paint(
    "<h2>Start cart</h2>" +
      destination(d) +
      "<p>" +
      item.qty +
      " × " +
      esc(item.name) +
      "</p>" +
      "<p>" +
      amounts(item) +
      "</p>" +
      '<button id="start" class="primary">Start cart here</button><button class="link" id="other">Choose again</button>',
  );
  action("start", () => addItem(item, d));
  action("other", () => choose(item));
}
function addItem(item, target) {
  if(target.kind==='jobs'&&(!item.symptom||item.useJob!==target.id))return jobSymptom(item,target,()=>addItem(item,target),()=>partView(item,null,item))
  if (!cart) cart = { target, items: [] };
  if (cart.target !== target) return;
  const existing = cart.items.find(
    (x) =>
      x.sku === item.sku && x.model===item.model && x.outcome===item.outcome && x.symptom?.toLowerCase()===item.symptom?.toLowerCase() &&
      x.description === item.description &&
      x.unit === item.unit && x.ahs === item.ahs &&
      x.unitCost === item.unitCost &&
      x.unitPrice === item.unitPrice &&
      x.qty + item.qty <= 999,
  );
  if (existing) existing.qty = Math.round((existing.qty+item.qty)*100)/100;
  else cart.items.push(item);
  showCart();
}
function showCart() {
  if (!cart) {
    paint("<h2>Cart is empty</h2><p>Select an inventory part to start.</p>");
    return;
  }
  const count = cart.items.length;
  $("cart").textContent = "Cart (" + count + ")";
  paint(
    "<h2>Cart · " +
      count +
      (count===1?" line</h2>":" lines</h2>") +
      destination(cart.target) +
      cart.items
        .map(
          (x, i) =>
            "<article><strong>" +
            x.qty +
            " × " +
            esc(x.name) +
            "</strong><small>" +
            amounts(x) + (x.symptom?"<br>"+esc([x.model,x.symptom,outcomes[x.outcome]].filter(Boolean).join(" · ")):"") +
            '</small><button class="link" data-editline="' +
            i +
            '">Edit</button><button class="link" data-remove="' +
            i +
            '">Remove</button></article>',
        )
        .join("") +
      "<article><strong>Retail subtotal " +
      dollars(cart.items.reduce((s, x) => s + lineCents(x.unitPrice,x.qty), 0)) +
      "</strong><p>Total cost " +
      dollars(cart.items.reduce((s, x) => s + lineCents(x.unitCost,x.qty), 0)) +
      "</p></article>" +
      '<p class="note">Cart only. To send to the selected estimate, choose tax treatment and tap Add to Estimate, then confirm. Stock stays unchanged.</p><button class="primary" id="more">Keep adding parts</button>',
  );
  sheet.querySelectorAll("[data-editline]").forEach(
    (b) =>
      (b.onclick = () => {
        const x = cart.items[Number(b.dataset.editline)];
        partView(x, x);
      }),
  );
  sheet.querySelectorAll("[data-remove]").forEach(
    (b) =>
      (b.onclick = () => {
        cart.items.splice(Number(b.dataset.remove), 1);
        if (!cart.items.length) clearCart();
        else showCart();
      }),
  );
  if(cart.target.kind==='jobs'){
    sheet.querySelector('.note').remove()
    sheet.querySelectorAll('[data-editline]').forEach((b,i)=>{
     const line=cart.items[i]
     b.after(button(sheet,'Edit symptom',()=>jobSymptom(line,cart.target,showCart,showCart)))
     b.nextSibling.className='link'
    })
    jobActions(cart)
  }else offerPilot();
  action("more", () => {
    closeSheet();
    resetFilters();
    $("stock").click();
    $("search").focus();
  });
}
action("cart", showCart);
