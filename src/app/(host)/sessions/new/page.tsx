import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { createSession } from '@/app/actions/sessions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft } from 'lucide-react'

interface Props {
  searchParams: Promise<{ lesson?: string }>
}

export default async function NewSessionPage({ searchParams }: Props) {
  const { lesson: lessonId } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: lessons } = await supabase
    .from('lessons')
    .select('id, title, status')
    .eq('owner_id', user.id)
    .is('deleted_at', null)
    .neq('status', 'archived')
    .order('updated_at', { ascending: false })

  async function handleCreate(formData: FormData) {
    'use server'
    const result = await createSession(formData)
    if (result.success && result.sessionId) {
      redirect(`/sessions/${result.sessionId}`)
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-xl mx-auto">
      <Button variant="ghost" size="sm" asChild className="mb-6">
        <Link href="/sessions"><ArrowLeft className="w-4 h-4" /> Назад</Link>
      </Button>

      <h1 className="text-2xl font-bold text-gray-900 mb-1">Новая сессия</h1>
      <p className="text-gray-500 text-sm mb-6">Выберите урок и введите название</p>

      <form action={handleCreate} className="bg-white border rounded-xl p-6 space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="lesson_id">Урок *</Label>
          <select
            id="lesson_id"
            name="lesson_id"
            required
            defaultValue={lessonId ?? ''}
            className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="" disabled>Выберите урок</option>
            {lessons?.map((l) => (
              <option key={l.id} value={l.id}>{l.title}</option>
            ))}
          </select>
          {!lessons?.length && (
            <p className="text-xs text-amber-600">Нет уроков. <Link href="/lessons/new" className="underline">Создайте урок</Link> сначала.</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="title">Название сессии (необязательно)</Label>
          <Input id="title" name="title" placeholder="Название встречи или оставьте пустым" />
          <p className="text-xs text-gray-400">Если не указано, будет использовано название урока</p>
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" className="flex-1" disabled={!lessons?.length}>
            Создать сессию
          </Button>
          <Button variant="outline" asChild>
            <Link href="/sessions">Отмена</Link>
          </Button>
        </div>
      </form>
    </div>
  )
}
