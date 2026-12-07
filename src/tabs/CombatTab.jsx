import React, { useState } from 'react'
import { Section, Field, Select, Btn, Pips, ListEditor, Divider } from '../ui.jsx'
import { Medallion, AcShield, HpBar, StressMeter, ResolveMeter, Banner } from '../art.jsx'
import {
  ABILITIES, SKILLS, CONDITIONS, AMMO_STATES, STANDINGS, STRESS_MAX, RESOLVE_MAX, STRESS_THRESHOLDS,
  abilityMod, fmtMod, profBonus, skillBonus, hpStatus, applyDamage, applyHealing, setStress, blank, num, clamp,
  hasSpellcasting, syncAllWeaponsToAttacks,
} from '../model.js'

export default function CombatTab({ char, edit }) {
  return (
    <>
      <Identity char={char} edit={edit} />
      <AcAndSpeeds char={char} edit={edit} />
      <Vitals char={char} edit={edit} />
      <Banner />
      <StressResolve char={char} edit={edit} />
      <Conditions char={char} edit={edit} />
      <Banner />
      <Abilities char={char} edit={edit} />
      <Skills char={char} edit={edit} />
      <Banner />
      <Attacks char={char} edit={edit} />
      {hasSpellcasting(char) && <CombatMagic char={char} />}
      <Divine char={char} edit={edit} />
    </>
  )
}

function Identity({ char, edit }) {
  const set = (k) => (v) => edit((d) => { d[k] = v })
  return (
    <Section title="Adventurer" collapsible>
      <div className="grid2">
        <Field className="span2 big-name" label="Character Name" value={char.name} onChange={set('name')} />
        <Field label="Player" value={char.player} onChange={set('player')} />
        <Field label="Level" type="number" value={char.level} min={1} max={20} onChange={(v) => edit((d) => { d.level = v === '' ? '' : clamp(v, 1, 20); syncAllWeaponsToAttacks(d) })} />
        <Field label="Race" value={char.race} onChange={set('race')} />
        <Field label="Subrace" value={char.subrace} onChange={set('subrace')} />
        <Field label="Class" value={char.class} onChange={set('class')} />
        <Field label="Subclass" value={char.subclass} onChange={set('subclass')} />
        <Field label="Birthsign" value={char.birthsign} onChange={set('birthsign')} />
        <Field label="Patron Deity" value={char.deity} onChange={set('deity')} />
      </div>
    </Section>
  )
}

function AcAndSpeeds({ char, edit }) {
  const pb = profBonus(char.level)
  const dex = abilityMod(char.abilities.dex)
  const percep = 10 + skillBonus(char, SKILLS.find((s) => s.key === 'perception'))
  return (
    <Section title="Defense & Movement">
      <div className="ac-row">
        <AcShield value={char.ac} onChange={(v) => edit((d) => { d.ac = v })} />
        <div className="speeds">
          {[['walk', 'Walk'], ['swim', 'Swim'], ['climb', 'Climb'], ['fly', 'Fly']].map(([k, label]) => (
            <Field key={k} label={label} type="number" suffix="ft" value={char.speeds[k]} onChange={(v) => edit((d) => { d.speeds[k] = v })} />
          ))}
        </div>
      </div>
      <div className="stat-chips">
        <div className="stat"><b>{fmtMod(pb)}</b><span>Proficiency</span></div>
        <div className="stat"><b>{fmtMod(dex)}</b><span>Initiative</span></div>
        <div className="stat"><b>{percep}</b><span>Passive Perception</span></div>
      </div>
    </Section>
  )
}

function Vitals({ char, edit }) {
  const [amount, setAmount] = useState('')
  const hp = char.hp
  const st = hpStatus(hp)
  const amt = num(amount, 0)
  const doDamage = (n) => edit((d) => { d.hp = applyDamage(d.hp, n) })
  const doHeal = (n) => edit((d) => { d.hp = applyHealing(d.hp, n) })
  return (
    <Section
      title="Hit Points"
      right={<span className={`badge ${st.key}`}>{st.label}{st.key === 'bloodied' ? ' (≤50%)' : st.key === 'critical' ? ' (≤25%)' : ''}</span>}
    >
      <HpBar hp={hp} />
      <div className="grid3">
        <Field label="Current" type="number" value={hp.current} onChange={(v) => edit((d) => { d.hp.current = v === '' ? '' : Math.max(0, v) })} />
        <Field label="Max" type="number" value={hp.max} onChange={(v) => edit((d) => { d.hp.max = v === '' ? '' : Math.max(1, v) })} />
        <Field label="Temp" type="number" value={hp.temp} onChange={(v) => edit((d) => { d.hp.temp = v === '' ? '' : Math.max(0, v) })} />
      </div>
      <div className="hp-actions">
        <Btn kind="danger" onClick={() => doDamage(1)}>−1</Btn>
        <Btn kind="good" onClick={() => doHeal(1)}>+1</Btn>
        <Field className="amount" label="Amount" type="number" value={amount} onChange={setAmount} placeholder="0" />
        <Btn kind="danger" onClick={() => { doDamage(amt); setAmount('') }} disabled={!amt}>Damage</Btn>
        <Btn kind="good" onClick={() => { doHeal(amt); setAmount('') }} disabled={!amt}>Heal</Btn>
      </div>
      <DeathSaves char={char} edit={edit} />
    </Section>
  )
}

