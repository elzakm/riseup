import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Plus, BookOpen, Archive, MoreVertical } from 'lucide-react'
import { formatDateTime, lessonStatusLabel } from '@/lib/utils'
import { LessonActions } from '@/components/host/lesson-actions'

export default async function LessonsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: allLessons } = await supabase
    .from('lessons')
    .select('id, title, status, language, level, updated_at, created_at')
    .eq('owner_id', user.id)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })

  const active   = allLessons?.filter((l) => l.status !== 'archived') ?? []
  const archived = allLessons?.filter((l) => l.status === 'archived') ?? []

  // Get step counts separately
  const { data: stepCounts } = await supabase
    .from('lesson_steps')
    .select('lesson_id')
    .in('lesson_id', allLessons?.map((l) => l.id) ?? [])
    .is('deleted_at', null)

  const countByLesson = (stepCounts ?? []).reduce<Record<string, number>>((acc, s) => {
    acc[s.lesson_id] = (acc[s.lesson_id] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Уроки</h1>
          <p className="text-gray-500 text-sm mt-1">{active.length} активных уроков</p>
        </div>
        <Button asChild>
          <Link href="/lessons/new">
            <Plus className="w-4 h-4" />
            Создать урок
          </Link>
        </Button>
      </div>

      {/* Active lessons */}
      {active.length === 0 ? (
        <div className="border rounded-xl p-12 text-center bg-white">
          <BookOpen className="w-12 h-12 text-gray-200 mx-auto mb-4" />
          <h3 className="font-medium text-gray-600 mb-2">Уроков пока нет</h3>
          <p className="text-sm text-gray-400 mb-6">Создайте первый урок, чтобы начать</p>
          <Button asChild><Link href="/lessons/new">Создать урок</Link></Button>
        </div>
      ) : (
        <div className="space-y-3">
          {active.map((lesson) => (
            <Card key={lesson.id} className="hover:shadow-md transition-shadow">
              <CardContent className="py-4 flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <Link href={`/lessons/${lesson.id}`} className="font-medium text-gray-900 hover:text-indigo-600 truncate block">
                    {lesson.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-gray-400">
                    <span>{countByLesson[lesson.id] ?? 0} блоков</span>
                    <span>·</span>
                    <span>Изменён {formatDateTime(lesson.updated_at)}</span>
                    <span>·</span>
                    <StatusBadge status={lesson.status} />
                  </div>
                </div>
                <LessonActions lessonId={lesson.id} status={lesson.status} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Archived */}
      {archived.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Archive className="w-5 h-5 text-gray-400" />
            <h2 className="font-semibold text-gray-700">Архив ({archived.length})</h2>
          </div>
          <div className="space-y-3">
            {archived.map((lesson) => (
              <Card key={lesson.id} className="opacity-60 hover:opacity-100 transition-opacity">
                <CardContent className="py-4 flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <Link href={`/lessons/${lesson.id}`} className="font-medium text-gray-700 hover:text-indigo-600 truncate block">
                      {lesson.title}
                    </Link>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                      <span>{countByLesson[lesson.id] ?? 0} блоков</span>
                      <StatusBadge status={lesson.status} />
                    </div>
                  </div>
                  <LessonActions lessonId={lesson.id} status={lesson.status} />
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const variant = status === 'published' ? 'success' : status === 'archived' ? 'secondary' : 'outline'
  return <Badge variant={variant as any}>{lessonStatusLabel(status)}</Badge>
}
