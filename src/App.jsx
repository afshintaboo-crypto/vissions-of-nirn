import React, { useEffect, useState } from 'react'
import { useAuth, useCharacters, createCharacter, joinAsPlayer, enterExistingProfile, joinAsDm, signOut, refreshData } from './store.js'
import CharacterSheet from './CharacterSheet.jsx'
import { DmDashboard, DmTools } from './DmPanel.jsx'
import { Banner } from './art.jsx'
import { hpStatus } from './model.js'
import { Btn, Field } from './ui.jsx'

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

  if (!auth.user) return <AuthScreen auth={auth} />

  if (roleRoute === 'player' && id) {
    return <CharacterSheet charId={id} onBack={() => go('#/player')} backLabel="My Characters" />
  }
  if (roleRoute === 'player') return <PlayerPicker auth={auth} />
  if (roleRoute === 'dm') return <DmGate id={id} auth={auth} />
  return <Home auth={auth} />
}

function AuthScreen({ auth }) {
  const [tab, setTab] = useState('player') // 'player' | 'dm'
  const [name, setName] = useState('')
  const [dmCode, setDmCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const playerProfiles = (auth.profiles || []).filter((p) => p.role !== 'dm')

  const handlePlayer = async (e) => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      await joinAsPlayer(name)
      go('#/player')
    } catch (ex) {
      setErr(ex.message || 'Could not enter.')
    } finally {
      setBusy(false)
    }
  }

  const handleExisting = async (p) => {
    setErr('')
    setBusy(true)
    try {
      await enterExistingProfile(p)
      go('#/player')
    } catch (ex) {
      setErr(ex.message || 'Could not enter.')
    } finally {
      setBusy(false)
    }
  }

  const handleDm = async (e) => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      await joinAsDm(dmCode)
      go('#/dm')
    } catch (ex) {
      setErr(ex.message || 'Could not enter DM Sanctum.')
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

      <div className="section auth-card">
        <div className="subtabs auth-tabs">
          <button type="button" className={`subtab ${tab === 'player' ? 'on' : ''}`} onClick={() => { setTab('player'); setErr('') }}>
            ⚔ Player
          </button>
          <button type="button" className={`subtab ${tab === 'dm' ? 'on' : ''}`} onClick={() => { setTab('dm'); setErr('') }}>
            🜲 Dungeon Master
          </button>
        </div>

        {tab === 'player' ? (
          <form onSubmit={handlePlayer}>
            <Field
              label="Enter Your Name (No password needed)"
              value={name}
              onChange={setName}
              placeholder="e.g. Reza, Sara, Navid…"
            />
            {err && <p className="warn">{err}</p>}
            <Btn kind="good" type="submit" className="full-btn" disabled={busy || !name.trim()}>
              {busy ? 'Opening Folio…' : 'Enter as Player'}
            </Btn>

            {playerProfiles.length > 0 && (
              <div className="existing-players">
                <h4>Or tap your name</h4>
                <div className="chip-row">
                  {playerProfiles.map((p) => (
                    <button key={p.id} type="button" className="chip" disabled={busy} onClick={() => handleExisting(p)}>
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleDm}>
            <Field
              label="DM Passphrase"
              type="password"
              value={dmCode}
              onChange={setDmCode}
              placeholder="Enter passphrase"
            />
            {err && <p className="warn">{err}</p>}
            <Btn kind="danger" type="submit" className="full-btn" disabled={busy || !dmCode.trim()}>
              {busy ? 'Unlocking Sanctum…' : 'Enter Dungeon Master Sanctum'}
            </Btn>
            <p className="hint">Who knows! Maybe Ma&apos;iq</p>
          </form>
        )}
      </div>
    </div>
  )
}

function Home({ auth }) {
  return (
    <div className="page home">
      <header className="top-bar">
        <h1>Nirn Folio</h1>
        <span className="role-pill">{auth.isDm ? '🜲 DM' : '⚔ Player'}</span>
        <Btn kind="small" onClick={signOut}>Switch</Btn>
      </header>

      <div className="hero compact-hero">
        <img src={`${import.meta.env.BASE_URL}art/watermark_astrolabe.png`} alt="" className="hero-wm" />
        <h1>Nirn Adventurer's Folio</h1>
        <p>Signed in as <b>{auth.profile?.name}</b></p>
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
        <h1>{auth.profile?.name}'s Characters</h1>
        <Btn kind="small" onClick={signOut}>Switch</Btn>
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
                <small>Player: {c.player || auth.profile?.name || '—'}</small>
              </div>
              <span className={`badge ${st.key}`}>{c.hp.current}/{c.hp.max}</span>
            </button>
          )
        })}

        {!auth.dataLoading && chars.length === 0 && (
          <div className="section">
            <p className="empty">
              No character is assigned to <b>{auth.profile?.name}</b> yet. Create a new character below, or ask Afshin (the DM) to assign your hero to you.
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
          <p className="warn">You are currently entered as Player ({auth.profile?.name}). Tap Switch to enter as Dungeon Master.</p>
          <Btn onClick={() => { signOut(); go('#/') }}>Switch Account</Btn>
        </div>
      </div>
    )
  }
  if (id) {
    return <CharacterSheet charId={id} mode="dm" onBack={() => go('#/dm')} backLabel="Dashboard" dmTools={<DmTools charId={id} />} />
  }
  return <DmDashboard onOpen={(cid) => go(`#/dm/${cid}`)} onHome={() => go('#/')} />
}
