import type { SupabaseClient } from '@supabase/supabase-js'
import type { Api } from './types'
import { createSupabaseApi } from './api-supabase'
import { createLocalApi } from './api-local'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

let api: Api
let supabase: SupabaseClient | null = null

if (url && key) {
  const r = createSupabaseApi(url, key)
  api = r.api
  supabase = r.client
} else {
  api = createLocalApi()
}

export { api, supabase }