function DeathSaves({ char, edit }) {
  const ds = char.deathSaves
  const down = num(char.hp.current) <= 0
  const dead = ds.failures >= 3
  const stable = ds.successes >= 3
  return (
    <div className={`death-saves ${down ? 'active' : ''}`}>
      <div className="ds-row"><span>Death Saves</span>
        {dead && <b className="bad">Dead</b>}
        {!dead && stable && <b className="ok">Stable</b>}
        {!dead && !stable && down && <b className="bad">Dying – roll each turn</b>}
      </div>
      <div className="ds-row"><label>Successes</label><Pips kind="good" count={3} value={ds.successes} onChange={(n) => edit((d) => { d.deathSaves.successes = n })} /></div>
      <div className="ds-row"><label>Failures</label><Pips kind="bad" count={3} value={ds.failures} onChange={(n) => edit((d) => { d.deathSaves.failures = n })} /></div>
      {(ds.successes > 0 || ds.failures > 0) && <Btn kind="small" onClick={() => edit((d) => { d.deathSaves = { successes: 0, failures: 0 } })}>Reset</Btn>}
    </div>
  )
}

function StressResolve({ char, edit }) {
  const stress = num(char.stress)
  const resolve = num(char.resolve)
  const setStressTo = (n) => edit((d) => { const r = setStress(d, n); d.stress = r.stress; d.resolve = r.resolve })
  const next = STRESS_THRESHOLDS.find((t) => t > stress)
  return (
    <Section title="Stress & Resolve">
      <div className="meter-block">
        <div className="meter-readout">
          <Btn kind="small" onClick={() => setStressTo(stress - 1)} disabled={stress <= 0}>−</Btn>
          <div><b>{stress}</b> / {STRESS_MAX}<small>Stress</small></div>
          <Btn kind="small" onClick={() => setStressTo(stress + 1)} disabled={stress >= STRESS_MAX}>＋</Btn>
        </div>
        <StressMeter value={stress} onSet={setStressTo} />
        <p className="hint">
          {next ? `Stress ${next} costs 1 Resolve (marked on the track).` : 'Maximum Stress reached.'} Lowering Stress doesn't restore Resolve.
        </p>
      </div>
      <div className="meter-block">
        <div className="meter-readout">
          <Btn kind="small" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) - 1, 0, RESOLVE_MAX) })} disabled={resolve <= 0}>−</Btn>
          <div><b>{resolve}</b> / {RESOLVE_MAX}<small>Resolve{resolve === 0 ? ' – SHATTERED' : resolve <= 2 ? ' – shaky' : ''}</small></div>
          <Btn kind="small" onClick={() => edit((d) => { d.resolve = clamp(num(d.resolve) + 1, 0, RESOLVE_MAX) })} disabled={resolve >= RESOLVE_MAX}>＋</Btn>
        </div>
        <ResolveMeter value={resolve} onSet={(n) => edit((d) => { d.resolve = n })} />
      </div>
    </Section>
  )
}

function Conditions({ char, edit }) {
  const [text, setText] = useState('')
  const active = char.conditions
  const toggle = (c) => edit((d) => { d.conditions = d.conditions.includes(c) ? d.conditions.filter((x) => x !== c) : [...d.conditions, c] })
  const custom = active.filter((c) => !CONDITIONS.includes(c))
  return (
    <Section title="Conditions" collapsible right={active.length ? <span className="badge bloodied">{active.length} active</span> : null}>
      <div className="chip-row">
        {[...CONDITIONS, ...custom].map((c) => (
          <button type="button" key={c} className={`chip ${active.includes(c) ? 'on bad' : ''}`} onClick={() => toggle(c)}>{c}</button>
        ))}
      </div>
      <div className="chip-add">
        <input value={text} placeholder="Custom condition…" onChange={(e) => setText(e.target.value)} />
        <Btn kind="small" onClick={() => { if (text.trim()) { toggle(text.trim()); setText('') } }}>Add</Btn>
      </div>
    </Section>
  )
}

function Abilities({ char, edit }) {
  return (
    <Section title="Abilities">
      <div className="medallions">
        {ABILITIES.map((a) => (
          <Medallion
            key={a.key}
            ability={a}
            char={char}
            onScore={(v) => edit((d) => { d.abilities[a.key] = v; syncAllWeaponsToAttacks(d) })}
            onToggleSave={() => edit((d) => { d.saves[a.key] = !d.saves[a.key] })}
          />
        ))}
      </div>
      <p className="hint">Tap a score to edit it. Tap “Save” to toggle saving-throw proficiency.</p>
    </Section>
  )
}

