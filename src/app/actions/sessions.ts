'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createSessionSchema, addWordSchema } from '@/lib/validations'
import { generateJoinCode } from '@/lib/utils'
import type { LessonSnapshotData } from '@/types'

async function getAuthenticatedHost() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  return { supabase, userId: user.id }
}

async function getSession(supabase: Awaited<ReturnType<typeof createClient>>, sessionId: string, userId: string) {
  const { data } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('host_id', userId)
    .single()
  return data
}

// Broadcast a realtime event to all session listeners (participants + host)
async function broadcastSessionEvent(
  sessionId: string,
  payload: Record<string, unknown>,
) {
  const admin = createAdminClient()
  // Use Supabase Realtime broadcast via a system channel
  const channel = admin.channel(`session:${sessionId}`)
  await channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      await channel.send({
        type: 'broadcast',
        event: 'session_update',
        payload,
      })
    }
  })
  // Small delay to ensure message is sent before channel is removed
  await new Promise((r) => setTimeout(r, 300))
  await admin.removeChannel(channel)
}

export async function createSession(formData: FormData) {
  const { supabase, userId } = await getAuthenticatedHost()

  const raw = {
    lesson_id: formData.get('lesson_id'),
    title: formData.get('title') || undefined,
  }

  const parsed = createSessionSchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.errors[0]?.message }

  // Verify lesson ownership
  const { data: lesson } = await supabase
    .from('lessons')
    .select('*, lesson_steps(*)')
    .eq('id', parsed.data.lesson_id)
    .eq('owner_id', userId)
    .is('deleted_at', null)
    .single()

  if (!lesson) return { error: 'Урок не найден' }

  // Generate a unique join code with retry
  let joinCode = ''
  let attempts = 0
  while (attempts < 10) {
    const candidate = generateJoinCode()
    const { data: existing } = await supabase
      .from('sessions')
      .select('id')
      .eq('join_code', candidate)
      .single()
    if (!existing) { joinCode = candidate; break }
    attempts++
  }
  if (!joinCode) return { error: 'Не удалось сгенерировать код сессии' }

  const { data: session, error } = await supabase
    .from('sessions')
    .insert({
      lesson_id: lesson.id,
      host_id: userId,
      join_code: joinCode,
      title: parsed.data.title ?? lesson.title,
      status: 'scheduled',
    })
    .select('id')
    .single()

  if (error || !session) {
    console.error('[createSession]', error)
    return { error: 'Не удалось создать сессию' }
  }

  // Create immutable lesson snapshot for this session
  const snapshot: LessonSnapshotData = {
    id: lesson.id,
    title: lesson.title,
    description: lesson.description,
    language: lesson.language,
    level: lesson.level,
    steps: (lesson.lesson_steps as any[])
      .filter((s: any) => !s.deleted_at)
      .map((s: any) => ({
        id: s.id,
        phase: s.phase,
        type: s.type,
        title: s.title,
        instructions: s.instructions,
        content: s.content,
        position: s.position,
        is_required: s.is_required,
      }))
      .sort((a, b) => a.position - b.position),
  }

  await supabase.from('session_lesson_snapshots').insert({
    session_id: session.id,
    lesson_snapshot: { lesson: snapshot } as any,
  })

  revalidatePath('/sessions')
  return { success: true, sessionId: session.id }
}

export async function openLobby(sessionId: string) {
  const { supabase, userId } = await getAuthenticatedHost()
  const session = await getSession(supabase, sessionId, userId)
  if (!session) return { error: 'Сессия не найдена' }
  if (session.status !== 'scheduled') return { error: 'Недопустимый переход статуса' }

  const { error } = await supabase
    .from('sessions')
    .update({ status: 'lobby' })
    .eq('id', sessionId)

  if (error) return { error: 'Не удалось открыть лобби' }

  await recordEvent(supabase, sessionId, 'host_opened_lobby', 'host', userId)
  await broadcastSessionEvent(sessionId, { type: 'SESSION_STATUS', status: 'lobby' })

  revalidatePath(`/sessions/${sessionId}`)
  return { success: true }
}

