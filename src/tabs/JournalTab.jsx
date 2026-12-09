// ---------------------------------------------------------------
// JournalTab.jsx - Campaign Chronicle, Session Notes & Quest Ledger
// Preserves 100% compatibility with char.bio.notes while adding
// quick-insert chronicle templates and campaign reference context.
// ---------------------------------------------------------------
import React from 'react'
import { Section, Btn, Badge } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { STANDINGS } from '../model.js'

export default function JournalTab({ char, edit, onJumpTab }) {
  const notes = char.bio?.notes || ''
  const wordCount = notes.trim() ? notes.trim().split(/\s+/).length : 0
  const standing = STANDINGS.find((s) => s.value === char.standing) || STANDINGS[2]

  const appendTemplate = (heading) => {
    const stamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    const prefix = notes.trim() ? `${notes.trimEnd()}\n\n` : ''
    edit((d) => {
      d.bio.notes = `${prefix}— ${heading} (${stamp}) —\n`
    })
  }

  return (
    <div className="tab-grid-journal">
      {/* Main Chronicle Ledger */}
      <Section
        title="Adventurer's Chronicle"
        subtitle="Session logs, quest objectives, leads, and discoveries"
        icon="journal"
        right={<span className="num muted-inline">{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>}
      >
        <div className="journal-toolbar">
          <Btn kind="ghost small" icon="plus" onClick={() => appendTemplate('Session Entry')}>
            Session Entry
          </Btn>
          <Btn kind="ghost small" icon="flag" onClick={() => appendTemplate('Quest Objective')}>
            Quest Objective
          </Btn>
          <Btn kind="ghost small" icon="compass" onClick={() => appendTemplate('Discovery')}>
            Discovery
          </Btn>
        </div>

        <textarea
          className="journal-editor"
          rows={18}
          value={notes}
          placeholder="Record quests, rumors, debts, clues, important names, and session chronicles across Tamriel…"
          aria-label="Character Journal and Notes"
          onChange={(e) => edit((d) => { d.bio.notes = e.target.value })}
        />
      </Section>

      {/* Side Reference Column */}
      <div className="col-stack">
        <Section
          title="Active Leads & Factions"
          icon="factions"
          right={<Btn kind="ghost small" onClick={() => onJumpTab('biography')}>Edit</Btn>}
        >
          {(char.bio?.allies || []).length === 0 ? (
            <p className="muted-inline">No factions or allies listed yet.</p>
          ) : (
            <div className="ref-list">
              {char.bio.allies.map((a) => (
                <div key={a.id} className="ref-row">
                  <div className="ref-top">
                    <b>{a.name}</b>
                    {a.standing && <Badge tone="gold">{a.standing}</Badge>}
                  </div>
                  {a.notes && <small>{a.notes}</small>}
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="Divine Standing & Oaths" icon="shrine">
          <div className="ref-list">
            <div className="ref-row">
              <div className="ref-top">
                <b>{char.deity || 'No Patron Deity'}</b>
                <Badge tone={standing.value > 0 ? 'gold' : standing.value < 0 ? 'danger' : 'neutral'}>
                  {standing.label}
                </Badge>
              </div>
              {char.favorNote && <small>{char.favorNote}</small>}
            </div>
            {(char.features?.tenets || []).map((t) => (
              <div key={t.id} className="ref-row">
                <b>{t.name}</b>
                {t.desc && <small>{t.desc}</small>}
              </div>
            ))}
          </div>
        </Section>

        {(char.features?.afflictions?.length > 0 || char.conditions?.length > 0) && (
          <Section title="Current Burdens" icon="skull">
            <div className="ref-list">
              {(char.features?.afflictions || []).map((a) => (
                <div key={a.id} className="ref-row danger">
                  <b><Icon name="skull" size={12} /> {a.name}</b>
                  {a.desc && <small>{a.desc}</small>}
                </div>
              ))}
              {char.conditions?.length > 0 && (
                <div className="chip-row mt-xs">
                  {char.conditions.map((c) => <Badge key={c} tone="danger">{c}</Badge>)}
                </div>
              )}
            </div>
          </Section>
        )}
      </div>
    </div>
  )
}