const PROF_SYMBOL = ['○', '●', '◉']
const PROF_NAME = ['Untrained', 'Proficient', 'Expertise']

function Skills({ char, edit }) {
  return (
    <Section title="Skills" collapsible right={<span className="hint-inline">○ none · ● proficient · ◉ expert</span>}>
      <ul className="skills">
        {SKILLS.map((s) => {
          const lvl = num(char.skills[s.key], 0)
          return (
            <li key={s.key} className={lvl ? 'trained' : ''}>
              <button
                type="button"
                className={`prof-dot l${lvl}`}
                aria-label={`${s.name}: ${PROF_NAME[lvl]}. Tap to change.`}
                onClick={() => edit((d) => { d.skills[s.key] = (num(d.skills[s.key]) + 1) % 3 })}
              >{PROF_SYMBOL[lvl]}</button>
              <span className="sk-name">{s.name}</span>
              <span className="sk-ab">{s.ability.toUpperCase()}</span>
              <b className="sk-val">{fmtMod(skillBonus(char, s))}</b>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

function Attacks({ char, edit }) {
  const onAttacksChange = (list) => edit((d) => {
    const keptWeaponIds = new Set(list.map((a) => a.linkedWeaponId).filter(Boolean))
    for (const w of d.gear?.weapons || []) {
      if (w.inCombat !== false && !keptWeaponIds.has(w.id)) w.inCombat = false
    }
    d.attacks = list
  })
  return (
    <Section title="Attacks">
      <ListEditor
        items={char.attacks}
        onChange={onAttacksChange}
        makeBlank={blank.attack}
        addLabel="Add Attack"
        empty="No attacks yet."
        fields={[
          { key: 'name', label: 'Attack / Weapon' },
          { key: 'bonus', label: 'To Hit', type: 'number' },
          { key: 'damage', label: 'Damage' },
          { key: 'type', label: 'Damage Type' },
          { key: 'usesAmmo', label: 'Uses ammo', type: 'check' },
          { key: 'notes', label: 'Notes', span: 2 },
        ]}
        extra={(atk, _i, patch) => (
          <>
            {atk.linkedWeaponId && <div className="linked-badge">⚔ Linked to Gear Weapon</div>}
            {atk.usesAmmo && (
              <div className="ammo">
                <span>Ammo</span>
                <div className="seg">
                  {AMMO_STATES.map((s) => (
                    <button key={s} type="button" className={`seg-btn ammo-${s.toLowerCase()} ${atk.ammo === s ? 'on' : ''}`} onClick={() => {
                      patch({ ammo: s })
                      if (atk.linkedWeaponId) {
                        edit((d) => {
                          const w = d.gear.weapons.find((x) => x.id === atk.linkedWeaponId)
                          if (w) w.ammo = s
                        })
                      }
                    }}>{s}</button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      />
      <p className="hint">Weapons added in Gear appear here automatically. Ammo is abstract: Sufficient → Low → Depleted.</p>
    </Section>
  )
}

function CombatMagic({ char }) {
  const pb = profBonus(char.level)
  const mod = abilityMod(char.abilities[char.magic?.ability || 'int'])
  const prepped = (char.magic?.spells || []).filter((s) => s.prepared || num(s.level) === 0)
  return (
    <Section title="Arcane Quick-Cast" right={<span className="hint-inline">DC {8 + pb + mod} · Atk {fmtMod(pb + mod)}</span>}>
      {prepped.length === 0 ? (
        <p className="empty">No prepared spells yet — add spells in the Grimoire tab.</p>
      ) : (
        <div className="quick-spells">
          {prepped.map((sp) => (
            <div className="qs-chip" key={sp.id}>
              <b>{sp.name}</b>
              <small>{num(sp.level) === 0 ? 'Cantrip' : `Lv ${sp.level}`}{sp.range ? ` · ${sp.range}` : ''}</small>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

function Divine({ char, edit }) {
  const cur = STANDINGS.find((s) => s.value === char.standing) || STANDINGS[2]
  return (
    <Section title="Divine Favor & Standing" right={<span className={`badge standing s${cur.value}`}>{cur.label} ({cur.value > 0 ? '+' : ''}{cur.value})</span>}>
      <p className="hint left">Patron: <b>{char.deity || '—'}</b></p>
      <div className="standing-track">
        {STANDINGS.map((s) => (
          <button key={s.value} type="button" className={`stand s${s.value} ${char.standing === s.value ? 'on' : ''}`} onClick={() => edit((d) => { d.standing = s.value })}>
            <b>{s.value > 0 ? '+' : ''}{s.value}</b><span>{s.label}</span>
          </button>
        ))}
      </div>
      <Field label="Favor notes" value={char.favorNote} onChange={(v) => edit((d) => { d.favorNote = v })} placeholder="How the Divines see you…" />
    </Section>
  )
}
