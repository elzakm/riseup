'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { generateGroupAssignmentSchema } from '@/lib/validations'
import { assignPairs, assignGroups } from '@/lib/grouping'
import type { GroupSetWithGroups } from '@/types'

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

// Same broadcast pattern used by src/app/actions/sessions.ts — duplicated
// locally (rather than imported) so this stays a plain server-only helper
// and is never accidentally exposed as an invokable Server Action.
async function broadcastSessionEvent(sessionId: string, payload: Record<string, unknown>) {
  const admin = createAdminClient()
  const channel = admin.channel(`session:${sessionId}`)
  await channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      await channel.send({ type: 'broadcast', event: 'session_update', payload })
    }
  })
  await new Promise((r) => setTimeout(r, 300))
  await admin.removeChannel(channel)
}

async function recordEvent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sessionId: string,
  eventType: string,
  userId: string,
  payload: Record<string, unknown> = {},
) {
  await supabase.from('session_events').insert({
    session_id: sessionId,
    event_type: eventType,
    actor_type: 'host',
    actor_id: userId,
    payload: payload as any,
  })
}

// Generates a brand-new random pair/group assignment for the given live
// step. Used for both the first "Сформировать" click and every subsequent
// "Перемешать" reshuffle — each call creates a new session_group_sets
// version and deactivates the previous one; nothing is ever deleted.
export async function generateGroupAssignment(input: unknown): Promise<
  | { error: string }
  | { success: true; groupSet: GroupSetWithGroups }
> {
  const { supabase, userId } = await getAuthenticatedHost()

  const parsed = generateGroupAssignmentSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.errors[0]?.message ?? 'Некорректные данные' }
  const { sessionId, lessonStepId, assignmentType, targetGroupSize } = parsed.data

  const session = await getSession(supabase, sessionId, userId)
  if (!session) return { error: 'Сессия не найдена' }
  if (session.status !== 'live') return { error: 'Сессия не активна' }

  const { data: participants } = await supabase
    .from('session_participants')
    .select('id, display_name')
    .eq('session_id', sessionId)
    .eq('connection_status', 'active')

  const active = participants ?? []
  if (active.length < 2) {
    return {
      error: assignmentType === 'pair_work'
        ? 'Недостаточно участников для парной работы'
        : 'Недостаточно участников для групповой работы',
    }
  }

  const groups = assignmentType === 'pair_work'
    ? assignPairs(active)
    : assignGroups(active, targetGroupSize ?? 4)

  const { data: existingSets } = await supabase
    .from('session_group_sets')
    .select('id, version_number, is_active')
    .eq('session_id', sessionId)
    .eq('lesson_step_id', lessonStepId)
    .order('version_number', { ascending: false })

  const nextVersion = (existingSets?.[0]?.version_number ?? 0) + 1
  const activeSetIds = (existingSets ?? []).filter((s) => s.is_active).map((s) => s.id)
  if (activeSetIds.length > 0) {
    await supabase.from('session_group_sets').update({ is_active: false }).in('id', activeSetIds)
  }

  const resolvedTargetSize = assignmentType === 'group_work' ? (targetGroupSize ?? 4) : null

  const { data: groupSet, error: groupSetError } = await supabase
    .from('session_group_sets')
    .insert({
      session_id: sessionId,
      lesson_step_id: lessonStepId,
      assignment_type: assignmentType,
      target_group_size: resolvedTargetSize,
      version_number: nextVersion,
      is_active: true,
      created_by: userId,
    })
    .select('id, created_at')
    .single()

  if (groupSetError || !groupSet) {
    console.error('[generateGroupAssignment:group_set]', groupSetError)
    return { error: 'Не удалось сформировать распределение' }
  }

  const labelPrefix = assignmentType === 'pair_work' ? 'Пара' : 'Группа'
  const groupRows = groups.map((_, i) => ({
    group_set_id: groupSet.id,
    label: `${labelPrefix} ${i + 1}`,
    position: i,
  }))

  const { data: insertedGroups, error: groupsError } = await supabase
    .from('session_groups')
    .insert(groupRows)
    .select('id, label, position')

  if (groupsError || !insertedGroups) {
    console.error('[generateGroupAssignment:groups]', groupsError)
    return { error: 'Не удалось сформировать распределение' }
  }

  const orderedGroups = [...insertedGroups].sort((a, b) => a.position - b.position)
  const memberRows = orderedGroups.flatMap((g, i) =>
    groups[i]!.map((p) => ({ group_id: g.id, participant_id: p.id })),
  )

  const { error: membersError } = await supabase.from('session_group_members').insert(memberRows)
  if (membersError) {
    console.error('[generateGroupAssignment:members]', membersError)
    return { error: 'Не удалось сформировать распределение' }
  }

  const isReshuffle = nextVersion > 1
  const eventType = assignmentType === 'pair_work'
    ? (isReshuffle ? 'host_reshuffled_pairs' : 'host_generated_pairs')
    : (isReshuffle ? 'host_reshuffled_groups' : 'host_generated_groups')

  await recordEvent(supabase, sessionId, eventType, userId, {
    lesson_step_id: lessonStepId,
    version_number: nextVersion,
    group_count: groups.length,
    participant_count: active.length,
  })

  await broadcastSessionEvent(sessionId, { type: 'GROUPS_UPDATED', stepId: lessonStepId, groupSetId: groupSet.id })

  const groupSetWithGroups: GroupSetWithGroups = {
    id: groupSet.id,
    sessionId,
    lessonStepId,
    assignmentType,
    targetGroupSize: resolvedTargetSize,
    versionNumber: nextVersion,
    isActive: true,
    createdAt: groupSet.created_at,
    groups: orderedGroups.map((g, i) => ({
      id: g.id,
      label: g.label,
      position: g.position,
      members: groups[i]!.map((p) => ({ participantId: p.id, displayName: p.display_name })),
    })),
  }

  revalidatePath(`/sessions/${sessionId}`)
  return { success: true, groupSet: groupSetWithGroups }
}
