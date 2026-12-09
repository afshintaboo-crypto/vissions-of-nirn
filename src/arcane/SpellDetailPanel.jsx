// ---------------------------------------------------------------
// SpellDetailPanel.jsx - Unified Spell Inspection & Action Panel
// Used across Spell Library, Grimoire, Prepared Spells, Spellcasting,
// and DM Spell Administration for 100% consistent presentation.
// ---------------------------------------------------------------
import React from 'react'
import { Btn, Badge, TextArea } from '../ui.jsx'
import { Icon, SpellIcon } from '../icons.jsx'
import { num } from '../model.js'
import { transcriptionCost } from '../spellRules.js'

export default function SpellDetailPanel({
  spell,
  ownedSpell = null,
  eligibility = null,
  rules = null,
  isDm = false,
  onLearn,
  onRemove,
  onTogglePrepare,
  onToggleFavorite,
  onCast,
  onUpdateNotes,
  onDmEdit,
  onDmApprove,
  onClose,
}) {
  if (!spell) {
    return (
      <div className="spell-detail-empty">
        <Icon name="grimoire" size={26} className="txt-gold" />
        <b>Select a Spell</b>
        <p>Choose any spell from the archive to inspect its full mechanics, Elder Scrolls classification, class availability, and actions.</p>
      </div>
    )
  }

  const lvl = num(spell.level, 0)
  const isCantrip = lvl === 0
  const isOwned = !!ownedSpell
  const isPrepared = ownedSpell ? (ownedSpell.prepared || ownedSpell.alwaysPrepared || isCantrip) : false
  const isAutoPrep = ownedSpell?.alwaysPrepared || eligibility?.autoPrepared
  const canPrep = rules?.usesPreparation && !isCantrip && !isAutoPrep && (isOwned || rules?.preparesFromFullList)
  const copyCost = rules?.usesSpellbook && !isCantrip ? transcriptionCost(spell) : null

  return (
    <aside className="spell-detail-panel" aria-label={`Spell details: ${spell.name}`}>
      <header className="sdp-head">
        <div className="sdp-title-row">
          <div className="sdp-ico-wrap">
            <SpellIcon spell={spell} size={20} />
          </div>
          <div className="sdp-titles">
            <h3>{spell.name}</h3>
            <small>
              {isCantrip ? `${spell.school} Cantrip` : `Level ${lvl} ${spell.school}`}
              {spell.ritual ? ' (Ritual)' : ''}
            </small>
            {spell.altNames?.length > 0 && (
              <small className="sdp-alt">Also known as: {spell.altNames.join(', ')}</small>
            )}
          </div>
          {onClose && (
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close detail panel">
              <Icon name="close" size={16} />
            </button>
          )}
        </div>

        {/* Status & Elder Scrolls Classification Badges */}
        <div className="sdp-badges">
          {spell.concentration && <Badge tone="warn">Concentration</Badge>}
          {spell.ritual && <Badge tone="magicka">Ritual</Badge>}
          {spell.origin === 'official' && spell.contentStatus === 'full' && <Badge tone="silver">5e 2014 SRD</Badge>}
          {spell.origin === 'official' && spell.contentStatus === 'reference' && <Badge tone="gold">5e 2014 Reference</Badge>}
          {spell.origin === 'homebrew' && <Badge tone="gold">{spell.approvalStatus || 'Homebrew'}</Badge>}
          {spell.origin === 'third_party' && <Badge tone="neutral">3rd Party · {spell.approvalStatus || 'Pending'}</Badge>}
          {spell.hidden && <Badge tone="danger" icon="eyeOff">Hidden</Badge>}
          {spell.dmRestricted && <Badge tone="danger" icon="lock">Restricted</Badge>}
          {spell._hasOverride && <Badge tone="gold">DM Modified</Badge>}
        </div>

        {spell.esSchools?.length > 0 && (
          <div className="sdp-es-row">
            <span className="sdp-es-label">Tamrielic Tradition:</span>
            {spell.esSchools.map((s) => (
              <span key={s} className="es-tag">{s}</span>
            ))}
          </div>
        )}
      </header>

      {/* Eligibility Notice */}
      {eligibility && !eligibility.eligible && (
        <div className="sdp-notice warn">
          <Icon name="warn" size={14} />
          <span>{eligibility.reason}</span>
        </div>
      )}
      {eligibility?.restrictedSchool && (
        <div className="sdp-notice info">
          <Icon name="info" size={14} />
          <span>{eligibility.reason}</span>
        </div>
      )}

      {/* Context-Sensitive Actions */}
      <div className="sdp-actions">
        {onCast && (isOwned || isCantrip || rules?.preparesFromFullList) && (
          <Btn kind="gold small" icon="magicka" onClick={() => onCast(ownedSpell || spell)}>
            Cast
          </Btn>
        )}
        {!isOwned && onLearn && (eligibility?.eligible || isDm) && (
          <Btn kind="good small" icon="plus" onClick={() => onLearn(spell)}>
            {rules?.usesSpellbook && !isCantrip ? 'Add to Spellbook' : 'Learn Spell'}
          </Btn>
        )}
        {canPrep && onTogglePrepare && (
          <Btn
            kind={isPrepared ? 'ghost small' : 'gold small'}
            icon={isPrepared ? 'check' : 'plus'}
            onClick={() => onTogglePrepare(spell)}
          >
            {isPrepared ? 'Unprepare' : 'Prepare'}
          </Btn>
        )}
        {isOwned && onToggleFavorite && (
          <Btn
            kind="ghost small"
            icon="star"
            onClick={() => onToggleFavorite(ownedSpell)}
            className={ownedSpell.favorite ? 'txt-gold' : ''}
          >
            {ownedSpell.favorite ? 'Favorited' : 'Favorite'}
          </Btn>
        )}
        {isOwned && onRemove && !isAutoPrep && (
          <Btn kind="danger small" icon="trash" onClick={() => onRemove(ownedSpell)}>
            Remove
          </Btn>
        )}
        {isDm && onDmEdit && (
          <Btn kind="ghost small" icon="edit" onClick={() => onDmEdit(spell)}>
            DM Edit
          </Btn>
        )}
        {isDm && onDmApprove && spell.origin !== 'official' && spell.approvalStatus !== 'Approved' && (
          <Btn kind="good small" icon="check" onClick={() => onDmApprove(spell)}>
            Approve
          </Btn>
        )}
      </div>

      {/* Mechanical Specs Grid */}
      <div className="sdp-specs">
        <div><dt>Casting Time</dt><dd>{spell.castTime || '—'}</dd></div>
        <div><dt>Range</dt><dd>{spell.range || '—'}</dd></div>
        <div><dt>Duration</dt><dd>{spell.duration || '—'}</dd></div>
        <div>
          <dt>Components</dt>
          <dd>
            {spell.components || '—'}
            {spell.materialCost && <span className="sdp-cost"> · {spell.materialCost}{spell.materialConsumed ? ' (consumed)' : ''}</span>}
          </dd>
        </div>
        {(spell.damage || spell.damageTypes?.length > 0) && (
          <div>
            <dt>Damage</dt>
            <dd className="num">{[spell.damage, (spell.damageTypes || []).join(', ')].filter(Boolean).join(' ')}</dd>
          </div>
        )}
        {spell.healing && (
          <div><dt>Healing</dt><dd className="num">{spell.healing}</dd></div>
        )}
        {spell.save && (
          <div><dt>Saving Throw</dt><dd>{spell.save}</dd></div>
        )}
        {spell.attackType && (
          <div><dt>Attack</dt><dd>{spell.attackType === 'ranged' ? 'Ranged Spell Attack' : 'Melee Spell Attack'}</dd></div>
        )}
      </div>

      {/* Description & Scaling */}
      <div className="sdp-body">
        <p className="sdp-desc">{spell.desc || 'No description provided.'}</p>
        {spell.contentStatus === 'reference' && (
          <p className="sdp-ref-note">
            <Icon name="info" size={12} /> Concise reference summary for non-SRD official 5e (2014) spell. Consult <b>{spell.source}</b> for full official text, or use DM Edit to attach authorized campaign notes.
          </p>
        )}
        {spell.higherLevel && (
          <div className="sdp-higher">
            <b>At Higher Levels</b>
            <p>{spell.higherLevel}</p>
          </div>
        )}
        {copyCost && !isOwned && (
          <div className="sdp-copy-cost num">
            <Icon name="septim" size={13} className="txt-gold" />
            <span>Wizard Spellbook Transcription: <b>{copyCost.gold} gp</b> · <b>{copyCost.hours} hours</b> (half for Savant school)</span>
          </div>
        )}
        {spell.balanceNotes && (
          <div className="sdp-balance">
            <b>Homebrew Balance Notes</b>
            <p>{spell.balanceNotes}</p>
          </div>
        )}
      </div>

      {/* Personal Notes (when owned) */}
      {isOwned && onUpdateNotes && (
        <div className="sdp-notes">
          <TextArea
            label="Personal Grimoire Notes"
            rows={2}
            value={ownedSpell.personalNotes || ''}
            placeholder="Tactical reminders, flavor descriptions, or material tracking…"
            onChange={(v) => onUpdateNotes(ownedSpell, v)}
          />
        </div>
      )}

      {/* Classes & Source Provenance */}
      <footer className="sdp-foot">
        {spell.classes?.length > 0 && (
          <div className="sdp-classes">
            <b>Classes:</b> {spell.classes.join(', ')}
            {spell.optionalClasses?.length > 0 && (
              <span className="muted-inline"> · Optional (Tasha&apos;s): {spell.optionalClasses.join(', ')}</span>
            )}
          </div>
        )}
        <div className="sdp-source">
          <span>{spell.source || 'Unknown Source'}</span>
          {spell.license && <span> · {spell.license}</span>}
        </div>
      </footer>
    </aside>
  )
}
