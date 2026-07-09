import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { BookOpen, PlayCircle, Users, Clock, Plus, ArrowRight } from 'lucide-react'
import { formatDateTime, sessionStatusLabel } from '@/lib/utils'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { count: lessonCount },
    { data: activeSessions },
    { data: recentLessons },
  ] = await Promise.all([
    supabase.from('lessons').select('*', { count: 'exact', head: true })
      .eq('owner_id', user.id).is('deleted_at', null).neq('status', 'archived'),
    supabase.from('sessions').select('id, title, status, join_code, created_at')
      .eq('host_id', user.id).in('status', ['lobby', 'live', 'homework', 'scheduled'])
      .order('created_at', { ascending: false }).limit(5),
    supabase.from('lessons').select('id, title, status, updated_at')
      .eq('owner_id', user.id).is('deleted_at', null).neq('status', 'archived')
      .order('updated_at', { ascending: false }).limit(5),
  ])

  const stats = [
    { label: 'Уроков', value: lessonCount ?? 0, icon: BookOpen, color: 'text-indigo-600' },
    { label: 'Активных сессий', value: activeSessions?.length ?? 0, icon: PlayCircle, color: 'text-violet-600' },
  ]

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Главная</h1>
          <p className="text-gray-500 text-sm mt-1">Обзор вашей работы</p>
        </div>
        <Button asChild>
          <Link href="/lessons/new">
            <Plus className="w-4 h-4" />
            Создать урок
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className={`${s.color} p-2 rounded-lg bg-gray-50`}>
                  <s.icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                  <p className="text-sm text-gray-500">{s.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Active sessions */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">Активные и запланированные сессии</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/sessions">Все сессии <ArrowRight className="w-4 h-4 ml-1" /></Link>
          </Button>
        </div>
        {activeSessions?.length ? (
          <div className="space-y-3">
            {activeSessions.map((s) => (
              <Card key={s.id} className="hover:shadow-md transition-shadow">
                <CardContent className="py-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{s.title ?? 'Без названия'}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-gray-400">Код: <span className="font-mono font-bold">{s.join_code}</span></span>
                      <StatusBadge status={s.status} />
                    </div>
                  </div>
                  <Button size="sm" asChild>
                    <Link href={`/sessions/${s.id}`}>Управлять</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<PlayCircle className="w-8 h-8 text-gray-300" />}
            text="Нет активных сессий"
            action={<Button variant="outline" size="sm" asChild><Link href="/sessions">Создать сессию</Link></Button>}
          />
        )}
      </section>

      {/* Recent lessons */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">Недавние уроки</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/lessons">Все уроки <ArrowRight className="w-4 h-4 ml-1" /></Link>
          </Button>
        </div>
        {recentLessons?.length ? (
          <div className="space-y-3">
            {recentLessons.map((l) => (
              <Card key={l.id} className="hover:shadow-md transition-shadow">
                <CardContent className="py-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{l.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Clock className="w-3 h-3 text-gray-400" />
                      <span className="text-xs text-gray-400">{formatDateTime(l.updated_at)}</span>
                      <StatusBadge status={l.status} />
                    </div>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/lessons/${l.id}`}>Открыть</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<BookOpen className="w-8 h-8 text-gray-300" />}
            text="Нет уроков"
            action={<Button size="sm" asChild><Link href="/lessons/new">Создать первый урок</Link></Button>}
          />
        )}
      </section>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const variant =
    status === 'live'      ? 'default' :
    status === 'published' ? 'success' :
    status === 'archived'  ? 'secondary' :
    status === 'lobby'     ? 'info' :
    status === 'homework'  ? 'warning' :
    'outline'
  return <Badge variant={variant as any}>{sessionStatusLabel(status)}</Badge>
}

function EmptyState({ icon, text, action }: { icon: React.ReactNode; text: string; action?: React.ReactNode }) {
  return (
    <div className="border rounded-xl p-8 text-center bg-white">
      <div className="flex justify-center mb-3">{icon}</div>
      <p className="text-gray-400 text-sm mb-4">{text}</p>
      {action}
    </div>
  )
}
