// ---------------------------------------------------------------
// store.js - Passwordless Accounts (Name-only + DM) + Supabase Realtime
// ---------------------------------------------------------------
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase.js'
import { emptyCharacter, deepMerge } from './model.js'
import { makeSampleCharacters, SAMPLE_DM_NOTES } from './sampleCharacters.js'

const ACCOUNT_KEY = 'nirn.account.v2'
export const DM_CODE = 'afshin'

const upgrade = (c) => deepMerge(emptyCharacter(), c)
const slug = (s) => (s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'adventurer'

function loadSavedAccount() {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

let state = {
  authLoading: false,
  dataLoading: false,
  account: loadSavedAccount(), // { id, name, role: 'player' | 'dm' }
  profiles: [], // all profiles from Supabase
  chars: {},
  dmNotes: {},
  customEquipment: [],
  customSpells: [],
  spellOverrides: {},
  spellAuditLog: [],
  customFeatures: [],
  featureOverrides: {},
  syncError: '',
  saveStatus: 'idle', // 'idle' | 'saving' | 'saved' | 'error'
  lastSavedAt: null,
}

const listeners = new Set()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }

let channel = null
const pendingTimers = new Map()
const recentlySaved = new Set()

function teardownRealtime() {
  if (channel) {
    supabase.removeChannel(channel)
    channel = null
  }
}

export async function fetchProfiles() {
  const { data, error } = await supabase.from('profiles').select('id, name, role').order('name')
  if (!error && data) {
    state = { ...state, profiles: data }
    emit()
  }
  return data || []
}

async function loadAllData() {
  const acc = state.account
  if (!acc) return
  state = { ...state, dataLoading: true, syncError: '' }
  emit()

  try {
    const isDm = acc.role === 'dm'

    let query = supabase.from('characters').select('id, owner_id, data, updated_at').order('updated_at', { ascending: true })
    if (!isDm) {
      query = query.eq('owner_id', acc.id)
    }

    const { data: charRows, error: charErr } = await query
    if (charErr) throw charErr

    const chars = {}
    for (const row of charRows || []) {
      const c = upgrade(row.data)
      c._ownerId = row.owner_id || ''
      chars[row.id] = c
    }

    let dmNotes = {}
    let customEquipment = []
    let customSpells = []
    let spellOverrides = {}
    let spellAuditLog = []
    let customFeatures = []
    let featureOverrides = {}
    const profRes = await supabase.from('profiles').select('id, name, role').order('name')
    const profiles = profRes.data || []

    // Load spell & feature records for both DM & players
    // Players receive filtered view via resolveSpellCatalog / resolveCharacterFeatures.
    const eqRes = await supabase.from('dm_custom_equipment').select('id, data').order('created_at', { ascending: false })
    if (eqRes.data) {
      for (const r of eqRes.data) {
        const d = r.data
        if (!d) continue
        if (r.id.startsWith('spell_custom_')) {
          customSpells.push(d)
        } else if (r.id.startsWith('spell_override_')) {
          const targetId = d._targetSpellId || r.id.replace(/^spell_override_/, '')
          spellOverrides[targetId] = d
        } else if (r.id.startsWith('spell_audit_')) {
          if (isDm) spellAuditLog.push(d)
        } else if (r.id.startsWith('feature_custom_')) {
          customFeatures.push(d)
        } else if (r.id.startsWith('feature_override_')) {
          const targetId = d._targetFeatureId || r.id.replace(/^feature_override_/, '')
          featureOverrides[targetId] = d
        } else if (isDm) {
          customEquipment.push(d)
        }
      }
    }

    if (isDm) {
      const notesRes = await supabase.from('dm_notes').select('character_id, note')
      if (notesRes.data) {
        for (const n of notesRes.data) dmNotes[n.character_id] = n.note || ''
      }
    }

    state = {
      ...state,
      profiles,
      chars,
      dmNotes,
      customEquipment,
      customSpells,
      spellOverrides,
      spellAuditLog,
      customFeatures,
      featureOverrides,
      dataLoading: false,
      syncError: '',
    }
    emit()
    setupRealtime(acc)
  } catch (err) {
    console.error('Supabase load error:', err)
    state = {
      ...state,
      dataLoading: false,
      syncError: err.message || 'Could not reach Supabase. Make sure you ran the updated supabase_setup.sql.',
    }
    emit()
  }
}

function setupRealtime(acc) {
  teardownRealtime()
  const isDm = acc.role === 'dm'
  const ch = supabase.channel('nirn-folio-live')

  ch.on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'characters' },
    (payload) => {
      if (payload.eventType === 'DELETE') {
        const id = payload.old?.id
        if (!id || !state.chars[id]) return
        const chars = { ...state.chars }
        delete chars[id]
        state = { ...state, chars }
        emit()
        return
      }
      const row = payload.new
      if (!row?.id || !row?.data) return
      if (!isDm && row.owner_id !== acc.id) {
        // If unassigned away from this player, remove from local list
        if (state.chars[row.id]) {
          const chars = { ...state.chars }
          delete chars[row.id]
          state = { ...state, chars }
          emit()
        }
        return
      }
      if (pendingTimers.has(row.id) || recentlySaved.has(row.id)) return
      const c = upgrade(row.data)
      c._ownerId = row.owner_id || ''
      state = { ...state, chars: { ...state.chars, [row.id]: c } }
      emit()
    }
  )

  ch.on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'profiles' },
    () => fetchProfiles()
  )

  if (isDm) {
    ch.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'dm_notes' },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = payload.old?.character_id
          if (!id) return
          const dmNotes = { ...state.dmNotes }
          delete dmNotes[id]
          state = { ...state, dmNotes }
          emit()
          return
        }
        const row = payload.new
        if (!row?.character_id || recentlySaved.has(`note:${row.character_id}`)) return
        state = { ...state, dmNotes: { ...state.dmNotes, [row.character_id]: row.note || '' } }
        emit()
      }
    )

    ch.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'dm_custom_equipment' },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = payload.old?.id
          if (!id) return
          if (id.startsWith('spell_custom_')) {
            state = { ...state, customSpells: state.customSpells.filter((x) => x.id !== id) }
          } else if (id.startsWith('spell_override_')) {
            const targetId = id.replace(/^spell_override_/, '')
            const next = { ...state.spellOverrides }
            delete next[targetId]
            state = { ...state, spellOverrides: next }
          } else if (id.startsWith('spell_audit_')) {
            state = { ...state, spellAuditLog: state.spellAuditLog.filter((x) => x.id !== id) }
          } else {
            state = { ...state, customEquipment: state.customEquipment.filter((x) => x.id !== id) }
          }
          emit()
          return
        }
        const row = payload.new
        if (!row?.data) return
        if (row.id.startsWith('spell_custom_')) {
          const exists = state.customSpells.some((x) => x.id === row.id)
          const next = exists
            ? state.customSpells.map((x) => (x.id === row.id ? row.data : x))
            : [row.data, ...state.customSpells]
          state = { ...state, customSpells: next }
        } else if (row.id.startsWith('spell_override_')) {
          const targetId = row.data._targetSpellId || row.id.replace(/^spell_override_/, '')
          state = { ...state, spellOverrides: { ...state.spellOverrides, [targetId]: row.data } }
        } else if (row.id.startsWith('spell_audit_')) {
          if (isDm) {
            const exists = state.spellAuditLog.some((x) => x.id === row.id)
            if (!exists) state = { ...state, spellAuditLog: [row.data, ...state.spellAuditLog].slice(0, 80) }
          }
        } else if (isDm) {
          const exists = state.customEquipment.some((x) => x.id === row.id)
          const next = exists
            ? state.customEquipment.map((x) => (x.id === row.id ? row.data : x))
            : [row.data, ...state.customEquipment]
          state = { ...state, customEquipment: next }
        }
        emit()
      }
    )
  }

  ch.subscribe()
  channel = ch
}

