import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { History, Users, CheckCircle } from 'lucide-react'
import { formatDateTime } from '@/lib/utils'

export default async function HistoryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: sessions } = await supabase
    .from('sessions')
    .select('id, title, status, join_code, created_at, completed_at, started_at, lesson_id')
    .eq('host_id', user.id)
    .in('status', ['completed', 'cancelled'])
    .order('completed_at', { ascending: false })

  const sessionIds = sessions?.map((s) => s.id) ?? []

  const [{ data: participantData }, { data: lessons }] = await Promise.all([
    supabase.from('session_participants').select('session_id, homework_completed_at').in('session_id', sessionIds),
    supabase.from('lessons').select('id, title').in('id', sessions?.map((s) => s.lesson_id) ?? []),
  ])

  const lessonTitle = Object.fromEntries(lessons?.map((l) => [l.id, l.title]) ?? [])
  const countBySession = (participantData ?? []).reduce<Record<string, { total: number; completed: number }>>((acc, p) => {
    if (!acc[p.session_id]) acc[p.session_id] = { total: 0, completed: 0 }
    acc[p.session_id]!.total++
    if (p.homework_completed_at) acc[p.session_id]!.completed++
    return acc
  }, {})

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">История сессий</h1>
        <p className="text-gray-500 text-sm mt-1">{sessions?.length ?? 0} завершённых сессий</p>
      </div>

      {!sessions?.length ? (
        <div className="border rounded-xl p-10 text-center bg-white">
          <History className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">Нет завершённых сессий</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const counts = countBySession[s.id]
            return (
              <Card key={s.id} className="hover:shadow-md transition-shadow">
                <CardContent className="py-4 flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{s.title ?? lessonTitle[s.lesson_id] ?? 'Без названия'}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-gray-400">
                      <span className="font-mono">{s.join_code}</span>
                      {s.completed_at && <span>{formatDateTime(s.completed_at)}</span>}
                      {counts && (
                        <>
                          <span className="flex items-center gap-1">
                            <Users className="w-3 h-3" />{counts.total}
                          </span>
                          <span className="flex items-center gap-1 text-green-600">
                            <CheckCircle className="w-3 h-3" />{counts.completed} выполнили ДЗ
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/history/${s.id}`}>Подробнее</Link>
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
