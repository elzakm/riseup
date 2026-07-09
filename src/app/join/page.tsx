'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function JoinIndexPage() {
  const router = useRouter()
  const [code, setCode] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (code.trim().length >= 4) {
      router.push(`/join/${code.trim().toUpperCase()}`)
    }
  }

  return (
    <div className="min-h-screen gradient-hero flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-8">
        <Button variant="ghost" size="sm" className="mb-4 -ml-2" asChild>
          <Link href="/"><ArrowLeft className="w-4 h-4" /> На главную</Link>
        </Button>

        <h1 className="text-xl font-bold text-gray-900 mb-1">Введите код сессии</h1>
        <p className="text-sm text-gray-500 mb-6">Получите код у вашего ведущего</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="code">Код сессии</Label>
            <Input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABCD12"
              maxLength={10}
              className="font-mono text-lg tracking-widest text-center"
              autoFocus
            />
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={code.trim().length < 4}>
            Продолжить
          </Button>
        </form>
      </div>
    </div>
  )
}
