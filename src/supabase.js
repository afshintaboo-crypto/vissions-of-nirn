import { createClient } from '@supabase/supabase-js'

const RAW_URL = import.meta.env.VITE_SUPABASE_URL || 'https://rambhzsckwoevjsgmwxr.supabase.co'
export const SUPABASE_URL = RAW_URL.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '')
export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_W1LAgaQdjDGxwoE0dyB8zg_hHHsD18L'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  realtime: {
    params: { eventsPerSecond: 10 },
  },
})
