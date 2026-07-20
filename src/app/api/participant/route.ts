import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyParticipantToken, COOKIE_NAME } from '@/lib/participant-auth'
import type { ParticipantGroupAssignment, SessionStateForParticipant } from '@/types'

// Loads the participant's OWN active group/pair assignment for whichever
// step is currently live — never returns other groups' membership.
async function loadGroupAssignment(
  admin: ReturnType<typeof createAdminClient>,
  sessionId: string,
  participantId: string,
  currentStepId: string | null,
): Promise<ParticipantGroupAssignment | null> {
  if (!currentStepId) return null

  const { data: activeSet } = await admin
    .from('session_group_sets')
    .select('id, assignment_type, version_number, session_groups(id, label, session_group_members(participant_id, session_participants(display_name)))')
    .eq('session_id', sessionId)
    .eq('lesson_step_id', currentStepId)
    .eq('is_active', true)
    .maybeSingle()

  if (!activeSet) return null

  const groups = (activeSet.session_groups ?? []) as unknown as {
    id: string
    label: string
    session_group_members: { participant_id: string; session_participants: { display_name: string } | null }[]
  }[]

  const group = groups.find((g) => g.session_group_members.some((m) => m.participant_id === participantId))
  if (!group) return null

  return {
    assignmentType: activeSet.assignment_type,
    groupSetId: activeSet.id,
    versionNumber: activeSet.version_number,
    groupId: group.id,
    groupLabel: group.label,
    members: group.session_group_members.map((m) => ({
      participantId: m.participant_id,
      displayName: m.session_participants?.display_name ?? '',
    })),
  }
}

// GET /api/participant — returns full session state for the current participant
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE_NAME)?.value
    if (!token) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })

    const claims = await verifyParticipantToken(token)
    if (!claims) return NextResponse.json({ error: 'Недействительный токен' }, { status: 401 })

    const admin = createAdminClient()

    const [{ data: session }, { data: participant }, { data: snapshot }, { data: words }, { data: responses }] = await Promise.all([
      admin.from('sessions')
        .select('id, status, current_step_id, title, join_code')
        .eq('id', claims.sessionId)
        .single(),
      admin.from('session_participants')
        .select('id, display_name, prepare_completed_at, homework_completed_at, connection_status')
        .eq('id', claims.participantId)
        .single(),
      admin.from('session_lesson_snapshots')
        .select('lesson_snapshot')
        .eq('session_id', claims.sessionId)
        .single(),
      admin.from('session_words')
        .select('id, term, translation, example')
        .eq('session_id', claims.sessionId)
        .order('created_at'),
      admin.from('participant_responses')
        .select('lesson_step_id, response')
        .eq('participant_id', claims.participantId),
    ])

    if (!session || !participant) {
      return NextResponse.json({ error: 'Сессия не найдена' }, { status: 404 })
    }

    // Update last_seen_at
    await admin.from('session_participants')
      .update({ last_seen_at: new Date().toISOString(), connection_status: 'active' })
      .eq('id', claims.participantId)

    const groupAssignment = await loadGroupAssignment(admin, claims.sessionId, claims.participantId, session.current_step_id)

    const state: SessionStateForParticipant = {
      session: {
        id: session.id,
        status: session.status,
        current_step_id: session.current_step_id,
        title: session.title,
        join_code: session.join_code,
      },
      participant: {
        id: participant.id,
        display_name: participant.display_name,
        prepare_completed_at: participant.prepare_completed_at,
        homework_completed_at: participant.homework_completed_at,
      },
      snapshot: snapshot ? (snapshot.lesson_snapshot as any) : null,
      words: words ?? [],
      groupAssignment,
      responses: Object.fromEntries((responses ?? []).map((r) => [r.lesson_step_id, r.response as Record<string, unknown>])),
    }

    return NextResponse.json(state)
  } catch (err) {
    console.error('[participant state] error:', err)
    return NextResponse.json({ error: 'Внутренняя ошибка' }, { status: 500 })
  }
}

// PATCH /api/participant — update participant (homework completion, etc.)
export async function PATCH(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE_NAME)?.value
    if (!token) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })

    const claims = await verifyParticipantToken(token)
    if (!claims) return NextResponse.json({ error: 'Недействительный токен' }, { status: 401 })

    const body = await request.json()
    const admin = createAdminClient()

    const updates: {
      homework_completed_at?: string
      prepare_completed_at?: string
      connection_status?: 'active' | 'disconnected'
    } = {}
    if (body.homework_completed_at !== undefined) updates.homework_completed_at = body.homework_completed_at
    if (body.prepare_completed_at !== undefined) updates.prepare_completed_at = body.prepare_completed_at
    if (body.connection_status !== undefined) updates.connection_status = body.connection_status

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'Нет данных для обновления' }, { status: 400 })
    }

    const { error } = await admin.from('session_participants')
      .update(updates)
      .eq('id', claims.participantId)

    if (error) return NextResponse.json({ error: 'Ошибка обновления' }, { status: 500 })

    if (body.homework_completed_at) {
      await admin.from('session_events').insert({
        session_id: claims.sessionId,
        event_type: 'participant_completed_homework',
        actor_type: 'participant',
        actor_id: claims.participantId,
        payload: {},
      })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[participant patch] error:', err)
    return NextResponse.json({ error: 'Внутренняя ошибка' }, { status: 500 })
  }
}

// DELETE /api/participant — leave session (clears cookie, doesn't delete DB record)
export async function DELETE() {
  const response = NextResponse.json({ success: true })
  response.cookies.delete(COOKIE_NAME)
  return response
}
