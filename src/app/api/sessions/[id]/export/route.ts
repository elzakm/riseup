import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

interface Props { params: Promise<{ id: string }> }

export async function GET(request: NextRequest, { params }: Props) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Verify host owns this session
  const { data: session } = await supabase
    .from('sessions')
    .select('id, title, join_code')
    .eq('id', id)
    .eq('host_id', user.id)
    .single()

  if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const [{ data: participants }, { data: responses }, { data: snapshot }] = await Promise.all([
    supabase.from('session_participants').select('*').eq('session_id', id).order('joined_at'),
    supabase.from('participant_responses').select('*').eq('session_id', id),
    supabase.from('session_lesson_snapshots').select('lesson_snapshot').eq('session_id', id).single(),
  ])

  const steps = (snapshot?.lesson_snapshot as any)?.lesson?.steps ?? []
  const stepById = Object.fromEntries(steps.map((s: any) => [s.id, s]))
  const participantById = Object.fromEntries((participants ?? []).map((p) => [p.id, p]))

  // Build CSV rows
  const rows: string[][] = [
    ['Участник', 'Блок', 'Тип блока', 'Фаза', 'Ответ', 'Отправлено'],
  ]

  for (const response of (responses ?? [])) {
    const participant = participantById[response.participant_id]
    const step = stepById[response.lesson_step_id]
    rows.push([
      participant?.display_name ?? response.participant_id,
      step?.title ?? response.lesson_step_id,
      step?.type ?? '',
      step?.phase ?? '',
      JSON.stringify(response.response),
      response.submitted_at,
    ])
  }

  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')
  const filename = `riseup-session-${session.join_code}-${new Date().toISOString().split('T')[0]}.csv`

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
