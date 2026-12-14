import { createClient } from '@supabase/supabase-js'
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './supabase-config.js'

/* ------------------------------------------------------------------ */
/* Cliente Supabase + sincronização clients/projects/leads/posts/notes/templates/approvals/proposals/transactions/contracts/receipts/subscriptions/timelogs/management/briefings/packages */
/*                                                                    */
/* Cada item vira uma linha: { id, user_id, data (jsonb), updated_at }*/
/* A regra RLS no banco garante que cada usuário só enxerga as        */
/* próprias linhas — a chave anon é pública, a proteção é o RLS.      */
/* ------------------------------------------------------------------ */

export const COLLECTIONS = ['clients', 'projects', 'leads', 'posts', 'notes', 'templates', 'approvals', 'proposals', 'transactions', 'contracts', 'receipts', 'subscriptions', 'timelogs', 'management', 'briefings', 'packages']

export function isConfigured(url = SUPABASE_URL, key = SUPABASE_ANON_KEY) {
  return (
    typeof url === 'string' &&
    /^https:\/\/.+\.supabase\.co\/?$/.test(url.trim()) &&
    typeof key === 'string' &&
    key.trim().length > 20 &&
    !key.includes('COLE_AQUI')
  )
}

let client = null
export function getSupabase() {
  if (!isConfigured()) return null
  if (!client) client = createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim())
  return client
}

/* Mensagens de erro do Supabase Auth traduzidas para pt-BR amigável. */
export function translateAuthError(error) {
  const message = String(error?.message || error || '')
  if (/invalid login credentials/i.test(message))
    return 'E-mail ou senha incorretos. Confere e tenta de novo.'
  if (/email not confirmed/i.test(message))
    return 'Seu e-mail ainda não foi confirmado. Abre a caixa de entrada e clica no link que enviamos.'
  if (/user already registered/i.test(message))
    return 'Esse e-mail já tem conta. Tenta entrar em vez de criar.'
  if (/password should be at least/i.test(message))
    return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/unable to validate email|invalid email/i.test(message))
    return 'Esse e-mail não parece válido. Confere a digitação.'
  if (/rate limit|too many requests/i.test(message))
    return 'Muitas tentativas seguidas. Espera um minutinho e tenta de novo.'
  if (/fetch|network/i.test(message))
    return 'Sem conexão com o servidor. Confere sua internet e tenta de novo.'
  return 'Algo deu errado. Tenta de novo em instantes.'
}

/* Diferença entre a foto anterior sincronizada e a lista atual:
   itens novos/alterados sobem (upsert), removidos são apagados. */
export function diffCollection(previous, next) {
  const prevById = new Map((previous || []).map(item => [item.id, JSON.stringify(item)]))
  const nextIds = new Set((next || []).map(item => item.id))
  const upserts = (next || []).filter(item => prevById.get(item.id) !== JSON.stringify(item))
  const deletes = (previous || []).filter(item => !nextIds.has(item.id)).map(item => item.id)
  return { upserts, deletes }
}

/* Approvals (v14) e briefings (v21) têm colunas próprias além do
   jsonb: token_hash,
   expires_at e revoked são a fonte da verdade no banco (é nelas que
   as funções RPC do portal público conferem o link). Na leitura, as
   colunas vencem o jsonb; na escrita, sobem espelhadas a partir do
   item. O token PURO nunca passa por aqui — só o hash. */
function tokenRow(item, userId, now) {
  return {
    id: item.id,
    user_id: userId,
    token_hash: item.tokenHash,
    expires_at: item.expiresAt || null,
    revoked: Boolean(item.revoked),
    data: item,
    updated_at: now,
  }
}

function tokenFromRow(row) {
  return {
    ...(row.data || {}),
    id: row.id,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at || null,
    revoked: Boolean(row.revoked),
  }
}

export async function pullAll(supabase) {
  const result = {}
  for (const table of COLLECTIONS) {
    if (table === 'approvals' || table === 'briefings') {
      const { data, error } = await supabase
        .from(table)
        .select('id, data, token_hash, expires_at, revoked, updated_at')
        .order('updated_at', { ascending: false })
      if (error) throw error
      result[table] = (data || []).map(tokenFromRow)
      continue
    }
    const { data, error } = await supabase
      .from(table)
      .select('id, data, updated_at')
      .order('updated_at', { ascending: false })
    if (error) throw error
    result[table] = (data || []).map(row => row.data)
  }
  return result
}

export async function pushDiff(supabase, userId, previous, next) {
  for (const table of COLLECTIONS) {
    const { upserts, deletes } = diffCollection(previous?.[table], next?.[table])
    if (upserts.length > 0) {
      const now = new Date().toISOString()
      const rows =
        table === 'approvals' || table === 'briefings'
          ? upserts.map(item => tokenRow(item, userId, now))
          : upserts.map(item => ({ id: item.id, user_id: userId, data: item, updated_at: now }))
      const { error } = await supabase.from(table).upsert(rows, { onConflict: 'user_id,id' })
      if (error) throw error
    }
    if (deletes.length > 0) {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('user_id', userId)
        .in('id', deletes)
      if (error) throw error
    }
  }
}

export function isEmptyData(data) {
  return COLLECTIONS.every(table => !data?.[table]?.length)
}

/* Só as aprovações, para o botão "Atualizar respostas" e para a
   abertura da tela Aprovações: a resposta do cliente entra no banco
   pela função RPC, então é relendo a tabela (como dono) que o Studio
   fica sabendo. */
export async function pullApprovals(supabase) {
  const { data, error } = await supabase
    .from('approvals')
    .select('id, data, token_hash, expires_at, revoked, updated_at')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data || []).map(tokenFromRow)
}

/* Idem para briefings (v21): a resposta do cliente entra pela RPC
   submit_briefing; reler a tabela como dono é como o Studio fica
   sabendo (botão "Atualizar respostas" e abertura da tela). */
export async function pullBriefings(supabase) {
  const { data, error } = await supabase
    .from('briefings')
    .select('id, data, token_hash, expires_at, revoked, updated_at')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data || []).map(tokenFromRow)
}
