import React, { useEffect, useState } from 'react'
import {
  useAuth, useCharacters, createCharacter, joinAsPlayer,
  enterExistingProfile, joinAsDm, signOut, refreshData,
} from './store.js'
import CharacterSheet from './CharacterSheet.jsx'
import { DmDashboard, DmTools } from './DmPanel.jsx'
import { hpStatus, num, clamp, STANDINGS } from './model.js'
import { Btn, Field, Divider, Badge, EmptyState } from './ui.jsx'
import { Icon, AstrolabeCrest } from './icons.jsx'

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
  const [roleRoute, id, tabParam] = useRoute()

  if (!auth.user) return <AuthScreen auth={auth} />

  if (roleRoute === 'player' && id) {
    return (
      <CharacterSheet
        charId={id}
        initialTab={tabParam}
        onBack={() => go('#/player')}
        backLabel="Roster"
      />
    )
  }
  if (roleRoute === 'player') return <PlayerPicker auth={auth} />
  if (roleRoute === 'dm') return <DmGate id={id} tabParam={tabParam} auth={auth} />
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
    <div className="shell auth-shell">
      <div className="auth-stage">
        <div className="hero-crest">
          <AstrolabeCrest size={54} className="crest-svg" />
          <span className="hero-kicker">Tamriel Campaign Companion</span>
          <h1>Nirn Adventurer&apos;s Folio</h1>
          <p className="hero-sub">Synchronized Character Sheets &amp; Dungeon Master Sanctum</p>
        </div>

        <Divider />

        <div className="panel auth-panel">
          <div className="seg auth-seg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'player'}
              className={`seg-btn ${tab === 'player' ? 'on' : ''}`}
              onClick={() => { setTab('player'); setErr('') }}
            >
              <Icon name="combat" size={14} />
              <span>Player</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'dm'}
              className={`seg-btn ${tab === 'dm' ? 'on' : ''}`}
              onClick={() => { setTab('dm'); setErr('') }}
            >
              <Icon name="crown" size={14} />
              <span>Dungeon Master</span>
            </button>
          </div>

          {tab === 'player' ? (
            <form className="auth-form" onSubmit={handlePlayer}>
              <Field
                label="Player Name (No Password Required)"
                value={name}
                onChange={setName}
                placeholder="e.g. Reza, Sara, Navid…"
                autoFocus
              />
              {err && <p className="alert-box danger"><Icon name="warn" size={14} /> {err}</p>}
              <Btn kind="gold" type="submit" className="full-btn" disabled={busy || !name.trim()}>
                {busy ? 'Opening Folio…' : 'Enter as Player'}
              </Btn>

              {playerProfiles.length > 0 && (
                <div className="existing-players">
                  <Divider label="Or Select Existing Player" />
                  <div className="chip-row center">
                    {playerProfiles.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="chip"
                        disabled={busy}
                        onClick={() => handleExisting(p)}
                      >
                        <Icon name="user" size={12} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </form>
          ) : (
            <form className="auth-form" onSubmit={handleDm}>
              <Field
                label="DM Passphrase"
                type="password"
                value={dmCode}
                onChange={setDmCode}
                placeholder="Enter passphrase"
                autoFocus
              />
              {err && <p className="alert-box danger"><Icon name="warn" size={14} /> {err}</p>}
              <Btn kind="danger" type="submit" className="full-btn" disabled={busy || !dmCode.trim()}>
                {busy ? 'Unlocking Sanctum…' : 'Enter Dungeon Master Sanctum'}
              </Btn>
              <p className="hint-note">Who knows! Maybe Ma&apos;iq</p>
            </form>
          )}
        </div>

        <p className="footer-note">Live cloud sync via Supabase · Offline PWA ready</p>
      </div>
    </div>
  )
}

function Home({ auth }) {
  return (
    <div className="shell">
      <header className="app-bar">
        <div className="app-bar-inner">
          <div className="brand-lockup">
            <Icon name="diamond" size={16} className="txt-gold" />
            <span className="brand-title">Nirn Folio</span>
          </div>
          <div className="app-bar-right">
            <Badge tone={auth.isDm ? 'gold' : 'silver'} icon={auth.isDm ? 'crown' : 'combat'}>
              {auth.isDm ? 'Dungeon Master' : auth.profile?.name}
            </Badge>
            <Btn kind="ghost small" icon="signOut" onClick={signOut}>Switch</Btn>
          </div>
        </div>
      </header>

      <main className="page narrow-page">
        <div className="hero-crest compact">
          <AstrolabeCrest size={44} className="crest-svg" />
          <h1>Nirn Adventurer&apos;s Folio</h1>
          <p className="hero-sub">Signed in as <b>{auth.profile?.name}</b></p>
        </div>

        <Divider />

        {auth.syncError && (
          <div className="alert-box danger mb-md">
            <Icon name="warn" size={15} />
            <span>{auth.syncError}</span>
            <Btn kind="small ghost" icon="refresh" onClick={refreshData}>Retry</Btn>
          </div>
        )}

        <div className="portal-grid">
          <button type="button" className="portal-card" onClick={() => go('#/player')}>
            <div className="portal-ico">
              <Icon name="overview" size={24} />
            </div>
            <div className="portal-copy">
              <b>{auth.isDm ? 'Player Character Roster' : 'My Character Sheets'}</b>
              <span>{auth.isDm ? 'Preview and inspect sheets from the player perspective' : 'Open your live synchronized Tamrielic character folio'}</span>
            </div>
            <Icon name="forward" size={18} className="portal-arrow" />
          </button>

          {auth.isDm && (
            <button type="button" className="portal-card dm" onClick={() => go('#/dm')}>
              <div className="portal-ico gold">
                <Icon name="crown" size={24} />
              </div>
              <div className="portal-copy">
                <b>Dungeon Master Sanctum</b>
                <span>Live party overview, Equipment Dossier, Homebrew Forge &amp; Secret Notes</span>
              </div>
              <Icon name="forward" size={18} className="portal-arrow" />
            </button>
          )}
        </div>

        <p className="footer-note">Connected live to Supabase · Changes synchronize automatically across devices</p>
      </main>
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
    <div className="shell">
      <header className="app-bar">
        <div className="app-bar-inner">
          <div className="app-bar-left">
            <button type="button" className="back-btn" onClick={() => go('#/')} aria-label="Home">
              <Icon name="back" size={18} />
            </button>
            <div className="app-bar-titles">
              <h1>{auth.profile?.name}&apos;s Roster</h1>
              <small>{chars.length} {chars.length === 1 ? 'Character' : 'Characters'}</small>
            </div>
          </div>
          <div className="app-bar-right">
            <Btn kind="gold small" icon="plus" onClick={handleCreate} disabled={creating}>
              {creating ? 'Creating…' : 'New Character'}
            </Btn>
            <Btn kind="ghost small" icon="signOut" onClick={signOut}>Switch</Btn>
          </div>
        </div>
      </header>

      <main className="page medium-page">
        {auth.syncError && (
          <div className="alert-box danger mb-md">
            <Icon name="warn" size={15} />
            <span>{auth.syncError}</span>
            <Btn kind="small ghost" icon="refresh" onClick={refreshData}>Retry</Btn>
          </div>
        )}

        {auth.dataLoading && (
          <div className="loading-strip">
            <Icon name="refresh" size={16} className="spin" />
            <span>Loading your folio from Tamriel…</span>
          </div>
        )}

        {!auth.dataLoading && chars.length === 0 ? (
          <div className="panel">
            <EmptyState
              icon="overview"
              title={`No character assigned to ${auth.profile?.name} yet`}
              hint="Create a new character below, or ask Afshin (the DM) to assign your hero to your player profile."
              action={
                <Btn kind="gold" icon="plus" onClick={handleCreate} disabled={creating}>
                  {creating ? 'Creating…' : 'Create New Character'}
                </Btn>
              }
            />
          </div>
        ) : (
          <div className="roster-grid">
            {chars.map((c) => {
              const st = hpStatus(c.hp)
              const pct = clamp((num(c.hp.current) / Math.max(1, num(c.hp.max))) * 100, 0, 100)
              const standing = STANDINGS.find((s) => s.value === c.standing)
              return (
                <button
                  type="button"
                  key={c.id}
                  className={`roster-card state-${st.key}`}
                  onClick={() => go(`#/player/${c.id}`)}
                >
                  <div className="roster-top">
                    <div className="avatar md">
                      {c.bio.portrait ? <img src={c.bio.portrait} alt="" /> : <span>{(c.name || '?')[0]}</span>}
                    </div>
                    <div className="roster-id">
                      <b>{c.name || 'Unnamed Adventurer'}</b>
                      <small>{[c.race, c.class, c.level ? `Lv ${c.level}` : ''].filter(Boolean).join(' · ') || 'New Adventurer'}</small>
                      {c.birthsign && <small className="muted"><Icon name="constellation" size={11} /> {c.birthsign}</small>}
                    </div>
                    <Badge tone={st.key === 'healthy' ? 'good' : st.key === 'bloodied' ? 'warn' : 'danger'}>
                      {st.label}
                    </Badge>
                  </div>

                  <div className="roster-hp-bar">
                    <span className={`fill state-${st.key}`} style={{ width: `${pct}%` }} />
                  </div>

                  <div className="roster-metrics num">
                    <span><Icon name="health" size={12} className="txt-health" /> {c.hp.current}/{c.hp.max}</span>
                    <span><Icon name="shield" size={12} className="txt-silver" /> AC {c.ac}</span>
                    <span><Icon name="stress" size={12} className="txt-amber" /> {c.stress}</span>
                    <span><Icon name="resolve" size={12} className="txt-stamina" /> {c.resolve}</span>
                    {standing && <span className="roster-standing">{standing.label}</span>}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

function DmGate({ id, tabParam, auth }) {
  if (!auth.isDm) {
    return (
      <div className="shell">
        <header className="app-bar">
          <div className="app-bar-inner">
            <div className="app-bar-left">
              <button type="button" className="back-btn" onClick={() => go('#/')} aria-label="Home">
                <Icon name="back" size={18} />
              </button>
              <h1>Dungeon Master Sanctum</h1>
            </div>
          </div>
        </header>
        <main className="page narrow-page">
          <div className="panel">
            <EmptyState
              icon="lock"
              title="Restricted Sanctum"
              hint={`You are currently entered as Player (${auth.profile?.name}). Switch accounts to enter with the DM passphrase.`}
              action={
                <Btn kind="gold" icon="signOut" onClick={() => { signOut(); go('#/') }}>
                  Switch Account
                </Btn>
              }
            />
          </div>
        </main>
      </div>
    )
  }
  if (id) {
    return (
      <CharacterSheet
        charId={id}
        initialTab={tabParam}
        mode="dm"
        onBack={() => go('#/dm')}
        backLabel="Sanctum"
        dmTools={<DmTools charId={id} />}
      />
    )
  }
  return <DmDashboard onOpen={(cid) => go(`#/dm/${cid}`)} onHome={() => go('#/')} />
}
