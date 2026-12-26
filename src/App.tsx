import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Database, Download, Upload, Trash2, Send, X } from 'lucide-react'

/* ---------- database ---------- */
const STORES = ['matches', 'deliveries', 'predictions', 'ai', 'chats'] as const
type Store = (typeof STORES)[number]
type Row = { id: string; time: number; matchId: string }
type Delivery = Row & { seq: number; innings: number; over: number; ball: number; batter: string; bowler: string; runs: number; extras: number; wicket: boolean; type: string; text: string }
type Prediction = Row & { userId: string; pick: string; actual: string; points: number; status: 'pending' | 'correct' | 'incorrect' }
type Note = Row & { user: string; text: string; answer?: string }
type Match = Row & { teams: string; tournament: string; status: string; score: string; result: string }
type Data = { matches: Match[]; deliveries: Delivery[]; predictions: Prediction[]; ai: Note[]; chats: Note[] }
const EMPTY: Data = { matches: [], deliveries: [], predictions: [], ai: [], chats: [] }

const CRICKET_KEY = '69e72bc1-9b1f-4c89-a9ad-abfc3426ad6f'
const GROQ_KEY = '';

let dbPromise: Promise<IDBDatabase> | null = null
const openDB = () => (dbPromise ??= new Promise((res, rej) => {
  const r = indexedDB.open('KrikBuzzDB', 1)
  r.onupgradeneeded = () => STORES.forEach(n => {
    const s = r.result.createObjectStore(n, { keyPath: 'id' })
    s.createIndex('matchId', 'matchId'); s.createIndex('time', 'time')
    if (n === 'predictions') s.createIndex('userId', 'userId')
  })
  r.onsuccess = () => res(r.result)
  r.onerror = () => { dbPromise = null; rej(r.error) }
}))
async function write(store: Store, fn: (s: IDBObjectStore) => void) {
  const db = await openDB()
  return new Promise<void>((res, rej) => {
    const t = db.transaction(store, 'readwrite')
    fn(t.objectStore(store))
    t.oncomplete = () => res(); t.onerror = t.onabort = () => rej(t.error)
  })
}
const put = (s: Store, ...rows: Row[]) => write(s, o => rows.forEach(r => o.put(r)))
async function readAll(): Promise<Data> {
  const db = await openDB()
  const lists = await Promise.all(STORES.map(n => new Promise<Row[]>((res, rej) => {
    const r = db.transaction(n).objectStore(n).index('time').getAll()
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
  })))
  return Object.fromEntries(STORES.map((n, i) => [n, lists[i]])) as unknown as Data
}

/* ---------- demo match ---------- */
const BASE = { runs: 150, wkts: 3, balls: 90, target: 215 }
const BATTERS = ['Batter A', 'Batter B', 'Batter C', 'Batter D', 'Batter E', 'Batter F', 'Batter G', 'Batter H']
const BOWLERS = ['Bowler X', 'Bowler Y', 'Bowler Z']
const PICKS = ['0', '1', '2', '3', '4', '6', 'WICKET', 'EXTRA']
const POOL = ['0', '0', '0', '1', '1', '1', '1', '1', '2', '2', '4', '4', '6', '3', 'WICKET', 'WD', 'NB']
const label = (d: Delivery) => d.wicket ? 'W' : d.extras ? d.type : String(d.runs)
const overs = (b: number) => `${Math.floor(b / 6)}.${b % 6}`

function summarise(list: Delivery[]) {
  let runs = BASE.runs, wkts = BASE.wkts, balls = BASE.balls
  let striker = 0, other = 1, next = 2
  for (const d of list) {
    runs += d.runs + d.extras
    if (!d.extras) balls++
    if (d.wicket) { wkts++; striker = next++ } else if (d.runs % 2) [striker, other] = [other, striker]
    if (!d.extras && balls % 6 === 0) [striker, other] = [other, striker]
  }
  const done = balls >= 120 || wkts >= 10 || runs >= BASE.target
  return { runs, wkts, balls, striker, other, done }
}

function bowl(matchId: string, list: Delivery[]): Delivery {
  const s = summarise(list)
  const o = POOL[Math.floor(Math.random() * POOL.length)]
  const extra = o === 'WD' || o === 'NB'
  const wicket = o === 'WICKET'
  const runs = extra || wicket ? 0 : Number(o)
  const type = o === 'WD' ? 'WIDE' : o === 'NB' ? 'NO BALL' : wicket ? 'WICKET' : runs === 4 ? 'FOUR' : runs === 6 ? 'SIX' : runs === 0 ? 'DOT BALL' : 'RUN'
  const batter = BATTERS[s.striker] ?? 'Tail-ender'
  const bowler = BOWLERS[Math.floor(s.balls / 6) % 3]
  const seq = list.length + 1
  return { id: `${matchId}-${seq}`, seq, matchId, time: Date.now(), innings: 2, over: Math.floor(s.balls / 6) + 1, ball: s.balls % 6 + 1,
    batter, bowler, runs, extras: extra ? 1 : 0, wicket, type, text: `${bowler} to ${batter}: ${wicket ? 'OUT!' : extra ? type.toLowerCase() : runs ? `${runs} run${runs > 1 ? 's' : ''}` : 'no run'}` }
}

