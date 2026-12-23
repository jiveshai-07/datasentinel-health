import { useEffect, useRef, useState } from 'react'
import { answer } from './assistant.js'

const IDEAS = ['What is the quality score?', 'Which model is best?', 'Is my data safe?', 'Does it work offline?']

export default function Chat({ data }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [list, setList] = useState([{ me: false, text: 'Hi! I am your offline data assistant. What would you like to know?' }])
  const end = useRef(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [list, open])

  const ask = (q) => {
    if (!q.trim()) return
    setList((old) => [...old, { me: true, text: q }, { me: false, text: answer(q, data) }])
    setText('')
  }

  return (
    <>
      {open && (
        <div className="chat" role="dialog" aria-label="Assistant">
          <div className="chat-head"><b>Sentinel Assistant</b><button onClick={() => setOpen(false)} aria-label="Close">✕</button></div>
          <div className="chat-body">
            {list.map((m, i) => <p key={i} className={m.me ? 'me' : 'bot'}>{m.text}</p>)}
            <div ref={end} />
          </div>
          <div className="chat-ideas">{IDEAS.map((q) => <button key={q} onClick={() => ask(q)}>{q}</button>)}</div>
          <form onSubmit={(e) => { e.preventDefault(); ask(text) }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask a question" aria-label="Your question" />
            <button className="btn">Send</button>
          </form>
        </div>
      )}
      <button className="fab" onClick={() => setOpen(!open)} aria-label="Open assistant">💬</button>
    </>
  )
}
