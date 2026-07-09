import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyParticipantToken, COOKIE_NAME } from '@/lib/participant-auth'
import type { SessionStateForParticipant } from '@/types'

// GET /api/participant — returns full session state for the current participant
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE_NAME)?.value
    if (!token) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })

    const claims = await verifyParticipantToken(token)
    if (!claims) return NextResponse.json({ error: 'Недействительный токен' }, { status: 401 })

    const admin = createAdminClient()

    const [{ data: session }, { data: participant }, { data: snapshot }, { data: words }] = await Promise.all([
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
    ])

    if (!session || !participant) {
      return NextResponse.json({ error: 'Сессия не найдена' }, { status: 404 })
    }

    // Update last_seen_at
    await admin.from('session_participants')
      .update({ last_seen_at: new Date().toISOString(), connection_status: 'active' })
      .eq('id', claims.participantId)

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

    const updates: Record<string, unknown> = {}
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
export async function DELETE(request: NextRequest) {
  const response = NextResponse.json({ success: true })
  response.cookies.delete(COOKIE_NAME)
  return response
}