// Initial load if account is already remembered on this phone
if (state.account) {
  loadAllData()
} else {
  fetchProfiles()
}

// ---------- Account actions (No Email or Password!) ----------
export async function joinAsPlayer(name) {
  const clean = name.trim()
  if (!clean) throw new Error('Please enter your name.')
  const id = `player-${slug(clean)}`
  const account = { id, name: clean, role: 'player' }

  const { error } = await supabase
    .from('profiles')
    .upsert({ id, name: clean, role: 'player' })
  if (error) throw error

  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account))
  state = { ...state, account }
  emit()
  await loadAllData()
  return account
}

export async function enterExistingProfile(profile) {
  const account = { id: profile.id, name: profile.name, role: profile.role }
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account))
  state = { ...state, account }
  emit()
  await loadAllData()
  return account
}

export async function joinAsDm(code = '') {
  if (DM_CODE && code.trim().toLowerCase() !== DM_CODE) {
    throw new Error('Wrong DM passphrase.')
  }
  const account = { id: 'dm-afshin', name: 'Afshin', role: 'dm' }
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: account.id, name: account.name, role: 'dm' })
  if (error) throw error

  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account))
  state = { ...state, account }
  emit()
  await loadAllData()
  return account
}

export function signOut() {
  teardownRealtime()
  localStorage.removeItem(ACCOUNT_KEY)
  state = { ...state, account: null, chars: {}, dmNotes: {}, customEquipment: [], syncError: '' }
  emit()
  fetchProfiles()
}

