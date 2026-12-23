import { useEffect, useState } from 'react'

const PATHS = {
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 14l2 2 4-4',
  chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-7',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
}
export const Icon = ({ name }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
)

// The browser fires this early, so listen as soon as the app loads
let installEvent = null
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installEvent = e
  window.dispatchEvent(new Event('can-install'))
})

export function InstallButton({ always }) {
  const [ready, setReady] = useState(!!installEvent)
  const [help, setHelp] = useState(false)
  useEffect(() => {
    const on = () => setReady(true)
    window.addEventListener('can-install', on)
    return () => window.removeEventListener('can-install', on)
  }, [])
  if (!ready && !always) return null
  const install = async () => {
    if (!installEvent) return setHelp(true)
    installEvent.prompt()
    await installEvent.userChoice
    installEvent = null
    setReady(false)
  }
  return (
    <>
      <button className="btn" onClick={install}><Icon name="download" />Install app</button>
      {help && <p className="note">Open the live link on your phone. Android Chrome: menu ⋮ → Add to Home screen. iPhone Safari: Share → Add to Home Screen.</p>}
    </>
  )
}

export function OnlineBadge() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update) }
  }, [])
  return <span className={`pill ${online ? 'good' : 'bad'}`}>{online ? 'Online' : 'Offline mode'}</span>
}

export function useToast() {
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(''), 2500)
    return () => clearTimeout(t)
  }, [message])
  return [message, setMessage]
}

export function save(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  URL.revokeObjectURL(url)
}
export const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) || [] } catch { return [] } }
export const keep = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage blocked */ } }
