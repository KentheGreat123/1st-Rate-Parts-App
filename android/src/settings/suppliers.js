function preferenceKey() {
  return "encompassLinks." + user.id;
}
function linksEnabled() {
  try {
    return localStorage.getItem(preferenceKey()) !== "off";
  } catch {
    return true;
  }
}
function settingsView() {
  area.innerHTML =
 '<div id="settingsHQ"><h2>Settings</h2>'+
 '<article><label>Chip assistant<input role="switch" type="checkbox" id="chipOn"></label></article><article id="prefNav"><button id="myHQ">My settings</button><button id="hqSetup">HQ settings &amp; alerts</button></article>'+
 '<article><strong>Supplier links</strong><small>Show on part pages. Prices are entered manually.</small>'+
 '<label>Encompass<input role="switch" type="checkbox" id="showSupplier"></label><small id="saved" role="status"></small>'+
 '<label>Marcone<input role="switch" type="checkbox" id="showMarcone"></label><small id="marSaved" role="status"></small></article>'+
 '<article><div class="row"><strong>Housecall Pro</strong><button id="testHcp" aria-label="Test Housecall Pro connection">Test</button></div><small>Open estimates · confirmation required.</small><div id="testResult" role="status"></div></article>'+
 '<article><details><summary>Cart &amp; pricing</summary><small>Enter cost and retail for standard parts. American Home Shield uses $0 for both. The cart is temporary and does not place supplier orders.</small></details></article>'+
 '<article><details><summary>Floating bubble</summary><small>Return to HQ from other apps.</small><button id="jumperToggle"></button> <button id="tryBubble" hidden>Test bubble</button><small id="jumperHint" role="status"></small></details></article>'+
 '<article><details><summary>Account</summary><strong>'+esc(user.email)+'</strong><small id="connectionInfo"></small><div class="row"><button id="accountRefresh">Refresh</button><button id="accountOut">Sign out</button></div></details></article>'+
 '<small>HQ 1.38 · '+esc(titles[data.role])+'</small></div>'
 $('chipOn').checked=chipPref('off')!=='1';$('chipOn').onchange=e=>{chipPref('off',e.target.checked?'0':'1');showChip()};$('myHQ').onclick=personalHQ
 $('hqSetup').onclick=()=>hqOpen(hqSettings)
 $('connectionInfo').textContent=$('status').textContent
  $('accountRefresh').onclick=()=>$('sync').click()
  $('accountOut').onclick=()=>$('out').click()
  window.bubbleState(deviceAction("state"));
  const mar = $("showMarcone");
  mar.checked = marEnabled();
  mar.onchange = () => {
    try {
      localStorage.setItem("marconeLinks."+user.id,mar.checked?"on":"off");
      $("marSaved").textContent="Saved";
    } catch {
      mar.checked=marEnabled();
      $("marSaved").textContent="Cannot save preferences on this device.";
    }
  };
  const toggle = $("showSupplier");
  toggle.checked = linksEnabled();
  toggle.onchange = () => {
    try {
      localStorage.setItem(preferenceKey(), toggle.checked ? "on" : "off");
      $("saved").textContent = "Saved";
    } catch {
      toggle.checked = linksEnabled();
      $("saved").textContent = "Cannot save preferences on this device.";
    }
  };
  if(data.role!=='admin'){
    const restricted=$("testHcp").closest('article')
    restricted.nextElementSibling?.remove()
    restricted.remove()
    return
  }
  const test = $("testHcp"),
    result = $("testResult");
  test.onclick = async () => {
    test.disabled = true;
    try {
      await load({ op: "company" }, result, (c) => {
        if (!c.id || !c.name) {
          result.textContent = "Company could not be verified.";
          return;
        }
        result.innerHTML =
          '<b class="connected">Company verified · ' +
          esc(c.name) +
          "</b><small>Checked " +
          esc(new Date().toLocaleTimeString()) +
          "</small>";
        button(result, "Open estimates", () => $("estimates").click());
      });
    } finally {
      test.disabled = false;
    }
  };
}
function marEnabled(){
  try{return localStorage.getItem("marconeLinks."+user.id)!=="off"}catch{return true}
}
function supplierLink(anchor, sku) {
  const term = sku.trim();
  anchor.hidden = !term || !linksEnabled();
  const marId=anchor.id+"Marcone";
  let mar=$(marId);
  if(!mar){
    mar=document.createElement("a");
    mar.id=marId;
    mar.rel="noreferrer noopener";
    mar.className=anchor.className;
    anchor.after(mar);
  }
  mar.href="https://my.marcone.com/UserLogin";
  mar.textContent="Open Marcone website ↗";
  mar.hidden=!term||!marEnabled();
  let copy=$(marId+"Copy");
  if(!copy){
    copy=document.createElement("button");
    copy.id=marId+"Copy";
    copy.type="button";
    copy.style.cssText="width:100%;overflow-wrap:anywhere";
    mar.before(copy);
  }
  copy.hidden=mar.hidden;
  copy.textContent="Copy part number · "+term;
  copy.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(term);
      if(copy.isConnected && term===copy.dataset.sku)copy.textContent="Copied · Paste in myMarcone search";
    } catch {
      if(term===copy.dataset.sku)copy.textContent="Enter "+term+" in myMarcone search";
    }
  };
  copy.dataset.sku=term;
  if(anchor.id==="supplier")mar.nextElementSibling.hidden=mar.hidden&&anchor.hidden;
  anchor.href =
    "https://encompass.com/search?searchTerm=" + encodeURIComponent(term);
  anchor.textContent = "Check " + term + " at Encompass ↗";
  anchor.rel = "noreferrer noopener";
  anchor.style.cssText =
    "display:block;font-weight:650;padding:14px 0;color:#ff6474;overflow-wrap:anywhere";
  mar.style.cssText=anchor.style.cssText;
}