export function refreshData() {
  return loadAllData()
}

// ---------- Hooks ----------
export function useAuth() {
  const s = useSyncExternalStore(subscribe, () => state)
  return {
    loading: s.authLoading,
    dataLoading: s.dataLoading,
    user: s.account,
    profile: s.account,
    role: s.account?.role || 'player',
    isDm: s.account?.role === 'dm',
    profiles: s.profiles,
    syncError: s.syncError,
  }
}

export function useCharacters() {
  const s = useSyncExternalStore(subscribe, () => state)
  return Object.values(s.chars)
}

export function useCharacter(id) {
  const s = useSyncExternalStore(subscribe, () => state)
  return s.chars[id] || null
}

export function useSecretNote(id) {
  const s = useSyncExternalStore(subscribe, () => state)
  return s.dmNotes?.[id] || ''
}

export function useCustomEquipment() {
  const s = useSyncExternalStore(subscribe, () => state)
  return s.customEquipment || []
}

export function useSpellAdmin() {
  const s = useSyncExternalStore(subscribe, () => state)
  return {
    customSpells: s.customSpells || [],
    overrides: s.spellOverrides || {},
    auditLog: s.spellAuditLog || [],
  }
}

export function useFeatureAdmin() {
  const s = useSyncExternalStore(subscribe, () => state)
  return {
    customFeatures: s.customFeatures || [],
    campaignOverrides: s.featureOverrides || {},
  }
}

export function useSaveState() {
  const s = useSyncExternalStore(subscribe, () => state)
  return { status: s.saveStatus, lastSavedAt: s.lastSavedAt, syncError: s.syncError }
}

// ---------- Writing ----------
function stripMeta(char) {
  const copy = { ...char }
  delete copy._ownerId
  return copy
}

function markRecent(key) {
  recentlySaved.add(key)
  setTimeout(() => recentlySaved.delete(key), 900)
}

