// Bundled inside the HQ origin. Do not redirect the WebView or pass it a session token.
const checkHQRelease = (() => {
  const bridge = window.HQRelease
  if (!bridge) return () => {}
  const installed = bridge.installed()
  const cache = 'hq.required.v1'
  const allowed = /^https:\/\/(drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+\/view(\?usp=[A-Za-z0-9_-]+)?|github\.com\/KentheGreat123\/1st-Rate-Parts-App\/releases\/download\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\.apk)$/
  let dialog, busy = false, checked = false
  function display(row) {
    if (!row || !Number.isSafeInteger(row.version_code) || row.version_code < 1 ||
        !/^[0-9]+(\.[0-9]+){1,3}$/.test(row.version_name) ||
        typeof row.required !== 'boolean' || !allowed.test(row.download_url)) return false
    if (dialog) { dialog.close(); dialog.remove() }
    const newer = row.version_code > installed
    try {
      if (newer && row.required) localStorage.setItem(cache, JSON.stringify(row))
      else localStorage.removeItem(cache)
    } catch {}
    if (!newer) return true
    dialog = document.createElement('dialog')
    dialog.style.cssText = 'width:min(88vw,380px);background:#1e2024;color:white;border:1px solid #555;border-radius:18px;padding:20px'
    dialog.innerHTML = '<h2>New version available</h2><p></p><button class="primary">Update</button> <button></button><small role="status"></small>'
    dialog.querySelector('p').textContent = '1st Rate HQ ' + row.version_name + (row.required ? ' is required to continue.' : ' is ready.')
    const [update, secondary] = dialog.querySelectorAll('button')
    update.onclick = () => bridge.open(row.download_url)
    secondary.textContent = row.required ? 'Check again' : 'Later'
    secondary.onclick = () => row.required ? check(true) : dialog.close()
    if (row.required) dialog.oncancel = e => e.preventDefault()
    document.body.append(dialog)
    dialog.showModal()
    return true
  }
  async function check(force=false) {
    if (busy || (checked && !force)) return
    busy = true
    try {
      const {data:row,error} = await sb.rpc('parts_release_v1').abortSignal(AbortSignal.timeout(10000))
      if (!error && display(row)) { checked = true; return }
    } catch {} finally { busy = false }
    if (dialog?.open) dialog.querySelector('small').textContent = 'Could not check for updates. Check your connection and try again.'
  }
  try { display(JSON.parse(localStorage.getItem(cache))) } catch {}
  window.addEventListener('online', () => check(true))
  if (sb.auth?.getSession) sb.auth.getSession().then(({data}) => { if (data?.session) check() }).catch(() => {})
  return check
})()

