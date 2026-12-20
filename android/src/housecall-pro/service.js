async function load(body, target, done) {
  const ticket = ++generation;
  target.innerHTML = '<p role="status">Loading…</p>';
  try {
    const { data: r, error } = await sb.functions.invoke("parts-estimates", {
      body: { ...body, company: company?.id },
    });
    if (ticket !== generation || !target.isConnected) return;
    if ([401,403].includes(error?.context?.status)) { target.textContent="Access denied. Sign in with the authorized administrator account."; return }
    if (error || !r) throw Error();
    if (r.error) {
      target.textContent = r.error;
      return;
    }
    target.replaceChildren();
    cacheLookup(body,r);done(r);
  } catch {
    if (ticket === generation)
      target.textContent =
        "Cannot reach the estimate service. Check your connection and sign in again.";
  }
}
