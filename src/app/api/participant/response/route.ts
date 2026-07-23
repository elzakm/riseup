import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyParticipantToken, COOKIE_NAME } from '@/lib/participant-auth'
import { submitResponseSchema } from '@/lib/validations'

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE_NAME)?.value
    if (!token) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })

    const claims = await verifyParticipantToken(token)
    if (!claims) return NextResponse.json({ error: 'Недействительный токен' }, { status: 401 })

    const body = await request.json()
    const parsed = submitResponseSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message }, { status: 400 })

    const admin = createAdminClient()

    // Upsert: insert or update existing response for this participant + step
    const { data, error } = await admin
      .from('participant_responses')
      .upsert(
        {
          session_id: claims.sessionId,
          participant_id: claims.participantId,
          lesson_step_id: parsed.data.lesson_step_id,
          response: parsed.data.response as any,
          submitted_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'participant_id,lesson_step_id' },
      )
      .select('id')
      .single()

    if (error) {
      console.error('[response] upsert error:', error)
      return NextResponse.json({ error: 'Не удалось сохранить ответ' }, { status: 500 })
    }

    // Also mark progress as completed
    await admin.from('participant_progress').upsert(
      {
        session_id: claims.sessionId,
        participant_id: claims.participantId,
        lesson_step_id: parsed.data.lesson_step_id,
        status: 'completed',
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'participant_id,lesson_step_id' },
    )

    return NextResponse.json({ success: true, id: data?.id })
  } catch (err) {
    console.error('[response] unexpected error:', err)
    return NextResponse.json({ error: 'Внутренняя ошибка' }, { status: 500 })
  }
}