const newId = () => { const id = `demo-${Date.now()}`; localStorage.setItem('kb-match', id); return id }
const TABS = ['Home', 'Live Matches', 'Predictions', 'Leaderboard', 'AI Assistant', 'Fan Chat', 'Database'] as const
const chip = (d: Delivery) => d.type === 'WIDE' ? 'WD' : d.type === 'NO BALL' ? 'NB' : label(d)
const stamp = (t: number) => new Date(t).toLocaleString()

export default function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Home')
  const [data, setData] = useState<Data>(EMPTY)
  const [ready, setReady] = useState(false)
  const [matchId, setMatchId] = useState(() => localStorage.getItem('kb-match') || newId())
  const [user, setUser] = useState(() => localStorage.getItem('kb-user') || 'Fan')
  const [playing, setPlaying] = useState(true)
  const [left, setLeft] = useState(15)
  const [error, setError] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const [live, setLive] = useState<{ id: string; name: string; status: string; score?: { r: number; w: number; o: number; inning: string }[] }[]>(() => JSON.parse(localStorage.getItem('kb-live') || '[]'))
  const [apiNote, setApiNote] = useState('Not fetched yet')
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<Store>('matches')
  const [query, setQuery] = useState('')
  const fetching = useRef(false)

  const refresh = useCallback(async () => {
    try { setData(await readAll()); setReady(true) } catch (e) { setError(`Database error: ${String(e)}`) }
  }, [])
  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => { localStorage.setItem('kb-user', user) }, [user])

  const balls = useMemo(() => data.deliveries.filter(d => d.matchId === matchId).sort((a, b) => a.seq - b.seq), [data.deliveries, matchId])
  const s = useMemo(() => summarise(balls), [balls])
  const predId = `${matchId}-${balls.length + 1}-${user}`
  const myPick = data.predictions.find(p => p.id === predId)?.pick
  const locked = left <= 3 || s.done || !playing

  const deliver = useCallback(async () => {
    const d = bowl(matchId, balls)
    const actual = d.wicket ? 'WICKET' : d.extras ? 'EXTRA' : String(d.runs)
    const resolved = data.predictions.filter(p => p.status === 'pending' && p.id.startsWith(`${d.id}-`)).map(p => {
      const hit = p.pick === actual
      return { ...p, actual, status: hit ? 'correct' as const : 'incorrect' as const, points: hit ? (d.wicket ? 15 : 10) : 0 }
    })
    const after = summarise([...balls, d])
    const match: Match = { id: matchId, matchId, time: Number(matchId.split('-')[1]), teams: 'India v Australia (demo)', tournament: 'KrikBuzz Demo Series',
      status: after.done ? 'Completed' : 'In progress', score: `${after.runs}/${after.wkts} (${overs(after.balls)})`,
      result: !after.done ? '' : after.runs >= BASE.target ? 'India won' : after.runs === BASE.target - 1 ? 'Tied' : 'Australia won' }
    try { await put('deliveries', d); await put('matches', match); if (resolved.length) await put('predictions', ...resolved); await refresh() }
    catch (e) { setError(`Could not save ball: ${String(e)}`); setPlaying(false) }
  }, [matchId, balls, data.predictions, refresh])

  useEffect(() => {
    if (!ready || !playing || s.done) return
    const t = setTimeout(() => { if (left > 1) setLeft(left - 1); else { setLeft(15); void deliver() } }, 1000)
    return () => clearTimeout(t)
  }, [ready, playing, s.done, left, deliver])

  const fetchLive = useCallback(async () => {
    if (fetching.current || !navigator.onLine) return
    fetching.current = true
    try {
      const j = await (await fetch(`https://api.cricapi.com/v1/currentMatches?apikey=${CRICKET_KEY}&offset=0`)).json()
      if (j.status !== 'success') throw new Error(j.reason || 'Request failed')
      const list = j.data.filter((m: { matchStarted: boolean; matchEnded: boolean }) => m.matchStarted && !m.matchEnded)
      setLive(list); localStorage.setItem('kb-live', JSON.stringify(list)); setApiNote(`Updated ${new Date().toLocaleTimeString()}`)
    } catch (e) { setApiNote(`${String(e)}. Showing last saved scores.`) }
    finally { fetching.current = false }
  }, [])
  useEffect(() => {
    const net = () => { setOnline(navigator.onLine); if (navigator.onLine) void fetchLive() }
    void fetchLive()
    const t = setInterval(() => void fetchLive(), 900000)
    addEventListener('online', net); addEventListener('offline', net)
    return () => { clearInterval(t); removeEventListener('online', net); removeEventListener('offline', net) }
  }, [fetchLive])

  const save = async (store: Store, row: Row) => { try { await put(store, row); await refresh() } catch (e) { setError(String(e)) } }
  const predict = (pick: string) => void save('predictions', { id: predId, matchId, userId: user, time: Date.now(), pick, actual: '', points: 0, status: 'pending' } as Prediction)

  async function send(kind: 'ai' | 'chats') {
    const text = input.trim(); if (!text || busy) return
    const row: Note = { id: crypto.randomUUID(), matchId, time: Date.now(), user, text }
    if (kind === 'ai') {
      setBusy(true)
      try {
        const context = `SIMULATED demo match. India chasing ${BASE.target}: ${s.runs}/${s.wkts} after ${overs(s.balls)} of 20 overs. Recent balls: ${balls.slice(-12).map(label).join(' ')}.`
        const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'openai/gpt-oss-120b', messages: [{ role: 'system', content: `You are a cricket analyst. Use only this data and do not invent statistics. Label forecasts as AI estimates. ${context}` }, { role: 'user', content: text }] }) })
        if (!r.ok) throw new Error(`Groq returned ${r.status}`)
        row.answer = (await r.json()).choices[0].message.content
      } catch (e) { setBusy(false); return setError(String(e)) }
      setBusy(false)
    }
    setInput(''); await save(kind, row)
  }

  function exportData() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    a.download = 'krikbuzz-data.json'; a.click(); URL.revokeObjectURL(a.href)
  }
  async function importData(file?: File) {
    if (!file) return
    try {
      const j = JSON.parse(await file.text())
      for (const n of STORES) if (Array.isArray(j[n])) await put(n, ...j[n])
      await refresh()
    } catch { setError('That file is not a valid KrikBuzz export.') }
  }
  async function wipe(stores: readonly Store[]) {
    if (!confirm(`Delete ${stores.join(', ')}? This cannot be undone.`)) return
    try { for (const n of stores) await write(n, o => o.clear()); if (stores.includes('deliveries')) setMatchId(newId()); await refresh() }
    catch (e) { setError(String(e)) }
  }

  const board = useMemo(() => {
    const m = new Map<string, { pts: number; ok: number; n: number }>()
    data.predictions.filter(p => p.status !== 'pending').forEach(p => {
      const u = m.get(p.userId) ?? { pts: 0, ok: 0, n: 0 }
      u.pts += p.points; u.n++; if (p.status === 'correct') u.ok++; m.set(p.userId, u)
    })
    return [...m].sort((a, b) => b[1].pts - a[1].pts)
  }, [data.predictions])

  const overList = useMemo(() => {
    const m = new Map<number, Delivery[]>()
    balls.forEach(b => m.set(b.over, [...(m.get(b.over) ?? []), b]))
    return [...m].reverse()
  }, [balls])
  const total = (l: Delivery[]) => l.reduce((a, b) => a + b.runs + b.extras, 0)

  const describe = (r: Row): string => {
    if (view === 'deliveries') { const d = r as Delivery; return `${d.over}.${d.ball} ${d.type} · ${d.text}` }
    if (view === 'predictions') { const p = r as Prediction; return `${p.userId}: ${p.pick} → ${p.actual || '?'} · ${p.status} · ${p.points} pts` }
    if (view === 'matches') { const x = r as Match; return `${x.teams} · ${x.tournament} · ${x.score} · ${x.result || x.status}` }
    const n = r as Note; return `${n.user}: ${n.text}${n.answer ? `\nAI: ${n.answer}` : ''}`
  }
  const rows = (data[view] as Row[]).filter(r => describe(r).toLowerCase().includes(query.toLowerCase())).reverse()

  const need = Math.max(0, BASE.target - s.runs), rest = Math.max(0, 120 - s.balls)
  const show = (...t: string[]) => t.includes(tab)
  const composer = (kind: 'ai' | 'chats', hint: string) => (
    <div className="row"><input value={input} placeholder={hint} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && void send(kind)} />
      <button onClick={() => void send(kind)} disabled={busy}><Send size={16} />{busy ? 'Thinking…' : 'Send'}</button></div>)

  return (
    <div className="app">
      <header>
        <div className="brand"><img src="/favicon.svg" alt="" />KrikBuzz Live</div>
        <nav>{TABS.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => { setTab(t); setInput('') }}>
          {t === 'Database' && <Database size={16} />}{t}{t === 'Database' && ready && <i className="dot" />}</button>)}</nav>
        <input className="user" aria-label="Your username" value={user} onChange={e => setUser(e.target.value)} />
      </header>
      {!online && <div className="alert">You are offline. Saved history is still available.</div>}
      {error && <div className="alert">{error}<button aria-label="Dismiss" onClick={() => setError('')}><X size={14} /></button></div>}

      <main>
        {show('Home', 'Predictions') && <section className="score wide">
          <div className="score-top">
            <p><b className="tag">Demo match</b> Simulated data, not a real game</p>
            <div className="controls">
              <button onClick={() => setPlaying(!playing)} disabled={s.done}>{playing ? 'Pause demo' : 'Resume demo'}</button>
              <button onClick={() => { setMatchId(newId()); setLeft(15); setPlaying(true) }}>New demo match</button>
            </div>
          </div>
          <div className="score-main">
            <div>
              <h1><span className="team">IND</span> {s.runs}<span className="wk">/{s.wkts}</span> <small>{overs(s.balls)} ov</small></h1>
              <p className="equation">{s.done ? (need === 0 ? 'India won' : need === 1 ? 'Match tied' : 'Australia won') : `Need ${need} from ${rest} balls`}</p>
            </div>
            <dl className="stats">
              <div><dt>Target</dt><dd>{BASE.target}</dd></div>
              <div><dt>Run rate</dt><dd>{(s.runs / (s.balls / 6)).toFixed(2)}</dd></div>
              <div><dt>Required</dt><dd>{rest && !s.done ? (need / (rest / 6)).toFixed(2) : '–'}</dd></div>
            </dl>
          </div>
          <div className="chase" role="progressbar" aria-label="Runs towards target" aria-valuemin={0} aria-valuemax={BASE.target} aria-valuenow={Math.min(s.runs, BASE.target)}>
            <i style={{ width: `${Math.min(100, s.runs / BASE.target * 100)}%` }} />
          </div>
          <div className="score-foot">
            <p><strong>{BATTERS[s.striker] ?? 'Tail-ender'}*</strong> and {BATTERS[s.other] ?? 'Tail-ender'}<span>Bowling: {BOWLERS[Math.floor(s.balls / 6) % 3]}</span></p>
            <div className="recent" aria-label="Last six deliveries">{balls.slice(-6).map(b => <span key={b.id} className={`ball ${b.type.replace(' ', '')}`}>{chip(b)}</span>)}</div>
          </div>
        </section>}

        {show('Home', 'Predictions') && <section className="predict">
          <div className="head">
            <div><h2>Predict the next ball</h2><p>{locked ? 'Predictions locked' : `Locks in ${left - 3}s`}. Exact outcome 10 points, wicket 15.</p></div>
            <div className="timer" aria-hidden="true" style={{ '--p': locked ? 0 : (left - 3) / 12 } as CSSProperties}><span>{locked ? '–' : left - 3}</span></div>
          </div>
          <div className="picks">{PICKS.map(p => <button key={p} className={p === myPick ? 'on' : ''} disabled={locked} onClick={() => predict(p)}>{p}</button>)}</div>
          <ul className="history">{data.predictions.filter(p => p.userId === user).slice(-5).reverse().map(p => <li key={p.id} className={p.status}>
            <span>You picked <b>{p.pick}</b></span><span>{p.actual ? `Result ${p.actual}` : 'Waiting'}</span><b>{p.points} pts</b></li>)}</ul>
        </section>}

        {show('Home') && <section className="ground">
          <h2>Field</h2><p>Illustrative positions</p>
          <svg viewBox="0 0 200 200" className="field" role="img" aria-label="Cricket field">
            <circle cx="100" cy="100" r="96" /><circle className="inner" cx="100" cy="100" r="62" /><rect x="91" y="65" width="18" height="70" />
            {[[40,50],[160,50],[25,115],[175,120],[60,170],[140,170],[100,20],[55,100],[145,90]].map(([x,y]) => <circle key={`${x}-${y}`} className="man" cx={x} cy={y} r="4" />)}
            <circle className="bat" cx="100" cy="72" r="5" /><circle className="bat" cx="112" cy="128" r="5" /><circle className="man" cx="96" cy="142" r="5" />
            {balls.slice(-1).map(b => { const a = b.seq * 2.4, r = b.runs >= 4 ? 96 : b.runs * 20; return <line key={b.id} className="shot" x1="100" y1="72" x2={100 + r * Math.cos(a)} y2={72 + r * Math.sin(a) * .25 + r * .1} /> })}
          </svg>
        </section>}

        {show('Home') && <section className="commentary">
          <h2>Commentary</h2>
          <div className="scroll">{balls.length === 0 && <p>The first ball is on its way.</p>}
            {[...balls].reverse().map(b => <p key={b.id} className="new"><span className={`ball ${b.type.replace(' ', '')}`}>{chip(b)}</span><span className="ov">{b.over}.{b.ball}</span><span>{b.text}</span></p>)}</div>
        </section>}

        {show('Home') && <section className="overs">
          <h2>Over history</h2>
          {overList.length === 0 && <p>Overs appear after the first ball.</p>}
          {overList.map(([n, l]) => <details key={n}><summary>Over {n}: {total(l)} runs, {l.filter(b => b.wicket).length} wkts
            <i className="bar" style={{ width: `${Math.min(100, total(l) * 4)}%` }} /></summary>{l.map(b => <p key={b.id}>{b.over}.{b.ball} {b.type}: {b.text}</p>)}</details>)}
        </section>}

        {show('Live Matches') && <section className="wide">
          <h2>Real matches from CricAPI</h2>
          <p>{apiNote}</p><button onClick={() => void fetchLive()}>Refresh scores</button>
          {live.length === 0 && <p>No live matches to show.</p>}
          {live.map(m => <article key={m.id}><h3>{m.name}</h3><p>{m.status}</p>{m.score?.map(x => <p key={x.inning}>{x.inning}: {x.r}/{x.w} ({x.o})</p>)}</article>)}
        </section>}

        {show('Leaderboard') && <section className="wide">
          <h2>Leaderboard (this browser only)</h2>
          {board.length === 0 ? <p>Make a prediction to appear here.</p> : <table><thead><tr><th>Rank</th><th>User</th><th>Points</th><th>Correct</th><th>Accuracy</th></tr></thead>
            <tbody>{board.map(([n, u], i) => <tr key={n}><td>{i + 1}</td><td>{n}</td><td>{u.pts}</td><td>{u.ok}</td><td>{Math.round(u.ok / u.n * 100)}%</td></tr>)}</tbody></table>}
        </section>}

        {show('AI Assistant') && <section className="wide">
          <h2>Ask the match</h2>
          <p>AI answers are estimates. A Groq key in a frontend app is visible to visitors.</p>
          <div className="row">{['Who is likely to win?', 'Predict the next over', 'Explain the situation'].map(q => <button key={q} onClick={() => setInput(q)}>{q}</button>)}</div>
          {composer('ai', 'Ask about this match')}
          {[...data.ai].reverse().map(n => <article key={n.id}><b>{n.text}</b><p className="pre">{n.answer}</p><small>{stamp(n.time)}</small></article>)}
        </section>}

        {show('Fan Chat') && <section className="wide">
          <h2>Fan chat</h2><p>Local demo chat: messages stay in this browser. 🏏 🔥 👏</p>
          {composer('chats', 'Write a message')}
          {[...data.chats].reverse().map(n => <p key={n.id}><b>{n.user}</b> {n.text} <small>{stamp(n.time)}</small></p>)}
        </section>}

        {show('Database') && <section className="wide">
          <h2>Database explorer</h2>
          <p>Status: {ready ? 'IndexedDB ready' : 'Loading'}</p>
          <div className="row">{STORES.map(n => <button key={n} className={n === view ? 'on' : ''} onClick={() => setView(n)}>{n} ({data[n].length})</button>)}</div>
          <div className="row">
            <input placeholder="Filter by over, player, result…" value={query} onChange={e => setQuery(e.target.value)} />
            <button onClick={exportData}><Download size={16} />Export</button>
            <label className="btn"><Upload size={16} />Import<input type="file" accept=".json" hidden onChange={e => { void importData(e.target.files?.[0]); e.target.value = '' }} /></label>
            <button onClick={() => void wipe([view])}><Trash2 size={16} />Clear {view}</button>
            <button onClick={() => void wipe(STORES)}>Clear all</button>
          </div>
          {rows.length === 0 && <p>No records here yet.</p>}
          {rows.slice(0, 100).map(r => <article key={r.id}><p className="pre">{describe(r)}</p><small>{stamp(r.time)}</small></article>)}
          {rows.length > 100 && <p>Showing the newest 100. Filter to narrow the list.</p>}
        </section>}
      </main>
    </div>
  )
}
