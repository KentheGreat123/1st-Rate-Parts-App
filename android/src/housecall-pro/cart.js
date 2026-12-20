let cart = null,
  sequence = 0;
const sheet = $("partSheet");
function closeSheet() {
  generation++;
  sequence++;
  sheet.close();
  sheet.replaceChildren();
}
function clearCart() {
  cart = null;
  closeSheet();
  $("cart").textContent = "Cart (0)";
}
function paint(html) {
  if(liveScan?.field?.id==='homeCode')endReader();
  sequence++;
  sheet.innerHTML =
    '<div class="row"><strong>1st Rate HQ</strong><button id="done">Close</button></div>' +
    html;
  if (!sheet.open) sheet.showModal();
  $("done").onclick = closeSheet;
  sheet.scrollTop = 0;
}
sheet.oncancel = () => {
  sequence++;
};
function action(id, fn) {
  $(id).onclick = fn;
}
function destination(d) {
  return (
    "<article><strong>" +
    esc(d.kind === "jobs" ? "Job / invoice" : "Estimate") +
    " #" +
    esc(d.number) +
    "</strong><p>" +
    esc(d.name) +
    " · " +
    esc(d.address) +
    "</p>" +
    (d.option
      ? "<b>Option " +
        esc(d.option.number) +
        " · " +
        esc(d.option.name) +
        "</b>"
      : "") +
    "<small>" +
    esc(d.status) +
    "</small></article>"
  );
}

const dollars = (cents) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
function centsOf(value) {
  const s = value.trim();
  if (!/^(?:[0-9]+(?:[.][0-9]{1,2})?|[.][0-9]{1,2})$/.test(s)) return null;
  const [whole, fraction = ""] = s.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}
function lineCents(price,qty){
 const scaled=price*Math.round(qty*100)
 return Number.isSafeInteger(scaled)?Math.round(scaled/100):NaN
}
function amounts(x) {
  return (
    "Our cost " +
    dollars(x.unitCost) +
    " · Retail " +
    dollars(x.unitPrice) +
    (x.unit==="foot"?" per foot":" each") +
    (x.qty !== 1
      ? "<br>Line cost " +
        dollars(lineCents(x.unitCost,x.qty)) +
        " · Line retail " +
        dollars(lineCents(x.unitPrice,x.qty))
      : "")
  );
}
