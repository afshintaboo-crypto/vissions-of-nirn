// ---------------------------------------------------------------
// components/FeatureEditorModal.jsx - Reusable Feature & Boon Editor
// Accessible from Overview, Magic & Abilities, and Features & Boons.
// Enforces Player vs Dungeon Master permissions.
// ---------------------------------------------------------------
import React, { useEffect, useState } from 'react'
import { Icon } from '../icons.jsx'
import { Btn, Field, Select, TextArea, Badge } from '../ui.jsx'
import { validateFormula } from '../formulaEval.js'
import { num, uid } from '../model.js'
import { saveCustomFeature, saveFeatureOverride } from '../store.js'

const ICON_OPTIONS = [
  { value: 'award', label: 'Award / Crest' },
  { value: 'lyre', label: 'Lyre (Bardic)' },
  { value: 'crossedSwords', label: 'Crossed Swords' },
  { value: 'shield', label: 'Shield' },
  { value: 'flame', label: 'Flame (Rage / Fire)' },
  { value: 'fist', label: 'Fist (Martial)' },
  { value: 'moon', label: 'Moon (Shadow / Lunar)' },
  { value: 'star', label: 'Star (Celestial)' },
  { value: 'paw', label: 'Paw (Wild Shape / Beast)' },
  { value: 'rune', label: 'Arcane Sigil / Rune' },
  { value: 'shrine', label: 'Sacred Shrine' },
  { value: 'soulGem', label: 'Soul Gem' },
  { value: 'wand', label: 'Wand / Arcane' },
  { value: 'elixir', label: 'Elixir / Alchemy' },
  { value: 'lightning', label: 'Lightning' },
  { value: 'heart', label: 'Heart / Healing' },
  { value: 'skull', label: 'Skull / Curse' },
  { value: 'constellation', label: 'Birthsign' },
]

const CATEGORY_OPTIONS = [
  'Class Feature', 'Subclass Feature', 'Racial Ability', 'Feat',
  'Combat Ability', 'Magical Power', 'Passive Feature', 'Boons & Blessings',
  'Item-Granted', 'Custom',
]

const ACTION_OPTIONS = ['Action', 'Bonus Action', 'Reaction', 'Free', 'Special', 'Passive']
const RECOVERY_OPTIONS = [
  { value: 'short', label: 'Short Rest' },
  { value: 'long', label: 'Long Rest' },
  { value: 'turn', label: 'Once per Turn' },
  { value: 'round', label: 'Once per Round' },
  { value: 'manual', label: 'Manual' },
  { value: 'none', label: 'None / Passive' },
]

