import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Plus, PlayCircle, Users, Clock } from 'lucide-react'
import { formatDateTime, sessionStatusLabel } from '@/lib/utils'

const STATUS_ORDER = ['live', 'lobby', 'homework', 'scheduled', 'completed', 'cancelled']

export default async function SessionsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: sessions } = await supabase
    .from('sessions')
    .select('id, title, status, join_code, created_at, lesson_id, started_at, completed_at')
    .eq('host_id', user.id)
    .order('created_at', { ascending: false })

  // Get participant counts
  const sessionIds = sessions?.map((s) => s.id) ?? []
  const { data: participantCounts } = await supabase
    .from('session_participants')
    .select('session_id')
    .in('session_id', sessionIds)

  const countBySession = (participantCounts ?? []).reduce<Record<string, number>>((acc, p) => {
    acc[p.session_id] = (acc[p.session_id] ?? 0) + 1
    return acc
  }, {})

  // Get lesson titles
  const lessonIds = [...new Set(sessions?.map((s) => s.lesson_id) ?? [])]
  const { data: lessons } = await supabase
    .from('lessons')
    .select('id, title')
    .in('id', lessonIds)
  const lessonTitle = Object.fromEntries(lessons?.map((l) => [l.id, l.title]) ?? [])

  const sorted = [...(sessions ?? [])].sort(
    (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status),
  )

  const active    = sorted.filter((s) => ['live', 'lobby', 'homework', 'scheduled'].includes(s.status))
  const completed = sorted.filter((s) => ['completed', 'cancelled'].includes(s.status))

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Сессии</h1>
          <p className="text-gray-500 text-sm mt-1">{active.length} активных</p>
        </div>
        <Button asChild>
          <Link href="/sessions/new">
            <Plus className="w-4 h-4" />
            Новая сессия
          </Link>
        </Button>
      </div>

      {/* Active */}
      <section>
        <h2 className="font-semibold text-gray-700 mb-3">Активные и запланированные</h2>
        {active.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-3">
            {active.map((s) => (
              <SessionCard key={s.id} session={s} lessonTitle={lessonTitle[s.lesson_id] ?? ''} participantCount={countBySession[s.id] ?? 0} />
            ))}
          </div>
        )}
      </section>

      {/* Completed */}
      {completed.length > 0 && (
        <section>
          <h2 className="font-semibold text-gray-700 mb-3">Завершённые</h2>
          <div className="space-y-3">
            {completed.map((s) => (
              <SessionCard key={s.id} session={s} lessonTitle={lessonTitle[s.lesson_id] ?? ''} participantCount={countBySession[s.id] ?? 0} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function SessionCard({ session, lessonTitle, participantCount }: {
  session: any
  lessonTitle: string
  participantCount: number
}) {
  const statusColor = {
    live: 'default', lobby: 'info', homework: 'warning',
    scheduled: 'outline', completed: 'success', cancelled: 'secondary',
  } as const
  const variant = statusColor[session.status as keyof typeof statusColor] ?? 'outline'

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="py-4 flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-gray-900 truncate">{session.title ?? lessonTitle ?? 'Без названия'}</p>
          <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-gray-400">
            <span className="font-mono font-bold tracking-wider text-gray-500">{session.join_code}</span>
            <span>·</span>
            <span className="flex items-center gap-1"><Users className="w-3 h-3" />{participantCount}</span>
            <span>·</span>
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{formatDateTime(session.created_at)}</span>
            <Badge variant={variant as any}>{sessionStatusLabel(session.status)}</Badge>
          </div>
        </div>
        <Button size="sm" variant={session.status === 'live' ? 'default' : 'outline'} asChild>
          <Link href={`/sessions/${session.id}`}>
            {session.status === 'live' ? 'Управлять' : 'Открыть'}
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

function EmptyState() {
  return (
    <div className="border rounded-xl p-10 text-center bg-white">
      <PlayCircle className="w-10 h-10 text-gray-200 mx-auto mb-3" />
      <p className="text-gray-400 text-sm">Нет активных сессий</p>
      <Button className="mt-4" asChild><Link href="/sessions/new">Создать сессию</Link></Button>
    </div>
  )
}