export async function startLiveSession(sessionId: string) {
  const { supabase, userId } = await getAuthenticatedHost()
  const session = await getSession(supabase, sessionId, userId)
  if (!session) return { error: 'Сессия не найдена' }
  if (!['scheduled', 'lobby'].includes(session.status)) return { error: 'Недопустимый переход статуса' }

  // Find the first live step from the snapshot
  const { data: snap } = await supabase
    .from('session_lesson_snapshots')
    .select('lesson_snapshot')
    .eq('session_id', sessionId)
    .single()

  const snapshotData = snap?.lesson_snapshot as any
  const liveSteps: any[] = (snapshotData?.lesson?.steps ?? [])
    .filter((s: any) => s.phase === 'live')
    .sort((a: any, b: any) => a.position - b.position)

  const firstStepId = liveSteps[0]?.id ?? null

  const { error } = await supabase
    .from('sessions')
    .update({
      status: 'live',
      current_step_id: firstStepId,
      started_at: new Date().toISOString(),
    })
    .eq('id', sessionId)

  if (error) return { error: 'Не удалось начать сессию' }

  await recordEvent(supabase, sessionId, 'host_started_live', 'host', userId, { first_step_id: firstStepId })
  await broadcastSessionEvent(sessionId, { type: 'SESSION_STATUS', status: 'live', stepId: firstStepId })

  revalidatePath(`/sessions/${sessionId}`)
  return { success: true }
}

export async function changeCurrentStep(sessionId: string, stepId: string | null) {
  const { supabase, userId } = await getAuthenticatedHost()
  const session = await getSession(supabase, sessionId, userId)
  if (!session) return { error: 'Сессия не найдена' }
  if (session.status !== 'live') return { error: 'Сессия не активна' }

  const { error } = await supabase
    .from('sessions')
    .update({ current_step_id: stepId })
    .eq('id', sessionId)

  if (error) return { error: 'Не удалось изменить шаг' }

  await recordEvent(supabase, sessionId, 'host_changed_step', 'host', userId, { step_id: stepId })
  await broadcastSessionEvent(sessionId, { type: 'STEP_CHANGED', stepId })

  revalidatePath(`/sessions/${sessionId}`)
  return { success: true }
}

export async function endLiveSession(sessionId: string) {
  const { supabase, userId } = await getAuthenticatedHost()
  const session = await getSession(supabase, sessionId, userId)
  if (!session) return { error: 'Сессия не найдена' }
  if (session.status !== 'live') return { error: 'Сессия не активна' }

  const now = new Date().toISOString()
  const { error } = await supabase
    .from('sessions')
    .update({
      status: 'homework',
      live_ended_at: now,
      homework_opened_at: now,
      current_step_id: null,
    })
    .eq('id', sessionId)

  if (error) return { error: 'Не удалось завершить сессию' }

  await recordEvent(supabase, sessionId, 'host_ended_live', 'host', userId)
  await broadcastSessionEvent(sessionId, { type: 'SESSION_STATUS', status: 'homework', stepId: null })

  revalidatePath(`/sessions/${sessionId}`)
  return { success: true }
}

export async function completeSession(sessionId: string) {
  const { supabase, userId } = await getAuthenticatedHost()
  const session = await getSession(supabase, sessionId, userId)
  if (!session) return { error: 'Сессия не найдена' }
  if (!['homework', 'live'].includes(session.status)) return { error: 'Недопустимый переход статуса' }

  const { error } = await supabase
    .from('sessions')
    .update({ status: 'completed', completed_at: new Date().toISOString() })
    .eq('id', sessionId)

  if (error) return { error: 'Не удалось завершить сессию' }

  await recordEvent(supabase, sessionId, 'session_completed', 'host', userId)
  await broadcastSessionEvent(sessionId, { type: 'SESSION_STATUS', status: 'completed' })

  revalidatePath(`/sessions/${sessionId}`)
  revalidatePath('/history')
  return { success: true }
}

export async function addSessionWord(sessionId: string, input: unknown) {
  const { supabase, userId } = await getAuthenticatedHost()
  const session = await getSession(supabase, sessionId, userId)
  if (!session) return { error: 'Сессия не найдена' }

  const parsed = addWordSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.errors[0]?.message }

  const { data: word, error } = await supabase
    .from('session_words')
    .insert({
      session_id: sessionId,
      created_by: userId,
      term: parsed.data.term,
      translation: parsed.data.translation ?? null,
      example: parsed.data.example ?? null,
      notes: parsed.data.notes ?? null,
    })
    .select('id, term, translation, example')
    .single()

  if (error || !word) return { error: 'Не удалось добавить слово' }

  await recordEvent(supabase, sessionId, 'host_added_word', 'host', userId, { term: parsed.data.term })
  await broadcastSessionEvent(sessionId, { type: 'WORD_ADDED', word })

  revalidatePath(`/sessions/${sessionId}`)
  return { success: true, word }
}

async function recordEvent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sessionId: string,
  eventType: string,
  actorType: 'host' | 'participant' | 'system',
  actorId: string | null,
  payload: Record<string, unknown> = {},
) {
  await supabase.from('session_events').insert({
    session_id: sessionId,
    event_type: eventType,
    actor_type: actorType,
    actor_id: actorId,
    payload: payload as any,
  })
}
