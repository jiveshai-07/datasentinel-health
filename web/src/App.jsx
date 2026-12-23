import { useEffect, useState } from 'react'
import { Icon, InstallButton, OnlineBadge, useToast, save, load, keep } from './ui.jsx'
import Papa from 'papaparse'
import { checkRows } from './checker.js'
import { Login, Settings, read, drop as forget } from './account.jsx'
import About from './about.jsx'
import Chat from './chat.jsx'

const TABS = [['dashboard', 'Home', 'grid'], ['check', 'Check', 'file'], ['model', 'Model', 'chart'], ['predict', 'Predict', 'heart'], ['about', 'About', 'info'], ['settings', 'Settings', 'gear']]
const fmt = (n) => n.toLocaleString('en-IN')
const nice = (s) => s.replaceAll('_', ' ')

const Stat = ({ label, value, tone = '', onClick, active }) => {
  const Tag = onClick ? 'button' : 'div'
  return <Tag className={`card stat ${tone} ${active ? 'selected' : ''}`} onClick={onClick}><span>{label}</span><strong>{value}</strong></Tag>
}
const Bar = ({ label, value, max = 1, text }) => (
  <div className="bar">
    <div><span>{label}</span><b>{text}</b></div>
    <i><em style={{ width: `${Math.min(100, (100 * value) / max)}%` }} /></i>
  </div>
)

const STAGES = [
  ['Ingest', 'Kafka', 'Patient records arrive one by one in a Kafka topic.'],
  ['Process', 'Spark', 'Spark reads all records, removes duplicates and names, and saves Parquet files.'],
  ['Quality gate', 'Rules', 'If more than 10% of records are bad, the model is not retrained.'],
  ['Train', 'MLflow', 'Two models are trained, compared and tracked. Bias and drift are checked.'],
  ['Publish', 'Web app', 'Results are exported to this app, which also works offline.'],
]
const INFO = {
  total: 'Every record received, including duplicates.',
  clean: 'Records that passed every check and can be used for training.',
  bad: 'Records with missing or impossible values. They are kept aside for review.',
  dup: 'Exact copies of another record. Only one copy is kept.',
}

function Dashboard({ data, go, toast, user }) {
  const q = data.quality
  const [info, setInfo] = useState('total')
  const [stage, setStage] = useState(2)
  const score = (100 * q.clean_records) / q.total_records
  const a = (100 * q.clean_records) / q.total_records
  const b = a + (100 * q.bad_records) / q.total_records
  const report = () => {
    save('quality-report.json', JSON.stringify(data, null, 2), 'application/json')
    toast('Report downloaded')
  }
  return (
    <>
      <section className="hero">
        <div>
          <h2>Hello, {user}. Trusted data before trusted AI</h2>
          <p>{fmt(q.total_records)} patient records checked. Quality score {score.toFixed(1)}.</p>
        </div>
        <div className="actions">
          <button className="btn light" onClick={() => go('check')}><Icon name="file" />Check a file</button>
          <button className="btn outline" onClick={report}><Icon name="download" />Report</button>
        </div>
      </section>
      <div className="grid four">
        <Stat label="Records received" value={fmt(q.total_records)} active={info === 'total'} onClick={() => setInfo('total')} />
        <Stat label="Clean records" value={fmt(q.clean_records)} tone="good" active={info === 'clean'} onClick={() => setInfo('clean')} />
        <Stat label="Quarantined" value={fmt(q.bad_records)} tone="bad" active={info === 'bad'} onClick={() => setInfo('bad')} />
        <Stat label="Duplicates removed" value={fmt(q.duplicates_removed)} tone="warn" active={info === 'dup'} onClick={() => setInfo('dup')} />
      </div>
      <p className="note" key={info}>{INFO[info]}</p>
      <div className="grid two">
        <section className="card">
          <h2>Where the records went</h2>
          <div className="ring multi" style={{ background: `conic-gradient(#16a34a 0 ${a}%, #ef4444 0 ${b}%, #f59e0b 0)` }}><span>{score.toFixed(1)}</span></div>
          <div className="legend"><i className="g">Clean</i><i className="r">Quarantined</i><i className="y">Duplicate</i></div>
        </section>
        <section className="card">
          <h2>Pipeline (tap a step)</h2>
          <ol className="stages">{STAGES.map(([name, tool], i) => (
            <li key={name}><button className={stage === i ? 'on' : ''} onClick={() => setStage(i)}><em>{i + 1}</em><b>{name}</b><span>{tool}</span></button></li>
          ))}</ol>
          <p className="note" key={stage}>{STAGES[stage][2]}</p>
        </section>
      </div>
    </>
  )
}

