// ---------------------------------------------------------------
// components/RestModal.jsx - Short, Long & Custom Rest Dialog
// Shows exact 2014 recovery rules per resource pool & spell slots.
// ---------------------------------------------------------------
import React, { useMemo, useState } from 'react'
import { Icon } from '../icons.jsx'
import { Btn, Badge } from '../ui.jsx'
import { num } from '../model.js'
import { performRest } from '../featureEngine.js'

export default function RestModal({
  char,
  edit,
  pools,
  catalog,
  isDm = false,
  initialType = 'short',
  onClose,
  onComplete,
}) {
  const [restType, setRestType] = useState(initialType)
  const [selectedPools, setSelectedPools] = useState(() =>
    Object.values(pools).filter((p) => p.used > 0).map((p) => p.id)
  )

  const eligiblePools = useMemo(() => {
    return Object.values(pools).filter((p) => {
      if (p.unlimited || p.used <= 0) return false
      if (restType === 'custom') return true
      if (restType === 'long') return p.recovery === 'short' || p.recovery === 'long'
      return p.recovery === 'short'
    })
  }, [pools, restType])

  const pactUsed = num(char.magic?.pact?.used, 0)
  const slotUsed = [1, 2, 3, 4, 5, 6, 7, 8, 9].reduce((s, l) => s + num(char.magic?.slots?.[l]?.used, 0), 0)
  const missingHp = Math.max(0, num(char.hp?.max) - num(char.hp?.current))

  const togglePool = (id) => {
    setSelectedPools((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const applyRest = () => {
    let summary = null
    edit((d) => {
      summary = performRest(d, restType, catalog, {
        customPoolIds: restType === 'custom' ? selectedPools : null,
      })
    })
    onComplete?.(summary)
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Rest and Recovery">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div className="modal-head-title">
            <Icon name="sun" size={17} className="txt-gold" />
            <div>
              <h3>Rest &amp; Resource Recovery</h3>
              <small>Only eligible 2014 resources for the selected rest type will recover</small>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="modal-body">
          <div className="seg mb-sm">
            <button type="button" className={`seg-btn ${restType === 'short' ? 'on' : ''}`} onClick={() => setRestType('short')}>
              Short Rest
            </button>
            <button type="button" className={`seg-btn ${restType === 'long' ? 'on' : ''}`} onClick={() => setRestType('long')}>
              Long Rest
            </button>
            {isDm && (
              <button type="button" className={`seg-btn ${restType === 'custom' ? 'on' : ''}`} onClick={() => setRestType('custom')}>
                DM Custom Rest
              </button>
            )}
          </div>

          <div className="rest-preview-list">
            {restType === 'long' && missingHp > 0 && (
              <div className="rest-row">
                <span>Hit Points</span>
                <Badge tone="good">+{missingHp} HP (Full)</Badge>
              </div>
            )}
            {(restType === 'short' || restType === 'long') && pactUsed > 0 && (
              <div className="rest-row">
                <span>Warlock Pact Magic Slots</span>
                <Badge tone="magicka">+{pactUsed} slots</Badge>
              </div>
            )}
            {restType === 'long' && slotUsed > 0 && (
              <div className="rest-row">
                <span>Standard Spell Slots</span>
                <Badge tone="magicka">+{slotUsed} slots</Badge>
              </div>
            )}

            {eligiblePools.length === 0 ? (
              <p className="muted-inline">No expended class/ability resources eligible to recover on this rest.</p>
            ) : (
              eligiblePools.map((p) => (
                <div className="rest-row" key={p.id}>
                  {restType === 'custom' ? (
                    <label className="check-inline">
                      <input type="checkbox" checked={selectedPools.includes(p.id)} onChange={() => togglePool(p.id)} />
                      <span>{p.name}</span>
                    </label>
                  ) : (
                    <span>{p.name}</span>
                  )}
                  <Badge tone="gold">+{p.used} ({p.max} max)</Badge>
                </div>
              ))
            )}

            {(char.activeEffects?.length || 0) > 0 && (
              <div className="rest-row">
                <span>Active Temporary Effects</span>
                <Badge tone="warn">Clears {char.activeEffects.length}</Badge>
              </div>
            )}
          </div>
        </div>

        <footer className="modal-foot">
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <Btn kind="gold" icon="check" onClick={applyRest}>
            Complete {restType === 'short' ? 'Short Rest' : restType === 'long' ? 'Long Rest' : 'Custom Rest'}
          </Btn>
        </footer>
      </div>
    </div>
  )
}
