import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { joinSessionSchema } from '@/lib/validations'
import { signParticipantToken, hashToken, COOKIE_NAME } from '@/lib/participant-auth'
import type { JoinSessionResponse } from '@/types'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = joinSessionSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Некорректные данные' }, { status: 400 })
    }

    const { join_code, display_name } = parsed.data
    const admin = createAdminClient()

    // Find the session by code
    const { data: session } = await admin
      .from('sessions')
      .select('id, status, title')
      .eq('join_code', join_code)
      .single()

    if (!session) {
      return NextResponse.json({ error: 'Сессия с таким кодом не найдена' }, { status: 404 })
    }

    if (['completed', 'cancelled'].includes(session.status)) {
      return NextResponse.json({
        error: session.status === 'completed'
          ? 'Эта сессия уже завершена'
          : 'Эта сессия отменена',
      }, { status: 400 })
    }

    if (session.status === 'scheduled') {
      return NextResponse.json({ error: 'Лобби ещё не открыто. Попробуйте позже.' }, { status: 400 })
    }

    // Check for existing participant with a valid token in the cookie
    const existingToken = request.cookies.get(COOKIE_NAME)?.value
    if (existingToken) {
      const { verifyParticipantToken } = await import('@/lib/participant-auth')
      const claims = await verifyParticipantToken(existingToken)
      if (claims && claims.sessionId === session.id) {
        // Participant is already in this session — return existing data
        const { data: existingParticipant } = await admin
          .from('session_participants')
          .select('id')
          .eq('id', claims.participantId)
          .eq('session_id', session.id)
          .single()

        if (existingParticipant) {
          // Update last_seen_at and connection_status
          await admin.from('session_participants').update({
            last_seen_at: new Date().toISOString(),
            connection_status: 'active',
          }).eq('id', existingParticipant.id)

          const response = NextResponse.json<JoinSessionResponse>({
            participantId: existingParticipant.id,
            sessionId: session.id,
            sessionTitle: session.title,
          })

          // Refresh the cookie
          response.cookies.set(COOKIE_NAME, existingToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 7 * 24 * 60 * 60,
            path: '/',
          })

          return response
        }
      }
    }

    // Create new participant record
    // Generate a unique token
    const token = await signParticipantToken({ participantId: '', sessionId: session.id })
    const tokenHash = await hashToken(token)

    // Check for existing participant with this token hash (unlikely but safe)
    const { data: existing } = await admin
      .from('session_participants')
      .select('id')
      .eq('session_id', session.id)
      .eq('participant_token_hash', tokenHash)
      .single()

    let participantId: string

    if (existing) {
      participantId = existing.id
      await admin.from('session_participants').update({
        display_name,
        last_seen_at: new Date().toISOString(),
        connection_status: 'active',
      }).eq('id', participantId)
    } else {
      const { data: participant, error } = await admin
        .from('session_participants')
        .insert({
          session_id: session.id,
          display_name,
          participant_token_hash: tokenHash,
          joined_at: new Date().toISOString(),
          last_seen_at: new Date().toISOString(),
          connection_status: 'active',
        })
        .select('id')
        .single()

      if (error || !participant) {
        console.error('[join] insert participant error:', error)
        return NextResponse.json({ error: 'Не удалось присоединиться' }, { status: 500 })
      }

      participantId = participant.id

      // Record event
      await admin.from('session_events').insert({
        session_id: session.id,
        event_type: 'participant_joined',
        actor_type: 'participant',
        actor_id: participantId,
        payload: { display_name },
      })
    }

    // Sign a proper token with the correct participantId
    const finalToken = await signParticipantToken({ participantId, sessionId: session.id })
    const finalHash = await hashToken(finalToken)

    // Update the token hash to match the final signed token
    await admin.from('session_participants').update({ participant_token_hash: finalHash }).eq('id', participantId)

    const response = NextResponse.json<JoinSessionResponse>({
      participantId,
      sessionId: session.id,
      sessionTitle: session.title,
    })

    response.cookies.set(COOKIE_NAME, finalToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    })

    return response
  } catch (err) {
    console.error('[join] unexpected error:', err)
    return NextResponse.json({ error: 'Внутренняя ошибка сервера' }, { status: 500 })
  }
}
