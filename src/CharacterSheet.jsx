import React, { useEffect, useRef, useState } from 'react'
import { useCharacter, patchCharacter, useSaveState } from './store.js'
import { Toast, Btn, Badge } from './ui.jsx'
import { Icon } from './icons.jsx'
import { DiceBanner, DiceTrayPanel } from './DiceRoller.jsx'
import { setDiceTrayOpen, useDiceLog } from './dice.js'
import {
  hpStatus, STANDINGS, STRESS_MAX, RESOLVE_MAX,
  num, clamp, hasSpellcasting,
} from './model.js'

import OverviewTab from './tabs/OverviewTab.jsx'
import AttributesTab from './tabs/AttributesTab.jsx'
import CombatTab from './tabs/CombatTab.jsx'
import MagicAbilitiesTab from './tabs/MagicAbilitiesTab.jsx'
import GearTab from './tabs/GearTab.jsx'
import BiographyTab from './tabs/BiographyTab.jsx'
import JournalTab from './tabs/JournalTab.jsx'

export const SHEET_TABS = [
  { key: 'overview', label: 'Overview', icon: 'overview', Comp: OverviewTab },
  { key: 'attributes', label: 'Attributes & Skills', short: 'Attributes', icon: 'attributes', Comp: AttributesTab },
  { key: 'combat', label: 'Combat', icon: 'combat', Comp: CombatTab },
  { key: 'magic', label: 'Magic & Abilities', short: 'Magic', icon: 'magic', Comp: MagicAbilitiesTab },
  { key: 'inventory', label: 'Inventory & Gear', short: 'Inventory', icon: 'inventory', Comp: GearTab },
  { key: 'biography', label: 'Biography', icon: 'biography', Comp: BiographyTab },
  { key: 'journal', label: 'Journal', icon: 'journal', Comp: JournalTab },
]

const VALID_KEYS = new Set(SHEET_TABS.map((t) => t.key))

function readSavedTab(charId, initialTab) {
  if (initialTab && VALID_KEYS.has(initialTab)) return initialTab
  try {
    const saved = sessionStorage.getItem(`nirn.tab.${charId}`)
    if (saved && VALID_KEYS.has(saved)) return saved
  } catch { /* ignore */ }
  return 'overview'
}

function spellSlotSummary(char) {
  if (!hasSpellcasting(char)) return null
  const slots = char.magic?.slots || {}
  let avail = 0
  let total = 0
  for (let i = 1; i <= 9; i++) {
    const m = num(slots[i]?.max, 0)
    const u = num(slots[i]?.used, 0)
    total += m
    avail += Math.max(0, m - u)
  }
  const pm = num(char.magic?.pact?.max, 0)
  const pu = num(char.magic?.pact?.used, 0)
  total += pm
  avail += Math.max(0, pm - pu)
  if (total === 0) return null
  return { avail, total }
}

