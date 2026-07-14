import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Download, Users, CheckCircle, MessageSquare, BookOpen } from 'lucide-react'
import { formatDateTime } from '@/lib/utils'

interface Props { params: Promise<{ id: string }> }

export default async function SessionHistoryPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: session } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', id)
    .eq('host_id', user.id)
    .single()

  if (!session) notFound()

  const [
    { data: snapshot },
    { data: participants },
    { data: responses },
    { data: words },
    { data: events },
    { data: groupSetRows },
  ] = await Promise.all([
    supabase.from('session_lesson_snapshots').select('lesson_snapshot').eq('session_id', id).single(),
    supabase.from('session_participants').select('*').eq('session_id', id).order('joined_at'),
    supabase.from('participant_responses').select('*').eq('session_id', id).order('submitted_at'),
    supabase.from('session_words').select('*').eq('session_id', id).order('created_at'),
    supabase.from('session_events').select('*').eq('session_id', id).order('created_at'),
    supabase
      .from('session_group_sets')
      .select('id, lesson_step_id, assignment_type, version_number, is_active, created_at, session_groups(id, label, position, session_group_members(participant_id, session_participants(display_name)))')
      .eq('session_id', id)
      .order('lesson_step_id')
      .order('version_number', { ascending: true }),
  ])

  const lessonData = (snapshot?.lesson_snapshot as any)?.lesson
  const steps = lessonData?.steps ?? []
  const stepById = Object.fromEntries(steps.map((s: any) => [s.id, s]))
  const participantById = Object.fromEntries((participants ?? []).map((p) => [p.id, p]))

  const completedCount = (participants ?? []).filter((p) => p.homework_completed_at).length

  // Group assignment versions, per lesson step, oldest -> newest
  const groupSetsByStep = new Map<string, any[]>()
  for (const gs of (groupSetRows ?? []) as any[]) {
    const list = groupSetsByStep.get(gs.lesson_step_id) ?? []
    list.push(gs)
    groupSetsByStep.set(gs.lesson_step_id, list)
  }

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/history"><ArrowLeft className="w-4 h-4" /></Link>
          </Button>
          <div>
            <h1 className="text-xl font-bold text-gray-900">{session.title ?? 'Сессия'}</h1>
            {session.completed_at && (
              <p className="text-sm text-gray-400">{formatDateTime(session.completed_at)}</p>
            )}
          </div>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/api/sessions/${id}/export`} target="_blank">
            <Download className="w-4 h-4" /> Экспорт CSV
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={<Users className="w-5 h-5 text-indigo-500" />} label="Участников" value={participants?.length ?? 0} />
        <StatCard icon={<CheckCircle className="w-5 h-5 text-green-500" />} label="Выполнили ДЗ" value={completedCount} />
        <StatCard icon={<MessageSquare className="w-5 h-5 text-violet-500" />} label="Ответов" value={responses?.length ?? 0} />
        <StatCard icon={<BookOpen className="w-5 h-5 text-amber-500" />} label="Слов" value={words?.length ?? 0} />
      </div>

      {/* Lesson snapshot info */}
      {lessonData && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Урок на момент сессии</CardTitle></CardHeader>
          <CardContent>
            <p className="font-medium text-gray-900">{lessonData.title}</p>
            {lessonData.description && <p className="text-sm text-gray-400 mt-1">{lessonData.description}</p>}
            <p className="text-xs text-gray-400 mt-2">{steps.length} блоков</p>
          </CardContent>
        </Card>
      )}

      {/* Participants */}
      {(participants?.length ?? 0) > 0 && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Участники</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {participants?.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-sm">
                  <span className="text-gray-800">{p.display_name}</span>
                  <div className="flex items-center gap-3 text-gray-400">
                    <span>Вошёл: {formatDateTime(p.joined_at)}</span>
                    {p.homework_completed_at && (
                      <Badge variant="success">ДЗ выполнено</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Responses */}
      {(responses?.length ?? 0) > 0 && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Ответы участников</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {responses?.map((r) => {
                const participant = participantById[r.participant_id]
                const step = stepById[r.lesson_step_id]
                return (
                  <div key={r.id} className="border rounded-lg p-3 text-sm">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-gray-900">{participant?.display_name ?? 'Участник'}</span>
                      {step && <Badge variant="secondary">{step.title || step.type}</Badge>}
                    </div>
                    <p className="text-gray-600 break-words">{formatResponse(r.response as any)}</p>
                    <p className="text-xs text-gray-400 mt-1">{formatDateTime(r.submitted_at)}</p>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Words */}
      {(words?.length ?? 0) > 0 && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Слова встречи</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {words?.map((w) => (
                <div key={w.id} className="flex gap-3 text-sm">
                  <span className="font-medium">{w.term}</span>
                  {w.translation && <span className="text-gray-400">— {w.translation}</span>}
                  {w.example && <span className="text-gray-300 italic">«{w.example}»</span>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pair/Group assignment history */}
      {groupSetsByStep.size > 0 && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">История распределений (пары/группы)</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            {Array.from(groupSetsByStep.entries()).map(([stepId, versions]) => {
              const step = stepById[stepId]
              const reshuffleCount = Math.max(0, versions.length - 1)
              return (
                <div key={stepId} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-gray-900 text-sm">{step?.title || 'Блок'}</p>
                    <Badge variant="secondary" className="text-xs">
                      {versions[0]?.assignment_type === 'pair_work' ? 'Pair Work' : 'Group Work'}
                    </Badge>
                    {reshuffleCount > 0 && (
                      <span className="text-xs text-gray-400">{reshuffleCount} переформирований</span>
                    )}
                  </div>
                  <div className="space-y-2 pl-1">
                    {versions.map((gs: any) => (
                      <div key={gs.id} className="border rounded-lg p-2.5">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-xs font-semibold text-gray-500">Версия {gs.version_number}</span>
                          {gs.is_active && <Badge variant="success" className="text-[10px]">Активна</Badge>}
                          <span className="text-xs text-gray-300">{formatDateTime(gs.created_at)}</span>
                        </div>
                        <div className="space-y-1.5">
                          {(gs.session_groups ?? [])
                            .sort((a: any, b: any) => a.position - b.position)
                            .map((g: any) => (
                              <div key={g.id} className="text-xs text-gray-600">
                                <span className="font-medium text-gray-700">{g.label}:</span>{' '}
                                {(g.session_group_members ?? [])
                                  .map((m: any) => m.session_participants?.display_name ?? '—')
                                  .join(', ')}
                              </div>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Event timeline */}
      {(events?.length ?? 0) > 0 && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Хронология событий</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {events?.map((e) => (
                <li key={e.id} className="flex items-start gap-3 text-sm">
                  <span className="text-gray-300 w-36 shrink-0 text-xs">{formatDateTime(e.created_at)}</span>
                  <span className="text-gray-600">{formatEventType(e.event_type)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-4 pb-3 flex items-center gap-3">
        {icon}
        <div>
          <p className="text-lg font-bold text-gray-900">{value}</p>
          <p className="text-xs text-gray-400">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function formatResponse(response: Record<string, unknown>): string {
  if (response.text) return response.text as string
  if (response.selected) return `Выбрано: ${response.selected}`
  if (response.completed) return 'Выполнено'
  return JSON.stringify(response)
}

function formatEventType(type: string): string {
  const map: Record<string, string> = {
    host_opened_lobby: 'Ведущий открыл лобби',
    host_started_live: 'Ведущий начал живую сессию',
    host_changed_step: 'Ведущий сменил блок',
    host_ended_live: 'Ведущий завершил живую сессию',
    host_added_word: 'Добавлено слово',
    participant_joined: 'Участник присоединился',
    participant_completed_homework: 'Участник выполнил домашнюю работу',
    session_completed: 'Сессия завершена',
    host_generated_pairs: 'Ведущий сформировал пары',
    host_reshuffled_pairs: 'Ведущий перемешал пары',
    host_generated_groups: 'Ведущий сформировал группы',
    host_reshuffled_groups: 'Ведущий перемешал группы',
  }
  return map[type] ?? type
}
