// ---------------------------------------------------------------
// store.js - Real-time Supabase sync + Email/Password Auth + Roles
// ---------------------------------------------------------------
import { useSyncExternalStore } from 'react'
import { supabase } from './supabase.js'
import { emptyCharacter, deepMerge } from './model.js'
import { makeSampleCharacters, SAMPLE_DM_NOTES } from './sampleCharacters.js'

const upgrade = (c) => deepMerge(emptyCharacter(), c)

let state = {
  authLoading: true,
  dataLoading: false,
  user: null,
  profile: null, // { id, email, display_name, role: 'player' | 'dm' }
  profiles: [],  // DM-only: list of all user profiles for assigning characters
  chars: {},     // id -> character object (with _ownerId)
  dmNotes: {},   // charId -> string (DM-only)
  customEquipment: [], // DM-only homebrew items
  syncError: '',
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

async function fetchProfile(user) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  if (data) return data
  if (error) console.warn('Profile fetch:', error.message)
  return {
    id: user.id,
    email: user.email || '',
    display_name: user.user_metadata?.display_name || (user.email || '').split('@')[0],
    role: 'player',
  }
}

async function loadAllData() {
  const user = state.user
  if (!user) return
  state = { ...state, dataLoading: true, syncError: '' }
  emit()

  try {
    const profile = await fetchProfile(user)
    const isDm = profile.role === 'dm'

    const { data: charRows, error: charErr } = await supabase
      .from('characters')
      .select('id, owner_id, data, updated_at')
      .order('updated_at', { ascending: true })

    if (charErr) throw charErr

    const chars = {}
    for (const row of charRows || []) {
      const c = upgrade(row.data)
      c._ownerId = row.owner_id || ''
      chars[row.id] = c
    }

    let dmNotes = {}
    let customEquipment = []
    let profiles = []

    if (isDm) {
      const [notesRes, eqRes, profRes] = await Promise.all([
        supabase.from('dm_notes').select('character_id, note'),
        supabase.from('dm_custom_equipment').select('id, data').order('created_at', { ascending: false }),
        supabase.from('profiles').select('id, email, display_name, role').order('email', { ascending: true }),
      ])
      if (notesRes.data) {
        for (const n of notesRes.data) dmNotes[n.character_id] = n.note || ''
      }
      if (eqRes.data) {
        customEquipment = eqRes.data.map((r) => r.data)
      }
      if (profRes.data) {
        profiles = profRes.data
      }
    }

    state = {
      ...state,
      profile,
      profiles,
      chars,
      dmNotes,
      customEquipment,
      dataLoading: false,
      syncError: '',
    }
    emit()
    setupRealtime(isDm)
  } catch (err) {
    console.error('Supabase load error:', err)
    state = {
      ...state,
      dataLoading: false,
      syncError: err.message || 'Could not load data from Supabase. Make sure supabase_setup.sql was run.',
    }
    emit()
  }
}

function setupRealtime(isDm) {
  teardownRealtime()
  const ch = supabase.channel('nirn-folio-realtime')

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
      if (pendingTimers.has(row.id) || recentlySaved.has(row.id)) return
      const c = upgrade(row.data)
      c._ownerId = row.owner_id || ''
      state = { ...state, chars: { ...state.chars, [row.id]: c } }
      emit()
    }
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
          state = { ...state, customEquipment: state.customEquipment.filter((x) => x.id !== id) }
          emit()
          return
        }
        const row = payload.new
        if (!row?.data) return
        const exists = state.customEquipment.some((x) => x.id === row.id)
        const next = exists
          ? state.customEquipment.map((x) => (x.id === row.id ? row.data : x))
          : [row.data, ...state.customEquipment]
        state = { ...state, customEquipment: next }
        emit()
      }
    )

    ch.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'profiles' },
      async () => {
        const { data } = await supabase.from('profiles').select('id, email, display_name, role').order('email')
        if (data) { state = { ...state, profiles: data }; emit() }
      }
    )
  }

  ch.subscribe()
  channel = ch
}

// Initialize auth listener once on startup
supabase.auth.getSession().then(({ data }) => {
  state = { ...state, authLoading: false, user: data.session?.user || null }
  emit()
  if (data.session?.user) loadAllData()
})

supabase.auth.onAuthStateChange((_event, session) => {
  const nextUser = session?.user || null
  const prevId = state.user?.id
  state = { ...state, authLoading: false, user: nextUser }
  if (!nextUser) {
    teardownRealtime()
    state = { ...state, profile: null, profiles: [], chars: {}, dmNotes: {}, customEquipment: [], syncError: '' }
    emit()
  } else if (nextUser.id !== prevId) {
    emit()
    loadAllData()
  }
})

// ---------- Auth actions ----------
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw error
  return data
}

export async function signUp(email, password, displayName = '') {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: displayName.trim() } },
  })
  if (error) throw error
  return data
}

export async function signOut() {
  teardownRealtime()
  await supabase.auth.signOut()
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
    user: s.user,
    profile: s.profile,
    role: s.profile?.role || 'player',
    isDm: s.profile?.role === 'dm',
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

// ---------- Writing (optimistic + Supabase sync) ----------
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
  state = { ...state, chars: { ...state.chars, [id]: draft } }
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
    if (error) console.warn('Save character error:', error.message)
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

export async function createCharacter(ownerIdOverride = null) {
  const c = emptyCharacter()
  const ownerId = ownerIdOverride ?? (state.profile?.role === 'dm' ? null : state.user?.id || null)
  c._ownerId = ownerId || ''
  if (!c.player && state.profile?.display_name && ownerId === state.user?.id) {
    c.player = state.profile.display_name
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
