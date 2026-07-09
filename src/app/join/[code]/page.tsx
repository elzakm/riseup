'use client'
import { useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, Users } from 'lucide-react'

interface Props {
  params: Promise<{ code: string }>
}

export default function JoinPage({ params }: Props) {
  const { code } = use(params)
  const router = useRouter()
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault()
    if (!displayName.trim()) return
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/sessions/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ join_code: code, display_name: displayName.trim() }),
      })
      const data = await res.json()

      if (!res.ok || data.error) {
        setError(data.error ?? 'Ошибка при подключении')
        setLoading(false)
        return
      }

      router.push(`/session/${data.sessionId}`)
    } catch {
      setError('Ошибка сети. Проверьте подключение.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen gradient-hero flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-8">
        {/* Logo */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6 text-indigo-600" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">Присоединиться к сессии</h1>
          <p className="text-gray-500 text-sm mt-1">
            Код: <span className="font-mono font-bold tracking-widest text-gray-700">{code.toUpperCase()}</span>
          </p>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleJoin} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Ваше имя</Label>
            <Input
              id="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Как вас зовут?"
              maxLength={50}
              required
              autoFocus
            />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={loading || !displayName.trim()}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Войти в сессию
          </Button>
        </form>

        <p className="text-center text-xs text-gray-400 mt-5">
          Регистрация не нужна — только ваше имя
        </p>
      </div>
    </div>
  )
}