function Check({ toast }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [history, setHistory] = useState(() => load('history'))

  const run = (input, fileName) =>
    Papa.parse(input, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data, meta }) => {
        if (!data.length) { setResult(null); setError('This file has no rows.'); return }
        setError('')
        setQuery('')
        setType('all')
        const checked = checkRows(data, meta.fields)
        setResult({ ...checked, fileName })
        const item = { fileName, score: checked.score.toFixed(1), bad: checked.bad.length, when: new Date().toLocaleString('en-IN') }
        const next = [item, ...load('history')].slice(0, 5)
        setHistory(next)
        keep('history', next)
      },
      error: () => setError('Could not read this file.'),
    })

  const trySample = async () => run(await (await fetch('./sample.csv')).text(), 'sample.csv')

  const download = (rows, name) => {
    save(name, Papa.unparse(rows), 'text/csv')
    toast(`${name} downloaded`)
  }
  const drop = (e) => {
    e.preventDefault()
    setOver(false)
    const f = e.dataTransfer.files[0]
    if (f) run(f, f.name)
  }

  const kinds = {}
  result?.bad.forEach((r) => r.problem.split(', ').forEach((p) => {
    const k = p.split(':')[0]
    kinds[k] = (kinds[k] ?? 0) + 1
  }))
  const rows = result?.bad.filter((r) =>
    (type === 'all' || r.problem.includes(type)) &&
    `${r.patient_id ?? ''} ${r.problem}`.toLowerCase().includes(query.toLowerCase())) ?? []

  return (
    <>
      <section className={`card drop ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <div className="bubble"><Icon name="upload" /></div>
        <h2>Drop a patient CSV here</h2>
        <p className="muted">The file is checked on this device and is never uploaded.</p>
        <div className="actions">
          <label className="btn">Choose CSV
            <input type="file" accept=".csv" hidden onChange={(e) => { const f = e.target.files[0]; if (f) run(f, f.name); e.target.value = '' }} />
          </label>
          <button className="btn ghost" onClick={trySample}>Try sample file</button>
          {result && <button className="btn ghost" onClick={() => setResult(null)}>Clear</button>}
        </div>
        {error && <p className="alert">{error}</p>}
      </section>

      {history.length > 0 && (
        <section className="card">
          <h2>Recent checks</h2>
          <div className="scroll"><table>
            <thead><tr><th>File</th><th>Score</th><th>Bad</th><th>When</th></tr></thead>
            <tbody>{history.map((h, i) => <tr key={i}><td>{h.fileName}</td><td>{h.score}</td><td>{h.bad}</td><td>{h.when}</td></tr>)}</tbody>
          </table></div>
        </section>
      )}

      {result && (
        <>
          {result.missingColumns.length > 0 && <p className="alert">Schema changed: missing column(s) {result.missingColumns.join(', ')}</p>}
          <div className="grid four">
            <Stat label="Quality score" value={result.score.toFixed(1)} />
            <Stat label="Clean rows" value={fmt(result.clean.length)} tone="good" />
            <Stat label="Bad rows" value={fmt(result.bad.length)} tone="bad" />
            <Stat label="Duplicates" value={fmt(result.duplicates)} tone="warn" />
          </div>
          {result.bad.length > 0 && (
            <section className="card">
              <h2>Problem types (tap to filter)</h2>
              <div className="chips">
                <button className={type === 'all' ? 'on' : ''} onClick={() => setType('all')}>All</button>
                {Object.entries(kinds).map(([k, n]) => <button key={k} className={type === k ? 'on' : ''} onClick={() => setType(k)}>{k} ({n})</button>)}
              </div>
            </section>
          )}
          <section className="card">
            <h2>{result.fileName}</h2>
            {result.hidden.length > 0 && <p className="muted">Hidden for privacy: {result.hidden.join(', ')}</p>}
            {result.bad.length === 0 ? <p>No bad rows found.</p> : (
              <>
                <input className="search" placeholder="Search record or problem" value={query} onChange={(e) => setQuery(e.target.value)} />
                <div className="scroll"><table>
                  <thead><tr><th>Record</th><th>Problem</th></tr></thead>
                  <tbody>{rows.slice(0, 50).map((r, i) => <tr key={i}><td>{r.patient_id ?? '-'}</td><td>{r.problem}</td></tr>)}</tbody>
                </table></div>
                <p className="muted">Showing {Math.min(rows.length, 50)} of {rows.length}</p>
              </>
            )}
            <div className="actions">
              <button className="btn" onClick={() => download(result.clean, 'clean.csv')} disabled={!result.clean.length}><Icon name="download" />Clean rows</button>
              <button className="btn ghost" onClick={() => download(result.bad, 'quarantine.csv')} disabled={!result.bad.length}><Icon name="download" />Bad rows</button>
            </div>
          </section>
        </>
      )}
    </>
  )
}

function Model({ data }) {
  const m = data.model
  return (
    <div className="grid two">
      <section className="card">
        <h2>Model comparison (ROC AUC)</h2>
        {Object.entries(m.models).map(([name, r]) => <Bar key={name} label={nice(name)} value={r.roc_auc} text={r.roc_auc} />)}
        <p className="muted">Best model: {nice(m.best_model)}</p>
      </section>
      <section className="card">
        <h2>Bias check (recall)</h2>
        {Object.entries(m.bias).map(([group, r]) => <Bar key={group} label={group} value={r.recall} text={`${(100 * r.recall).toFixed(1)}%`} />)}
        <p className="muted">Similar bars mean the model catches cases about equally well.</p>
      </section>
      <section className="card wide">
        <h2>Data drift (PSI)</h2>
        <div className="scroll"><table>
          <thead><tr><th>Column</th><th>Normal batch</th><th>Simulated shifted batch</th></tr></thead>
          <tbody>{Object.entries(m.drift).map(([c, d]) => (
            <tr key={c}><td>{c}</td>{[d.normal_batch, d.shifted_batch].map((v, i) => <td key={i}><span className={`pill ${v > 0.2 ? 'bad' : 'good'}`}>{v} {v > 0.2 ? 'drift' : 'stable'}</span></td>)}</tr>
          ))}</tbody>
        </table></div>
      </section>
      {data.federated && (
        <section className="card wide">
          <h2>Federated learning: 3 hospitals, no shared records</h2>
          {data.federated.hospitals.map((h) => <Bar key={h.name} label={`${h.name}, ${fmt(h.patients)} patients`} value={h.alone_auc} text={h.alone_auc.toFixed(3)} />)}
          <Bar label="Federated model" value={data.federated.federated_auc} text={data.federated.federated_auc.toFixed(3)} />
          <Bar label="All records together" value={data.federated.central_auc} text={data.federated.central_auc.toFixed(3)} />
          <p className="muted">ROC AUC on the same test patients. {data.federated.rounds} rounds of federated averaging, simulated on one computer.</p>
        </section>
      )}
    </div>
  )
}

const AGES = ['18-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '75-79', '80+']

const START = { Age: 6, Sex: 0, BMI: 26, HighBP: 0, HighChol: 0 }
const NAMES = { Age: 'Age group', Sex: 'Sex', BMI: 'BMI', HighBP: 'High blood pressure', HighChol: 'High cholesterol' }

function Predict({ data, toast }) {
  const [v, setV] = useState(START)
  const [saved, setSaved] = useState(() => load('predictions'))
  const p = data.predictor
  const z = Object.entries(p.weights).reduce((sum, [k, w]) => sum + w * v[k], p.intercept)
  const risk = 100 / (1 + Math.exp(-z))
  const set = (k) => (e) => setV({ ...v, [k]: Number(e.target.value) })
  // change compared with the starting example
  const effects = Object.entries(p.weights).map(([k, w]) => [k, w * (v[k] - START[k])]).filter(([, e]) => e !== 0)
  const update = (list) => { setSaved(list); keep('predictions', list) }
  const add = () => {
    update([{ text: `${AGES[v.Age - 1]}, ${v.Sex ? 'male' : 'female'}, BMI ${v.BMI}`, risk: risk.toFixed(0) }, ...saved].slice(0, 5))
    toast('Result saved on this device')
  }
  return (
    <div className="grid two">
      <section className="card form">
        <h2>Patient details</h2>
        <label>Age group<select value={v.Age} onChange={set('Age')}>{AGES.map((a, i) => <option key={a} value={i + 1}>{a}</option>)}</select></label>
        <label>Sex<select value={v.Sex} onChange={set('Sex')}><option value="0">Female</option><option value="1">Male</option></select></label>
        <label>BMI: {v.BMI}<input type="range" min="15" max="50" value={v.BMI} onChange={set('BMI')} /></label>
        {['HighBP', 'HighChol'].map((k) => (
          <label key={k} className="check"><input type="checkbox" checked={!!v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.checked) })} />{NAMES[k]}</label>
        ))}
        <div className="actions">
          <button className="btn" onClick={add}>Save result</button>
          <button className="btn ghost" onClick={() => setV(START)}>Reset</button>
        </div>
      </section>
      <section className="card center">
        <h2>Estimated risk</h2>
        <div className="ring" style={{ '--p': risk }}><span>{risk.toFixed(0)}%</span></div>
        <p>Average in the training data: {p.average_percent.toFixed(0)}%</p>
        {effects.length > 0 && <div className="chips middle">{effects.map(([k, e]) => <span key={k} className={`pill ${e > 0 ? 'bad' : 'good'}`}>{NAMES[k]} {e > 0 ? 'raises' : 'lowers'} risk</span>)}</div>}
        <p className="muted">A student project for learning. It is not medical advice or a diagnosis.</p>
      </section>
      {saved.length > 0 && (
        <section className="card wide">
          <h2>Saved results</h2>
          <table><tbody>{saved.map((r, i) => <tr key={i}><td>{r.text}</td><td><b>{r.risk}%</b></td></tr>)}</tbody></table>
          <button className="btn ghost" onClick={() => update([])}>Clear history</button>
        </section>
      )}
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState('dashboard')
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [message, toast] = useToast()
  const [user, setUser] = useState(() => read('session', null))
  const [prefs, setPrefs] = useState(() => ({ theme: 'light', accent: 'blue', size: 'normal', ...read('prefs', {}) }))

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const root = document.documentElement
      root.dataset.theme = prefs.theme === 'system' ? (media.matches ? 'dark' : 'light') : prefs.theme
      root.dataset.accent = prefs.accent
      root.dataset.size = prefs.size
    }
    apply()
    keep('prefs', prefs)
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [prefs])

  const login = (name) => { keep('session', name); setUser(name); setTab('dashboard') }
  const logout = () => { forget('session'); setUser(null) }

  useEffect(() => {
    fetch('./results.json').then((r) => r.json()).then(setData).catch(() => setFailed(true))
  }, [])

  const Page = { dashboard: Dashboard, check: Check, model: Model, predict: Predict, about: About, settings: Settings }[tab]
  if (!user) return <Login onLogin={login} />
  return (
    <div className="app">
      <nav>
        <div className="brand"><img src="./icon-192.png" alt="" /><span><b>DataSentinel</b> Health</span></div>
        {TABS.map(([id, label, icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); window.scrollTo(0, 0) }}><Icon name={icon} />{label}</button>
        ))}
      </nav>
      <main>
        <header>
          <div>
            <h1>{TABS.find((t) => t[0] === tab)[1]}</h1>
            <p className="muted">Data quality monitoring for healthcare AI</p>
          </div>
          <div className="tools">
            <OnlineBadge /><InstallButton />
            <button className="avatar" title="Settings" onClick={() => setTab('settings')}>{user[0].toUpperCase()}</button>
          </div>
        </header>
        {data?.sample && <p className="alert">Showing sample numbers. Run export_web.py to show your own results.</p>}
        {failed && <p className="alert">Could not load results.</p>}
        {data && <div className="page" key={tab}><Page data={data} go={setTab} toast={toast} user={user} prefs={prefs} setPrefs={setPrefs} logout={logout} /></div>}
        {message && <div className="toast" role="status">{message}</div>}
        {data && <Chat data={data} />}
      </main>
    </div>
  )
}
