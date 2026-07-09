'use client'
import { useFormState, useFormStatus } from 'react-dom'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createLesson } from '@/app/actions/lessons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { useState } from 'react'

export default function NewLessonPage() {
  const [language, setLanguage] = useState('en')
  const [level, setLevel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true)
    setError(null)
    const fd = new FormData(e.currentTarget)
    fd.set('language', language)
    fd.set('level', level)
    const res = await createLesson(fd)
    if (res?.error) {
      setError(res.error)
      setPending(false)
    }
    // On success, createLesson redirects — no need to handle here
  }

  return (
    <div className="p-6 lg:p-8 max-w-xl mx-auto">
      <div className="mb-6">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link href="/lessons"><ArrowLeft className="w-4 h-4" /> Назад</Link>
        </Button>
        <h1 className="text-2xl font-bold text-gray-900">Новый урок</h1>
        <p className="text-gray-500 text-sm mt-1">
          Заполните основную информацию. Блоки можно добавить после создания.
        </p>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-5">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 bg-white border rounded-xl p-6">
        <div className="space-y-1.5">
          <Label htmlFor="title">Название урока *</Label>
          <Input
            id="title"
            name="title"
            placeholder="Например: Travel & Adventure — B1"
            required
            minLength={2}
            maxLength={120}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Описание (необязательно)</Label>
          <Textarea
            id="description"
            name="description"
            placeholder="О чём этот урок?"
            rows={3}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Язык</Label>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">Английский</SelectItem>
                <SelectItem value="ru">Русский</SelectItem>
                <SelectItem value="de">Немецкий</SelectItem>
                <SelectItem value="fr">Французский</SelectItem>
                <SelectItem value="es">Испанский</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Уровень</Label>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger>
                <SelectValue placeholder="Не указан" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="A1">A1</SelectItem>
                <SelectItem value="A2">A2</SelectItem>
                <SelectItem value="B1">B1</SelectItem>
                <SelectItem value="B2">B2</SelectItem>
                <SelectItem value="C1">C1</SelectItem>
                <SelectItem value="C2">C2</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={pending} className="flex-1">
            {pending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Создать урок
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link href="/lessons">Отмена</Link>
          </Button>
        </div>
      </form>
    </div>
  )
}
