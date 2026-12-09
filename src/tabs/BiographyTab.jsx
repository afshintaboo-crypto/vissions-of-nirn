// ---------------------------------------------------------------
// BiographyTab.jsx - Portrait, Appearance, Psychology, Faith & Factions
// ---------------------------------------------------------------
import React, { useRef } from 'react'
import { Section, Field, TextArea, Btn, ListEditor, Badge } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { blank, STANDINGS } from '../model.js'

function resizeImage(file, max = 560) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => {
      const img = new Image()
      img.onerror = reject
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height))
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        resolve(c.toDataURL('image/jpeg', 0.84))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

export default function BiographyTab({ char, edit }) {
  const fileInput = useRef(null)
  const app = char.bio?.appearance || {}
  const standing = STANDINGS.find((s) => s.value === char.standing) || STANDINGS[2]

  const setApp = (key) => (v) => edit((d) => { d.bio.appearance[key] = v })
  const setBio = (key) => (v) => edit((d) => { d.bio[key] = v })

  return (
    <div className="tab-grid-two">
      {/* Left Column: Portrait & Physical Appearance */}
      <div className="col-stack">
        <Section title="Character Portrait & Heritage" icon="user">
          <div className="bio-portrait-layout">
            <div className="bio-portrait-frame">
              {char.bio?.portrait ? (
                <img src={char.bio.portrait} alt={`Portrait of ${char.name}`} />
              ) : (
                <div className="bio-portrait-empty">
                  <Icon name="overview" size={28} />
                  <span>No Portrait</span>
                </div>
              )}
            </div>
            <div className="bio-portrait-meta">
              <h3>{char.name || 'Unnamed Adventurer'}</h3>
              <dl className="bio-dl">
                <div><dt>Race</dt><dd>{[char.race, char.subrace && char.subrace !== char.race ? char.subrace : ''].filter(Boolean).join(' · ') || '—'}</dd></div>
                <div><dt>Class</dt><dd>{[char.class, char.subclass].filter(Boolean).join(' — ') || '—'}</dd></div>
                <div><dt>Birthsign</dt><dd>{char.birthsign || '—'}</dd></div>
                <div><dt>Patron</dt><dd>{char.deity || '—'}</dd></div>
              </dl>
              <div className="row-inline mt-sm">
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const data = await resizeImage(file)
                    edit((d) => { d.bio.portrait = data })
                    e.target.value = ''
                  }}
                />
                <Btn kind="gold small" icon="upload" onClick={() => fileInput.current?.click()}>
                  {char.bio?.portrait ? 'Replace Portrait' : 'Upload Portrait'}
                </Btn>
                {char.bio?.portrait && (
                  <Btn kind="danger small" icon="trash" onClick={() => edit((d) => { d.bio.portrait = '' })}>
                    Remove
                  </Btn>
                )}
              </div>
            </div>
          </div>
        </Section>

        <Section title="Physical Appearance" icon="eye">
          <div className="grid3">
            <Field label="Age" value={app.age} onChange={setApp('age')} placeholder="e.g. 34" />
            <Field label="Height" value={app.height} onChange={setApp('height')} placeholder={'e.g. 6\'2"'} />
            <Field label="Weight" value={app.weight} onChange={setApp('weight')} placeholder="e.g. 210 lb" />
            <Field label="Eyes" value={app.eyes} onChange={setApp('eyes')} placeholder="e.g. Pale blue" />
            <Field label="Hair" value={app.hair} onChange={setApp('hair')} placeholder="e.g. Ash blond" />
            <Field label="Skin / Fur / Scales" value={app.skin} onChange={setApp('skin')} placeholder="e.g. Weathered" />
          </div>
          <TextArea
            className="narrative-field mt-sm"
            label="Distinguishing Features & Bearing"
            rows={4}
            value={app.description}
            placeholder="Scars, attire, mannerisms, war paint, or bearing…"
            onChange={setApp('description')}
          />
        </Section>

        <Section
          title="Faith & Divine Standing"
          icon="shrine"
          right={<Badge tone={standing.value > 0 ? 'gold' : standing.value < 0 ? 'danger' : 'neutral'}>{standing.label}</Badge>}
        >
          <Field
            label="Patron Deity / Daedric Prince"
            value={char.deity}
            placeholder="e.g. Talos, Julianos, Azura, Nocturnal…"
            onChange={(v) => edit((d) => { d.deity = v })}
          />
          <div className="standing-track mt-sm">
            {STANDINGS.map((s) => (
              <button
                key={s.value}
                type="button"
                className={`stand s${s.value} ${char.standing === s.value ? 'on' : ''}`}
                onClick={() => edit((d) => { d.standing = s.value })}
              >
                <b className="num">{s.value > 0 ? '+' : ''}{s.value}</b>
                <span>{s.label}</span>
              </button>
            ))}
          </div>
          <Field
            className="mt-sm"
            label="Favor Notes"
            value={char.favorNote}
            placeholder="How the Divines or Princes regard your deeds…"
            onChange={(v) => edit((d) => { d.favorNote = v })}
          />
        </Section>
      </div>

      {/* Right Column: Personality & Factions/Relationships */}
      <div className="col-stack">
        <Section title="Personality & Character" icon="biography">
          <div className="stack-sm">
            <TextArea
              className="narrative-field"
              label="Personality Traits"
              rows={3}
              value={char.bio?.traits}
              placeholder="Habits, temperament, voice, and outward demeanor…"
              onChange={setBio('traits')}
            />
            <TextArea
              className="narrative-field"
              label="Ideals & Convictions"
              rows={3}
              value={char.bio?.ideals}
              placeholder="Principles, philosophy, or creed that guides your path…"
              onChange={setBio('ideals')}
            />
            <TextArea
              className="narrative-field"
              label="Bonds & Loyalties"
              rows={3}
              value={char.bio?.bonds}
              placeholder="People, homelands, relics, or oaths that tie you to Tamriel…"
              onChange={setBio('bonds')}
            />
            <TextArea
              className="narrative-field"
              label="Flaws & Vulnerabilities"
              rows={3}
              value={char.bio?.flaws}
              placeholder="Fears, vices, old debts, or blind spots…"
              onChange={setBio('flaws')}
            />
          </div>
        </Section>

        <Section title="Factions, Guilds & Relationships" icon="factions">
          <ListEditor
            items={char.bio?.allies || []}
            onChange={(v) => edit((d) => { d.bio.allies = v })}
            makeBlank={blank.ally}
            addLabel="Add Faction or Contact"
            empty="No factions, guilds, or personal contacts recorded."
            emptyIcon="factions"
            renderSummary={(a) => (
              <div className="gear-row-summary">
                <div className="gear-row-top">
                  <b>{a.name || 'Unnamed Contact'}</b>
                  {a.standing && <Badge tone="gold">{a.standing}</Badge>}
                </div>
                {a.notes && <p className="item-summary-desc">{a.notes}</p>}
              </div>
            )}
            fields={[
              { key: 'name', label: 'Name / Guild / Faction' },
              { key: 'standing', label: 'Rank / Standing' },
              { key: 'notes', label: 'Relationship & Notes', type: 'textarea', span: 2, rows: 2 },
            ]}
          />
        </Section>
      </div>
    </div>
  )
}
