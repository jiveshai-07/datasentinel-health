import { useState } from 'react'
import { Icon, InstallButton, load, keep } from './ui.jsx'

export const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback } }
export const drop = (key) => { try { localStorage.removeItem(key) } catch { /* storage blocked */ } }

// A light scramble so the PIN is not stored as typed. This is a demo lock, not real security.
const scramble = (text) => [...text].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381)

export function Login({ onLogin }) {
  const account = read('account', null)
  const [name, setName] = useState(account?.name ?? '')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  const submit = (e) => {
    e.preventDefault()
    if (!name.trim() || !/^\d{4}$/.test(pin)) return setError('Enter your name and a 4-digit PIN.')
    if (account && (account.name !== name.trim() || account.pin !== scramble(pin))) return setError('Name or PIN is wrong.')
    if (!account) keep('account', { name: name.trim(), pin: scramble(pin) })
    onLogin(name.trim())
  }
  const forget = () => { drop('account'); window.location.reload() }

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <img src="./icon-192.png" alt="" />
        <h1>DataSentinel Health</h1>
        <p className="muted">{account ? 'Welcome back. Sign in to continue.' : 'Create a profile on this device.'}</p>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
        <label>4-digit PIN<input type="password" inputMode="numeric" maxLength="4" value={pin} onChange={(e) => setPin(e.target.value)} autoComplete="off" /></label>
        {error && <p className="alert">{error}</p>}
        <button className="btn">{account ? 'Log in' : 'Create and log in'}</button>
        <button type="button" className="btn ghost" onClick={() => onLogin('Guest')}>Continue as guest</button>
        {account && <button type="button" className="link" onClick={forget}>Forgot PIN? Remove this profile</button>}
        <p className="muted small">Demo login stored only on this device. Do not use a real password or bank PIN.</p>
      </form>
    </div>
  )
}

export function Settings({ user, prefs, setPrefs, logout, toast }) {
  const set = (key, value) => setPrefs({ ...prefs, [key]: value })
  const Choice = ({ name, options }) => (
    <div className="chips">{options.map(([value, label]) => (
      <button key={value} className={prefs[name] === value ? 'on' : ''} onClick={() => set(name, value)}>{label}</button>
    ))}</div>
  )
  const clear = () => {
    if (!window.confirm('Delete saved predictions and file history on this device?')) return
    keep('predictions', [])
    keep('history', [])
    toast('History cleared')
  }
  return (
    <div className="grid two">
      <section className="card">
        <h2>Account</h2>
        <div className="profile"><span>{user[0].toUpperCase()}</span><div><b>{user}</b><p className="muted">{user === 'Guest' ? 'Guest session' : 'Local profile'}</p></div></div>
        <button className="btn danger" onClick={logout}><Icon name="logout" />Log out</button>
      </section>
      <section className="card">
        <h2>Theme</h2>
        <Choice name="theme" options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as device']]} />
        <h2 className="gap">Accent colour</h2>
        <Choice name="accent" options={[['blue', 'Blue'], ['violet', 'Violet'], ['teal', 'Teal']]} />
        <h2 className="gap">Text size</h2>
        <Choice name="size" options={[['normal', 'Normal'], ['large', 'Large']]} />
      </section>
      <section className="card">
        <h2>App</h2>
        <p className="muted">Install it to open from your home screen and use it offline.</p>
        <div className="actions"><InstallButton always /></div>
      </section>
      <section className="card">
        <h2>Your data</h2>
        <p className="muted">{load('predictions').length} saved predictions and {load('history').length} file checks on this device.</p>
        <div className="actions"><button className="btn ghost" onClick={clear}>Clear history</button></div>
      </section>
    </div>
  )
}
