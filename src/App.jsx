import React, { useEffect, useState } from 'react'
import { useAuth, useCharacters, createCharacter, signIn, signUp, signOut, refreshData } from './store.js'
import CharacterSheet from './CharacterSheet.jsx'
import { DmDashboard, DmTools } from './DmPanel.jsx'
import { Banner } from './art.jsx'
import { hpStatus } from './model.js'
import { Btn, Field } from './ui.jsx'

// Tiny router: the part after the # in the address decides the screen.
//   #/             home          #/player        pick a character
//   #/player/ID    player sheet  #/dm            DM dashboard   #/dm/ID  DM view of a sheet
function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  const [parts, setParts] = useState(read)
  useEffect(() => {
    const on = () => setParts(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return parts
}
const go = (path) => { window.location.hash = path }

export default function App() {
  const auth = useAuth()
  const [roleRoute, id] = useRoute()

  if (auth.loading) {
    return (
      <div className="page home">
        <div className="hero">
          <img src={`${import.meta.env.BASE_URL}art/watermark_astrolabe.png`} alt="" className="hero-wm" />
          <h1>Nirn Adventurer's Folio</h1>
          <p>Opening the Elder Scrolls…</p>
        </div>
      </div>
    )
  }

  if (!auth.user) return <AuthScreen />

  if (roleRoute === 'player' && id) {
    return <CharacterSheet charId={id} onBack={() => go('#/player')} backLabel="My Characters" />
  }
  if (roleRoute === 'player') return <PlayerPicker auth={auth} />
  if (roleRoute === 'dm') return <DmGate id={id} auth={auth} />
  return <Home auth={auth} />
}

function AuthScreen() {
  const [mode, setMode] = useState('signin') // 'signin' | 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'signin') {
        await signIn(email, password)
      } else {
        const res = await signUp(email, password, name)
        if (!res.session) {
          setInfo('Account created! Check your email to confirm, then sign in.')
          setMode('signin')
        }
      }
    } catch (ex) {
      setErr(ex.message || 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page home">
      <div className="hero">
        <img src={`${import.meta.env.BASE_URL}art/watermark_astrolabe.png`} alt="" className="hero-wm" />
        <h1>Nirn Adventurer's Folio</h1>
        <p>Live Campaign Sheets · Synchronized Across Tamriel</p>
      </div>
      <Banner />

      <form className="section auth-card" onSubmit={submit}>
        <div className="subtabs auth-tabs">
          <button type="button" className={`subtab ${mode === 'signin' ? 'on' : ''}`} onClick={() => { setMode('signin'); setErr('') }}>
            Sign In
          </button>
          <button type="button" className={`subtab ${mode === 'signup' ? 'on' : ''}`} onClick={() => { setMode('signup'); setErr('') }}>
            Create Account
          </button>
        </div>

        {mode === 'signup' && (
          <Field label="Your Name (e.g. Reza, Sara, Afshin)" value={name} onChange={setName} placeholder="Player name" />
        )}
        <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="adventurer@nirn.com" />
        <Field label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" />

        {err && <p className="warn">{err}</p>}
        {info && <div className="dossier-flash">{info}</div>}

        <Btn kind="good" type="submit" className="full-btn" disabled={busy || !email || !password}>
          {busy ? 'Opening Folio…' : mode === 'signin' ? 'Enter the Folio' : 'Create Player Account'}
        </Btn>
      </form>
    </div>
  )
}

function Home({ auth }) {
  return (
    <div className="page home">
      <header className="top-bar">
        <h1>Nirn Folio</h1>
        <span className="role-pill">{auth.isDm ? '🜲 DM' : '⚔ Player'}</span>
        <Btn kind="small" onClick={signOut}>Sign Out</Btn>
      </header>

      <div className="hero compact-hero">
        <img src={`${import.meta.env.BASE_URL}art/watermark_astrolabe.png`} alt="" className="hero-wm" />
        <h1>Nirn Adventurer's Folio</h1>
        <p>Signed in as <b>{auth.profile?.display_name || auth.user.email}</b></p>
      </div>
      <Banner />

      {auth.syncError && (
        <div className="section">
          <p className="warn">{auth.syncError}</p>
          <Btn kind="small" onClick={refreshData}>Retry Sync</Btn>
        </div>
      )}

      <button className="big-choice" onClick={() => go('#/player')}>
        <b>{auth.isDm ? 'Player View' : 'My Character Sheet'}</b>
        <span>{auth.isDm ? 'Preview sheets as a player' : 'Open your live synced character'}</span>
      </button>

      {auth.isDm && (
        <button className="big-choice dm" onClick={() => go('#/dm')}>
          <b>Dungeon Master Sanctum</b>
          <span>Live party dashboard, Equipment Dossier &amp; Secret Notes</span>
        </button>
      )}

      <p className="footer-note">Connected live to Supabase · changes sync across phones</p>
    </div>
  )
}

function PlayerPicker({ auth }) {
  const chars = useCharacters()
  const [creating, setCreating] = useState(false)

  const handleCreate = async () => {
    setCreating(true)
    try {
      const id = await createCharacter(auth.user.id)
      go(`#/player/${id}`)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="page">
      <header className="top-bar">
        <button className="back" onClick={() => go('#/')} aria-label="Home">‹</button>
        <h1>My Characters</h1>
        <Btn kind="small" onClick={signOut}>Sign Out</Btn>
      </header>

      {auth.dataLoading && <p className="empty">Loading your folio…</p>}

      <div className="picker">
        {chars.map((c) => {
          const st = hpStatus(c.hp)
          return (
            <button key={c.id} className="pick" onClick={() => go(`#/player/${c.id}`)}>
              <div className="avatar">{c.bio.portrait ? <img src={c.bio.portrait} alt="" /> : (c.name || '?')[0]}</div>
              <div className="pick-text">
                <b>{c.name}</b>
                <small>{[c.race, c.class, `Lv ${c.level}`].filter(Boolean).join(' · ') || 'New Adventurer'}</small>
                <small>Player: {c.player || auth.profile?.display_name || '—'}</small>
              </div>
              <span className={`badge ${st.key}`}>{c.hp.current}/{c.hp.max}</span>
            </button>
          )
        })}

        {!auth.dataLoading && chars.length === 0 && (
          <div className="section">
            <p className="empty">
              No character is assigned to your account yet. Create a new character below, or ask Afshin (the DM) to assign your hero to <b>{auth.user.email}</b>.
            </p>
          </div>
        )}

        <Btn kind="add" onClick={handleCreate} disabled={creating}>
          {creating ? 'Creating…' : '＋ Create New Character'}
        </Btn>
      </div>
    </div>
  )
}

function DmGate({ id, auth }) {
  if (!auth.isDm) {
    return (
      <div className="page home">
        <header className="top-bar">
          <button className="back" onClick={() => go('#/')} aria-label="Home">‹</button>
          <h1>Dungeon Master Sanctum</h1>
        </header>
        <div className="section">
          <h3>Restricted Area</h3>
          <p className="warn">Your account ({auth.user.email}) has the Player role. Only the Dungeon Master account can access the DM Sanctum.</p>
          <Btn onClick={() => go('#/')}>Return Home</Btn>
        </div>
      </div>
    )
  }
  if (id) {
    return <CharacterSheet charId={id} mode="dm" onBack={() => go('#/dm')} backLabel="Dashboard" dmTools={<DmTools charId={id} />} />
  }
  return <DmDashboard onOpen={(cid) => go(`#/dm/${cid}`)} onHome={() => go('#/')} />
}
