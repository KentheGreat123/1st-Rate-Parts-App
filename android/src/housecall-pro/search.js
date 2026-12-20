function connect() {
  area.innerHTML =
    '<h2>Housecall Pro estimates</h2><div id="company" role="status"></div>';
  button(area, "Refresh connection", connect);
  load({ op: "company" }, $("company"), (c) => {
    company = c;
    $("company").innerHTML =
      "<article><strong>" +
      esc(c.name) +
      "</strong><small>Connected · Estimate browsing</small></article>";
    button($("company"), "Search this company", search).className = "primary";
  });
}
function search(item = null) {
 if(item instanceof Event)item=null
 const panel=item?$('estimatePicker'):area
 const methods={lookup:'Estimate number',customers:'Customer name or address',estimate:'Internal HCP estimate ID'}
 const answers={lookup:'',customers:'',estimate:''}
 panel.innerHTML='<form id="lookup"><section id="method"><small class="stepCount">Estimate lookup</small><h2>How do you want to search?</h2><div id="choices"></div></section><section id="query" hidden><label><span id="ask"></span><input required id="term" maxlength="100" autocomplete="off" enterkeyhint="search"></label><small id="hint"></small><button class="primary">Search</button><button type="button" class="link" id="methodBack">Back</button></section></form><div id="results" aria-live="polite"></div>'
 const form=$('lookup'),term=$('term'),results=$('results'),method=$('method'),query=$('query')
 let mode='lookup'
 function reset(stage){
  generation++
  results.replaceChildren()
  form.hidden=false;method.hidden=stage!=='method';query.hidden=stage!=='query'
  if(item){$('change').hidden=method.hidden;sheet.scrollTop=0}
 }
 function ask(key){
  mode=key;reset('query')
  $('ask').textContent=methods[key]
  term.value=answers[key]
  $('hint').textContent={lookup:'Enter the estimate number. You can continue searching older records.',customers:'Choose a customer to see their estimates.',estimate:'Use the internal ID from Housecall Pro.'}[mode]
  if(!term.value)term.focus()
 }
 form.ask=ask
 for(const [key,title] of Object.entries(methods)){
  const option=button($('choices'),title,()=>ask(key))
  option.type='button';option.className='bubble';option.dataset.method=key
 }
 $('methodBack').onclick=()=>{answers[mode]=term.value;reset('method')}
 term.oninput=()=>{answers[mode]=term.value;term.setCustomValidity('')}
 form.onsubmit=e=>{
  e.preventDefault()
  if(method.hidden===false)return
  const value=term.value.trim()
  answers[mode]=value
  let op=mode
  if(op==='estimate'&&/^#?\d+$/.test(value))op='lookup'
  const number=value.replace(/^(?:estimate\s+)?#?\s*/i,'')
  if(!value||(op==='lookup'&&!/^[A-Za-z0-9_-]{1,50}$/.test(number))){
   term.setCustomValidity('Check your search and try again.');term.reportValidity();return
  }
  form.hidden=true;term.blur()
  show(op==='lookup'?{op,kind:'estimates',number}:op==='customers'?{op,q:value}:{op,id:value},()=>ask(mode),item)
 }
 reset('method')
}

function pages(root, r, go) {
  const box = document.createElement("div");
  box.className = "row";
  root.append(box);
  if (r.page > 1) button(box, "Previous", () => go(r.page - 1));
  if (r.pages) box.append("Page " + r.page + " of " + r.pages);
  if (r.page < r.pages) button(box, "Next", () => go(r.page + 1));
}
function show(body, back, item = null) {
  if(item)sheet.scrollTop=0;
  const root = $("results"),
    reload = () => show(body, back, item);
  root.innerHTML =
    '<div class="row"></div><div id="matches" aria-live="polite"></div>';
  if (back) button(root.firstChild, "Back", back);
  button(root.firstChild, "Refresh results", reload);
  const list = $("matches");
  load(body, list, (r) => {
    if (body.op === "estimate") {
      list.innerHTML =
        "<article><strong>Estimate " +
        esc(r.number || r.id) +
        "</strong><p>" +
        esc(r.name) +
        "</p>" +
        esc(r.address) +
        "<small>" +
        esc(r.status) +
        '</small></article><h2>Choose an option</h2><div class="bubbles"></div><div id="lines"></div>';
      if (!r.options.length) list.append("No options returned.");
      const box = list.querySelector(".bubbles");
      r.options.forEach((o, n) => {
        const b = button(box, "", () => {
          for (const x of box.children)
            x.setAttribute("aria-pressed", String(x === b));
          if (item) {
            if (
              r.id !== body.id ||
              (body.expected &&
                String(r.number).trim() !== String(body.expected).trim())
            ) {
              $("lines").textContent = "The estimate changed. Search again.";
              return;
            }
            confirmItem(item, {
              ...r,
              kind: "estimates",
              company: company.id,
              option: { ...o, number: o.number || String(n + 1) },
            });
            return;
          }
          const readPage = (page) =>
            load(
              { op: "lines", id: r.id, option: o.id, page },
              $("lines"),
              (result) => {
                storePage('lines:'+r.id+':'+o.id+':'+page,'Estimate lines',r.number,o.name+' · Page '+page,{lines:result.rows.map(l=>[l.kind,l.name,l.description,l.quantity].filter(x=>x!=null).join(' · '))},result.rows.map(l=>l.name).join(' '))
                const lines = $("lines");
                lines.innerHTML =
                  "<h2>Line items</h2>" +
                  (result.rows
                    .map(
                      (l) =>
                        "<article><small>" +
                        esc(l.kind) +
                        "</small><strong>" +
                        esc(l.name) +
                        "</strong><p>" +
                        esc(l.description) +
                        "</p>Quantity · " +
                        esc(l.quantity ?? "—") +
                        "</article>",
                    )
                    .join("") || "No line items.");
                pages(lines, result, readPage);
              },
            );
          readPage(1);
        });
        b.className = "bubble";
        b.setAttribute("aria-pressed", "false");
        b.innerHTML =
          "<b>Option " +
          esc(o.number || n + 1) +
          "</b><span>" +
          esc(o.name) +
          "</span><small>" +
          esc(o.status) +
          "</small>";
      });
      return;
    }
    const customers = body.op === "customers";
    list.innerHTML = "<h2>" + (customers ? "Choose a customer" : "Choose an estimate") + "</h2>";

    if (!r.rows.length)
      list.append(
        body.op === "lookup"
          ? r.more ? "No match in this group." : "Estimate not found. Check the number or search by customer."
          : customers
            ? "No matching customers."
            : "No estimates on this page.",
      );
    if (body.op === "lookup") {
      if (r.more && r.nextPage) button(list, "Search older estimates", () => show({...body,page:r.nextPage},reload,item)).className="primary";
      button(list, "Search by customer instead", () => {
        $("lookup").ask("customers");
      }).className = "link";
    }
    for (const row of r.rows) {
      const b = button(list, "", () =>
        show(
          {
            op: customers ? "estimates" : "estimate",
            id: row.id,
            expected: row.number,
          },
          reload,
          item,
        ),
      );
      b.className = "item";
      b.innerHTML =
        "<strong>" +
        esc(
          customers
            ? row.name || row.id
            : "Estimate " + (row.number || row.id) + " · " + row.name,
        ) +
        "</strong><small>" +
        esc(row.address) +
        "</small>" +
        esc(row.status || "");
    }
    if (body.op !== "lookup")
      pages(list, r, (page) => show({ ...body, page }, back, item));
  });
}