export default function FeatureEditorModal({
  feature = null,
  pool = null,
  char,
  edit,
  isDm = false,
  onClose,
}) {
  const isNew = !feature
  const isOfficial = Boolean(feature && !feature.editable && feature.origin !== 'custom' && feature.origin !== 'boon')
  const canEditMechanics = isDm || isNew || !isOfficial

  const [name, setName] = useState(feature?.name || '')
  const [icon, setIcon] = useState(feature?.icon || 'award')
  const [category, setCategory] = useState(feature?.category || 'Custom')
  const [actionType, setActionType] = useState(feature?.actionType || 'Action')
  const [source, setSource] = useState(feature?.source || (isDm ? 'DM Boon' : 'Custom'))
  const [summary, setSummary] = useState(feature?.summary || '')
  const [desc, setDesc] = useState(feature?.desc || '')
  const [personalNotes, setPersonalNotes] = useState(feature?.personalNotes || '')
  const [pinned, setPinned] = useState(Boolean(feature?.pinned))

  const [showAdvanced, setShowAdvanced] = useState(false)
  const [resourcePool, setResourcePool] = useState(feature?.resourcePool || '')
  const [resourceCost, setResourceCost] = useState(String(feature?.resourceCost ?? 1))
  const [maxFormula, setMaxFormula] = useState(feature?.maxFormula || '')
  const [diceFormula, setDiceFormula] = useState(feature?.diceFormula || '')
  const [recovery, setRecovery] = useState(feature?.recovery || 'long')
  const [duration, setDuration] = useState(feature?.duration || '')
  const [overrideMax, setOverrideMax] = useState(pool?.overrideMax ?? '')
  const [hidden, setHidden] = useState(Boolean(feature?.hidden))
  const [saveScope, setSaveScope] = useState('character') // 'character' | 'campaign'
  const [bucket, setBucket] = useState(feature?.legacyBucket || 'blessings')
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const maxCheck = validateFormula(maxFormula)
  const diceCheck = validateFormula(diceFormula)

  const handleSave = async () => {
    if (!name.trim()) { setError('Feature name is required.'); return }
    if (!maxCheck.valid) { setError(`Max Uses Formula error: ${maxCheck.error}`); return }
    if (!diceCheck.valid) { setError(`Dice Formula error: ${diceCheck.error}`); return }

    if (isNew) {
      const newId = `custom_${uid()}`
      const poolId = resourcePool.trim() || (maxFormula.trim() ? newId : '')
      const payload = {
        id: newId,
        name: name.trim(),
        icon,
        category,
        origin: bucket === 'blessings' || bucket === 'tenets' ? 'boon' : bucket === 'feats' ? 'feat' : 'custom',
        actionType,
        source: source.trim() || 'Custom',
        summary: summary.trim() || desc.trim().slice(0, 140),
        desc: desc.trim(),
        resourcePool: poolId,
        resourceCost: num(resourceCost, 1),
        maxFormula: maxFormula.trim(),
        diceFormula: diceFormula.trim(),
        recovery,
        duration: duration.trim(),
        behavior: poolId ? ['resource', 'active'] : actionType === 'Passive' ? ['passive'] : ['active'],
        editable: true,
      }

      if (isDm && saveScope === 'campaign') {
        await saveCustomFeature(payload)
      } else {
        edit((d) => {
          if (!d.features[bucket]) d.features[bucket] = []
          d.features[bucket].push(payload)
          if (pinned) {
            if (!d.featurePinned) d.featurePinned = []
            d.featurePinned.push(newId)
          }
          if (personalNotes.trim()) {
            if (!d.featureNotes) d.featureNotes = {}
            d.featureNotes[newId] = personalNotes.trim()
          }
        })
      }
      onClose()
      return
    }

    // Editing an existing feature
    if (isDm && saveScope === 'campaign') {
      await saveFeatureOverride(feature.id, {
        name: name.trim(),
        icon,
        category,
        actionType,
        summary: summary.trim(),
        desc: desc.trim(),
        maxFormula: maxFormula.trim(),
        diceFormula: diceFormula.trim(),
        recovery,
        duration: duration.trim(),
        hidden,
      })
    }

    edit((d) => {
      if (!d.featurePinned) d.featurePinned = []
      const hasPin = d.featurePinned.includes(feature.id)
      if (pinned && !hasPin) d.featurePinned.push(feature.id)
      if (!pinned && hasPin) d.featurePinned = d.featurePinned.filter((x) => x !== feature.id)

      if (!d.featureNotes) d.featureNotes = {}
      if (personalNotes.trim()) d.featureNotes[feature.id] = personalNotes.trim()
      else delete d.featureNotes[feature.id]

      if (canEditMechanics) {
        if (!d.featureOverrides) d.featureOverrides = {}
        d.featureOverrides[feature.id] = {
          ...(d.featureOverrides[feature.id] || {}),
          name: name.trim(),
          icon,
          category,
          actionType,
          source: source.trim(),
          summary: summary.trim(),
          desc: desc.trim(),
          resourcePool: resourcePool.trim(),
          resourceCost: num(resourceCost, 1),
          maxFormula: maxFormula.trim(),
          diceFormula: diceFormula.trim(),
          recovery,
          duration: duration.trim(),
          ...(isDm ? { hidden } : {}),
        }

        // Also update legacy bucket item if it came from char.features.*
        if (feature.legacyBucket && feature.legacyId && Array.isArray(d.features?.[feature.legacyBucket])) {
          const item = d.features[feature.legacyBucket].find((x) => x.id === feature.legacyId)
          if (item) {
            item.name = name.trim()
            item.source = source.trim()
            item.desc = desc.trim()
            item.icon = icon
            item.category = category
            item.actionType = actionType
            item.maxFormula = maxFormula.trim()
            item.diceFormula = diceFormula.trim()
            item.recovery = recovery
          }
        }
      }

      if (isDm && pool && overrideMax !== undefined) {
        if (!d.resources) d.resources = {}
        d.resources[pool.id] = {
          ...(d.resources[pool.id] || {}),
          overrideMax: overrideMax === '' ? null : Math.max(0, num(overrideMax, 0)),
        }
      }
    })
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Feature Editor">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div className="modal-head-title">
            <Icon name={icon || 'award'} size={17} className="txt-gold" />
            <div>
              <h3>{isNew ? 'Create Custom Ability / Boon' : `Edit: ${feature.name}`}</h3>
              <small>
                {isOfficial && !isDm
                  ? 'Official 5e (2014) Feature — Pinning & personal notes enabled (mechanics locked to DM)'
                  : isDm
                    ? 'Dungeon Master Editor — Full mechanical & campaign override access'
                    : 'Custom Feature Editor'}
              </small>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="modal-body">
          {error && <p className="alert-box danger"><Icon name="warn" size={14} /> {error}</p>}

          <div className="grid2">
            <Field label="Feature Name" value={name} onChange={setName} disabled={!canEditMechanics} />
            <Select label="Icon" value={icon} onChange={setIcon} options={ICON_OPTIONS} disabled={!canEditMechanics} />
            <Select label="Category" value={category} onChange={setCategory} options={CATEGORY_OPTIONS.map((c) => ({ value: c, label: c }))} disabled={!canEditMechanics} />
            <Select label="Action Economy" value={actionType} onChange={setActionType} options={ACTION_OPTIONS.map((a) => ({ value: a, label: a }))} disabled={!canEditMechanics} />
            <Field label="Source / Origin" value={source} onChange={setSource} disabled={!canEditMechanics} />
            {isNew && (
              <Select
                label="Save Section"
                value={bucket}
                onChange={setBucket}
                options={[
                  { value: 'blessings', label: 'Boons & Blessings' },
                  { value: 'classFeatures', label: 'Class / Custom Abilities' },
                  { value: 'heritage', label: 'Heritage & Birthsign' },
                  { value: 'feats', label: 'Feats' },
                  { value: 'tenets', label: 'Patron Tenets' },
                  { value: 'afflictions', label: 'Afflictions / Curses' },
                ]}
              />
            )}
          </div>

          <div className="row-inline mt-sm">
            <label className="check-inline">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
              <span>Pin to Overview Quick Abilities</span>
            </label>
            {isDm && !isNew && (
              <label className="check-inline">
                <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
                <span>Hide from Player Sheet</span>
              </label>
            )}
          </div>

          <Field className="mt-sm" label="Short Mechanical Summary" value={summary} onChange={setSummary} disabled={!canEditMechanics} />
          <TextArea className="mt-sm" label="Full Description" value={desc} onChange={setDesc} rows={3} disabled={!canEditMechanics} />
          <TextArea className="mt-sm" label="Personal Notes" value={personalNotes} onChange={setPersonalNotes} rows={2} placeholder="Reminders, flavor, or table rulings…" />

          {/* Expandable Advanced Mechanical Configuration */}
          <div className="mt-sm">
            <button
              type="button"
              className="btn-link"
              onClick={() => setShowAdvanced((v) => !v)}
            >
              <Icon name={showAdvanced ? 'chevronUp' : 'chevronDown'} size={13} />
              {showAdvanced ? 'Hide Advanced Mechanics & Formulas' : 'Advanced Mechanics, Resource Pools & Formulas'}
            </button>

            {showAdvanced && (
              <div className="adv-mech-box mt-sm">
                <div className="grid2">
                  <Field label="Resource Pool ID" value={resourcePool} onChange={setResourcePool} placeholder="e.g. bardic_inspiration, ki, custom" disabled={!canEditMechanics} />
                  <Field label="Resource Cost" type="number" value={resourceCost} onChange={setResourceCost} disabled={!canEditMechanics} />
                  <Field
                    label="Max Uses Formula"
                    value={maxFormula}
                    onChange={setMaxFormula}
                    placeholder="e.g. max(1, chaMod) or pb or 3"
                    disabled={!canEditMechanics}
                  />
                  <Field
                    label="Dice Formula"
                    value={diceFormula}
                    onChange={setDiceFormula}
                    placeholder="e.g. 1d10 + classLevel or bardicDie"
                    disabled={!canEditMechanics}
                  />
                  <Select label="Recovery Condition" value={recovery} onChange={setRecovery} options={RECOVERY_OPTIONS} disabled={!canEditMechanics} />
                  <Field label="Duration" value={duration} onChange={setDuration} placeholder="e.g. 1 minute" disabled={!canEditMechanics} />
                  {isDm && pool && (
                    <Field
                      label={`DM Pool Max Override (${pool.name})`}
                      type="number"
                      value={overrideMax}
                      onChange={setOverrideMax}
                      placeholder={`Auto: ${pool.max}`}
                    />
                  )}
                  {isDm && (
                    <Select
                      label="Save Scope"
                      value={saveScope}
                      onChange={setSaveScope}
                      options={[
                        { value: 'character', label: 'This Character Only' },
                        { value: 'campaign', label: 'Campaign-Wide (All Characters)' },
                      ]}
                    />
                  )}
                </div>
                {(!maxCheck.valid || !diceCheck.valid) && (
                  <p className="alert-box danger mt-sm">
                    {!maxCheck.valid ? `Max Formula: ${maxCheck.error}` : `Dice Formula: ${diceCheck.error}`}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <footer className="modal-foot">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <Btn kind="gold" icon="check" onClick={handleSave}>Save Changes</Btn>
        </footer>
      </div>
    </div>
  )
}