export default function CharacterSheet({ charId, initialTab, onBack, backLabel = 'Back', dmTools = null, mode = 'player' }) {
  const char = useCharacter(charId)
  const saveState = useSaveState()
  const { trayOpen } = useDiceLog()
  const [tab, setTabState] = useState(() => readSavedTab(charId, initialTab))
  const [toasts, setToasts] = useState([])
  const prev = useRef(null)

  const setTab = (next) => {
    if (!VALID_KEYS.has(next)) return
    setTabState(next)
    try { sessionStorage.setItem(`nirn.tab.${charId}`, next) } catch { /* ignore */ }
  }

  useEffect(() => {
    setTabState(readSavedTab(charId, initialTab))
  }, [charId, initialTab])

  const pushToast = (text, kind) => {
    const id = Math.random()
    setToasts((t) => [...t, { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }

  // Watch for important state changes (local or live from DM)
  useEffect(() => {
    if (!char) return
    const p = prev.current
    if (p && p.id === char.id) {
      if (char.stress > p.stress && char.resolve < p.resolve) {
        pushToast(`Stress reached ${char.stress}: Resolve −${p.resolve - char.resolve} (now ${char.resolve}/${RESOLVE_MAX})`, 'bad')
      }
      const a = hpStatus(p.hp).key
      const b = hpStatus(char.hp).key
      if (a !== b && (b === 'bloodied' || b === 'critical' || b === 'down')) {
        pushToast(b === 'down' ? 'Character Down — Death saves begin.' : `${b === 'bloodied' ? 'Bloodied (≤50% HP)' : 'Critical (≤25% HP)'}`, 'bad')
      }
    }
    prev.current = { id: char.id, resolve: char.resolve, stress: char.stress, hp: char.hp }
  }, [char])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [tab, charId])

  if (!char) {
    return (
      <div className="shell">
        <main className="page narrow-page">
          <div className="panel">
            <p className="empty-title">Character not found or still loading…</p>
            <Btn kind="ghost" icon="back" onClick={onBack}>{backLabel}</Btn>
          </div>
        </main>
      </div>
    )
  }

  const edit = (fn) => patchCharacter(charId, fn)
  const Active = SHEET_TABS.find((t) => t.key === tab) || SHEET_TABS[0]
  const st = hpStatus(char.hp)
  const hpPct = clamp((num(char.hp.current) / Math.max(1, num(char.hp.max))) * 100, 0, 100)
  const standing = STANDINGS.find((s) => s.value === char.standing)
  const slotInfo = spellSlotSummary(char)
  const condCount = (char.conditions?.length || 0) + (char.features?.afflictions?.length || 0)

  return (
    <div className={`sheet-shell mode-${mode}`}>
      {/* Persistent Compact Character Summary Header */}
      <header className="char-header">
        <div className="char-header-top">
          <div className="ch-identity">
            <button type="button" className="back-btn" onClick={onBack} aria-label={backLabel} title={backLabel}>
              <Icon name="back" size={18} />
            </button>
            <button
              type="button"
              className="avatar sm ch-avatar"
              onClick={() => setTab('biography')}
              title="View portrait & biography"
            >
              {char.bio?.portrait ? (
                <img src={char.bio.portrait} alt={char.name} />
              ) : (
                <span>{(char.name || '?')[0]}</span>
              )}
            </button>
            <div className="ch-name-block">
              <div className="ch-name-row">
                <h1>{char.name || 'Unnamed Adventurer'}</h1>
                {mode === 'dm' && <Badge tone="gold" icon="crown">DM View</Badge>}
              </div>
              <small className="ch-subtitle">
                {[char.race, char.class, char.subclass, char.level ? `Lv ${char.level}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </div>
          </div>

          <div className="ch-vitals">
            <button
              type="button"
              className={`ch-hp-chip state-${st.key}`}
              onClick={() => setTab('combat')}
              title={`Hit Points: ${char.hp.current}/${char.hp.max}${num(char.hp.temp) > 0 ? ` (+${char.hp.temp} temp)` : ''} — ${st.label}`}
            >
              <div className="ch-hp-top num">
                <Icon name="health" size={12} />
                <b>{char.hp.current}</b>
                <span>/{char.hp.max}</span>
                {num(char.hp.temp) > 0 && <em className="temp">+{char.hp.temp}</em>}
              </div>
              <div className="ch-hp-bar">
                <span style={{ width: `${hpPct}%` }} />
              </div>
            </button>

            <div className="ch-stat-pill num" title="Armor Class">
              <Icon name="shield" size={12} className="txt-silver" />
              <span>AC</span>
              <b>{char.ac}</b>
            </div>

            {slotInfo && (
              <button
                type="button"
                className="ch-stat-pill magicka num"
                onClick={() => setTab('magic')}
                title="Available Spell Slots"
              >
                <Icon name="magicka" size={12} />
                <b>{slotInfo.avail}/{slotInfo.total}</b>
              </button>
            )}

            <button
              type="button"
              className="ch-stat-pill stress num"
              onClick={() => setTab('combat')}
              title={`Stress ${char.stress}/${STRESS_MAX} · Resolve ${char.resolve}/${RESOLVE_MAX}`}
            >
              <Icon name="stress" size={12} />
              <b>{char.stress}</b>
              <span className="sep">/</span>
              <Icon name="resolve" size={12} className="txt-stamina" />
              <b className="txt-stamina">{char.resolve}</b>
            </button>

            {condCount > 0 && (
              <button
                type="button"
                className="ch-cond-pill"
                onClick={() => setTab('combat')}
                title={[...(char.conditions || []), ...(char.features?.afflictions || []).map((a) => a.name)].join(', ')}
              >
                <Icon name="warn" size={12} />
                <span className="num">{condCount}</span>
              </button>
            )}

            <button
              type="button"
              className={`ch-dice-btn ${trayOpen ? 'on' : ''}`}
              onClick={() => setDiceTrayOpen((o) => !o)}
              aria-label="Toggle Dice Roller"
              title="Dice Roller"
            >
              <Icon name="d20" size={16} />
            </button>
          </div>
        </div>

        {/* Character Sheet Navigation Tabs */}
        <nav className="sheet-tabs" aria-label="Character sheet sections" role="tablist">
          <div className="sheet-tabs-inner">
            {SHEET_TABS.map((t) => {
              const active = tab === t.key
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`sheet-tab ${active ? 'on' : ''}`}
                  onClick={() => setTab(t.key)}
                >
                  <Icon name={t.icon} size={15} />
                  <span className="tab-full">{t.label}</span>
                  <span className="tab-short">{t.short || t.label}</span>
                </button>
              )
            })}
          </div>
        </nav>
      </header>

      {/* Main Sheet Content */}
      <main className="sheet-main">
        {dmTools}

        <div className="sheet-canvas" role="tabpanel" aria-label={Active.label}>
          <Active.Comp char={char} edit={edit} onJumpTab={setTab} />
        </div>

        <footer className="sheet-footer">
          <span className="sync-indicator">
            <span className={`sync-dot ${saveState.status}`} />
            {saveState.status === 'saving'
              ? 'Saving to cloud…'
              : saveState.status === 'error'
                ? 'Sync issue — retrying'
                : 'Synced automatically'}
          </span>
          {standing && (
            <span className="footer-standing">
              <Icon name="shrine" size={12} /> {char.deity && char.deity.trim().toLowerCase() !== 'none' ? char.deity : 'Divine'} Standing: {standing.label}
            </span>
          )}
        </footer>
      </main>

      <DiceBanner />
      <DiceTrayPanel />
      <Toast messages={toasts} />
    </div>
  )
}