export function patchCharacter(id, fn) {
  const current = state.chars[id]
  if (!current) return
  const draft = structuredClone(current)
  fn(draft)
  state = { ...state, chars: { ...state.chars, [id]: draft }, saveStatus: 'saving' }
  emit()

  if (pendingTimers.has(id)) clearTimeout(pendingTimers.get(id))
  const timer = setTimeout(async () => {
    pendingTimers.delete(id)
    markRecent(id)
    const latest = state.chars[id]
    if (!latest) return
    const { error } = await supabase
      .from('characters')
      .update({ data: stripMeta(latest), updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) {
      console.warn('Save character error:', error.message)
      state = { ...state, saveStatus: 'error', syncError: error.message }
    } else {
      state = { ...state, saveStatus: 'saved', lastSavedAt: Date.now() }
    }
    emit()
  }, 220)
  pendingTimers.set(id, timer)
}

export async function assignCharacterOwner(charId, ownerId) {
  const current = state.chars[charId]
  if (!current) return
  const next = { ...current, _ownerId: ownerId || '' }
  state = { ...state, chars: { ...state.chars, [charId]: next } }
  emit()
  markRecent(charId)
  const { error } = await supabase
    .from('characters')
    .update({ owner_id: ownerId || null, updated_at: new Date().toISOString() })
    .eq('id', charId)
  if (error) console.warn('Assign owner error:', error.message)
}

export function setSecretNote(id, text) {
  state = { ...state, dmNotes: { ...state.dmNotes, [id]: text } }
  emit()

  const key = `note:${id}`
  if (pendingTimers.has(key)) clearTimeout(pendingTimers.get(key))
  const timer = setTimeout(async () => {
    pendingTimers.delete(key)
    markRecent(key)
    const { error } = await supabase
      .from('dm_notes')
      .upsert({ character_id: id, note: text, updated_at: new Date().toISOString() })
    if (error) console.warn('Save note error:', error.message)
  }, 250)
  pendingTimers.set(key, timer)
}

export async function addCustomEquipment(item) {
  state = { ...state, customEquipment: [item, ...state.customEquipment] }
  emit()
  const { error } = await supabase
    .from('dm_custom_equipment')
    .upsert({ id: item.id, data: item })
  if (error) console.warn('Add custom equipment error:', error.message)
}

export async function deleteCustomEquipment(id) {
  state = { ...state, customEquipment: state.customEquipment.filter((x) => x.id !== id) }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').delete().eq('id', id)
  if (error) console.warn('Delete custom equipment error:', error.message)
}

// ---------- DM Spell Administration (Custom Spells, Overrides & Audit Trail) ----------
async function logSpellAudit(action, spellName, detail = '') {
  const entry = {
    id: `spell_audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor: state.account?.name || 'DM',
    action,
    spellName,
    detail,
  }
  state = { ...state, spellAuditLog: [entry, ...(state.spellAuditLog || [])].slice(0, 80) }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').upsert({ id: entry.id, data: entry })
  if (error) console.warn('Spell audit log error:', error.message)
}

export async function saveCustomSpell(spell, auditAction = 'Save Custom Spell') {
  const recId = spell.id?.startsWith('spell_custom_') ? spell.id : `spell_custom_${spell.id || Date.now()}`
  const payload = { ...spell, id: recId, updatedAt: new Date().toISOString() }
  const exists = state.customSpells.some((x) => x.id === recId)
  const next = exists
    ? state.customSpells.map((x) => (x.id === recId ? payload : x))
    : [payload, ...state.customSpells]
  state = { ...state, customSpells: next }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').upsert({ id: recId, data: payload })
  if (error) console.warn('Save custom spell error:', error.message)
  await logSpellAudit(auditAction, payload.name, `Level ${payload.level} ${payload.school} (${payload.approvalStatus || 'Approved'})`)
  return payload
}

export async function deleteCustomSpell(id, spellName = '') {
  state = { ...state, customSpells: state.customSpells.filter((x) => x.id !== id) }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').delete().eq('id', id)
  if (error) console.warn('Delete custom spell error:', error.message)
  await logSpellAudit('Delete Custom Spell', spellName || id)
}

export async function saveSpellOverride(targetSpellId, patch, spellName = '', auditDetail = '') {
  const recId = `spell_override_${targetSpellId}`
  const prev = state.spellOverrides[targetSpellId] || {}
  const merged = { ...prev, ...patch, _targetSpellId: targetSpellId, updatedAt: new Date().toISOString() }
  state = { ...state, spellOverrides: { ...state.spellOverrides, [targetSpellId]: merged } }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').upsert({ id: recId, data: merged })
  if (error) console.warn('Save spell override error:', error.message)
  await logSpellAudit('Override Spell', spellName || targetSpellId, auditDetail || Object.keys(patch).join(', '))
}

export async function clearSpellOverride(targetSpellId, spellName = '') {
  const recId = `spell_override_${targetSpellId}`
  const next = { ...state.spellOverrides }
  delete next[targetSpellId]
  state = { ...state, spellOverrides: next }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').delete().eq('id', recId)
  if (error) console.warn('Clear spell override error:', error.message)
  await logSpellAudit('Revert Override', spellName || targetSpellId, 'Restored official baseline')
}

export async function saveCustomFeature(feature) {
  const recId = feature.id?.startsWith('feature_custom_') ? feature.id : `feature_custom_${feature.id || Date.now()}`
  const rec = { ...feature, id: recId, origin: feature.origin || 'custom', updatedAt: new Date().toISOString() }
  const idx = (state.customFeatures || []).findIndex((x) => x.id === recId)
  const next = idx !== -1
    ? state.customFeatures.map((x, i) => (i === idx ? rec : x))
    : [rec, ...(state.customFeatures || [])]
  state = { ...state, customFeatures: next }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').upsert({ id: recId, data: rec })
  if (error) console.warn('Save custom feature error:', error.message)
  return rec
}

export async function deleteCustomFeature(id) {
  state = { ...state, customFeatures: (state.customFeatures || []).filter((x) => x.id !== id) }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').delete().eq('id', id)
  if (error) console.warn('Delete custom feature error:', error.message)
}

export async function saveFeatureOverride(targetFeatureId, patch) {
  const recId = `feature_override_${targetFeatureId}`
  const prev = state.featureOverrides?.[targetFeatureId] || {}
  const merged = { ...prev, ...patch, _targetFeatureId: targetFeatureId, updatedAt: new Date().toISOString() }
  state = { ...state, featureOverrides: { ...(state.featureOverrides || {}), [targetFeatureId]: merged } }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').upsert({ id: recId, data: merged })
  if (error) console.warn('Save feature override error:', error.message)
}

export async function clearFeatureOverride(targetFeatureId) {
  const recId = `feature_override_${targetFeatureId}`
  const next = { ...(state.featureOverrides || {}) }
  delete next[targetFeatureId]
  state = { ...state, featureOverrides: next }
  emit()
  const { error } = await supabase.from('dm_custom_equipment').delete().eq('id', recId)
  if (error) console.warn('Clear feature override error:', error.message)
}

export async function bulkUpdateSpellStatus(spellList, status) {
  const nextOverrides = { ...state.spellOverrides }
  const rows = []
  for (const sp of spellList) {
    const recId = `spell_override_${sp.id}`
    const merged = { ...(nextOverrides[sp.id] || {}), approvalStatus: status, _targetSpellId: sp.id, updatedAt: new Date().toISOString() }
    nextOverrides[sp.id] = merged
    rows.push({ id: recId, data: merged })
  }
  state = { ...state, spellOverrides: nextOverrides }
  emit()
  if (rows.length > 0) {
    const { error } = await supabase.from('dm_custom_equipment').upsert(rows)
    if (error) console.warn('Bulk spell status error:', error.message)
    await logSpellAudit('Bulk Status Update', `${rows.length} spells`, `Set status to ${status}`)
  }
}

export async function createCharacter(ownerIdOverride = null) {
  const c = emptyCharacter()
  const ownerId = ownerIdOverride ?? (state.account?.role === 'dm' ? null : state.account?.id || null)
  c._ownerId = ownerId || ''
  if (!c.player && state.account?.name && ownerId === state.account?.id) {
    c.player = state.account.name
  }
  state = { ...state, chars: { ...state.chars, [c.id]: c } }
  emit()

  const { error } = await supabase
    .from('characters')
    .insert({ id: c.id, owner_id: ownerId, data: stripMeta(c) })
  if (error) console.warn('Create character error:', error.message)
  return c.id
}

export async function deleteCharacter(id) {
  const chars = { ...state.chars }
  delete chars[id]
  state = { ...state, chars }
  emit()
  const { error } = await supabase.from('characters').delete().eq('id', id)
  if (error) console.warn('Delete character error:', error.message)
}

export async function resetToSamples() {
  const samples = makeSampleCharacters()
  const rows = samples.map((c) => ({ id: c.id, owner_id: null, data: c, updated_at: new Date().toISOString() }))
  const { error: charErr } = await supabase.from('characters').upsert(rows)
  if (charErr) console.warn('Seed samples error:', charErr.message)

  const noteRows = Object.entries(SAMPLE_DM_NOTES).map(([character_id, note]) => ({
    character_id,
    note,
    updated_at: new Date().toISOString(),
  }))
  const { error: noteErr } = await supabase.from('dm_notes').upsert(noteRows)
  if (noteErr) console.warn('Seed notes error:', noteErr.message)

  await loadAllData()
}
