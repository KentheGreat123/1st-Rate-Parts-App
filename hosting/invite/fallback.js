(() => {
  const token = location.hash.slice(1)
  history.replaceState(null, '', '/invite/')
  if (!/^token=[A-Za-z0-9_-]{32,256}$/.test(token)) return
  const button = document.querySelector('button')
  button.hidden = false
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText('https://1stratehq.com/invite/#' + token)
      document.querySelector('small').textContent = 'Paste into Accept invitation in HQ. Keep this link private.'
    } catch {
      document.querySelector('small').textContent = 'Press and hold Join in your email and choose Copy link.'
    }
  }
})()
