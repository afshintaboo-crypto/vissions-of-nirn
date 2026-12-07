import React, { useEffect, useRef, useState } from 'react'
import { useCharacter, patchCharacter } from './store.js'
import { IronFrame } from './art.jsx'
import { Toast } from './ui.jsx'
import { hpStatus, STANDINGS } from './model.js'
import CombatTab from './tabs/CombatTab.jsx'
import FeaturesTab from './tabs/FeaturesTab.jsx'
import GearTab from './tabs/GearTab.jsx'
import GrimoireTab from './tabs/GrimoireTab.jsx'

const TABS = [
  { key: 'combat', label: 'Combat', long: 'Combat & Vitals', icon: '⚔', Comp: CombatTab },
  { key: 'faith', label: 'Faith', long: 'Features & Faith', icon: '✠', Comp: FeaturesTab },
  { key: 'gear', label: 'Gear', long: 'Gear & Wealth', icon: '⛁', Comp: GearTab },
  { key: 'grimoire', label: 'Grimoire', long: 'Grimoire & Bio', icon: '☾', Comp: GrimoireTab },
]

// `dmTools` is an optional block shown above the sheet when the DM is looking at it.
export default function CharacterSheet({ charId, onBack, backLabel = 'Back', dmTools = null, mode = 'player' }) {
  const char = useCharacter(charId)
  const [tab, setTab] = useState('combat')
  const [toasts, setToasts] = useState([])
  const prev = useRef(null)

  const pushToast = (text, kind) => {
    const id = Math.random()
    setToasts((t) => [...t, { id, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }

  // Watch for changes (from this phone OR from the DM) and announce important ones
  useEffect(() => {
    if (!char) return
    const p = prev.current
    if (p && p.id === char.id) {
      if (char.stress > p.stress && char.resolve < p.resolve) {
        pushToast(`Stress reached ${char.stress}: Resolve −${p.resolve - char.resolve} (now ${char.resolve}/6)`, 'bad')
      }
      const a = hpStatus(p.hp).key, b = hpStatus(char.hp).key
      if (a !== b && (b === 'bloodied' || b === 'critical' || b === 'down')) pushToast(b === 'down' ? 'Down! Death saves begin.' : `${b === 'bloodied' ? 'Bloodied' : 'Critical'}!`, 'bad')
    }
    prev.current = { id: char.id, resolve: char.resolve, stress: char.stress, hp: char.hp }
  }, [char])

  useEffect(() => { window.scrollTo({ top: 0 }) }, [tab, charId])

  if (!char) {
    return <div className="page"><p className="empty">Character not found.</p><button className="btn" onClick={onBack}>{backLabel}</button></div>
  }

  const edit = (fn) => patchCharacter(charId, fn)
  const Active = TABS.find((t) => t.key === tab)
  const st = hpStatus(char.hp)
  const standing = STANDINGS.find((s) => s.value === char.standing)

  return (
    <div className={`sheet mode-${mode}`}>
      <header className="sheet-head">
        <button className="back" onClick={onBack} aria-label={backLabel}>‹</button>
        <div className="head-name">
          <b>{char.name || 'Unnamed'}</b>
          <small>{[char.race, char.class, char.level ? `Lv ${char.level}` : ''].filter(Boolean).join(' · ')}</small>
        </div>
        <div className="head-pills">
          <span className={`pill hp ${st.key}`}>♥ {char.hp.current}/{char.hp.max}</span>
          <span className="pill">AC {char.ac}</span>
          <span className="pill stress">◈ {char.stress}</span>
          <span className="pill resolve">✦ {char.resolve}</span>
        </div>
      </header>

      <main className="page">
        {dmTools}
        <IronFrame>
          <h2 className="page-title">{Active.long}</h2>
          <Active.Comp char={char} edit={edit} />
        </IronFrame>
        <p className="footer-note">{standing ? `Standing: ${standing.label}` : ''} · changes save automatically</p>
      </main>

      <Toast messages={toasts} />

      <nav className="tabbar" aria-label="Character sheet pages">
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>
            <span className="ti">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
