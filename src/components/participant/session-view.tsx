'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useParticipantSession } from '@/hooks/use-participant-session'
import { useToast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useToast } from '@/components/ui/use-toast'
import {
  Wifi, WifiOff, RefreshCw, CheckCircle, BookOpen,
  Zap, LogOut, Loader2, Clock,
} from 'lucide-react'
import type { LessonStepSnapshotData } from '@/types'

export function ParticipantSessionView({ sessionId }: { sessionId: string }) {
  const router = useRouter()
  const { toast } = useToast()
  const { state, connectionStatus, error, refresh, submitResponse, completeHomework, leaveSession } = useParticipantSession(sessionId)

  async function handleLeave() {
    if (confirm('Выйти из сессии? Ваши ответы будут сохранены.')) {
      await leaveSession()
      router.push('/')
    }
  }

  if (error) {
    return (
      <ErrorScreen error={error} onRetry={refresh} onLeave={handleLeave} />
    )
  }

  if (!state) {
    return <LoadingScreen />
  }

  const { session, participant, snapshot, words } = state
  const steps = snapshot?.lesson?.steps ?? []
  const liveSteps = steps.filter((s) => s.phase === 'live').sort((a, b) => a.position - b.position)
  const prepareSteps = steps.filter((s) => s.phase === 'prepare').sort((a, b) => a.position - b.position)
  const homeworkSteps = steps.filter((s) => s.phase === 'homework').sort((a, b) => a.position - b.position)

  const currentStep = session.current_step_id
    ? liveSteps.find((s) => s.id === session.current_step_id) ?? null
    : null

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-bold text-indigo-600">RiseUp</span>
          {session.title && <span className="text-gray-400 text-sm hidden sm:inline">· {session.title}</span>}
        </div>
        <div className="flex items-center gap-3">
          <ConnectionBadge status={connectionStatus} />
          <Button variant="ghost" size="sm" onClick={handleLeave} className="text-gray-500">
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* Status banner */}
        <StatusBanner status={session.status} participantName={participant.display_name} />

        {/* === LOBBY === */}
        {session.status === 'lobby' && (
          <LobbyView
            prepareSteps={prepareSteps}
            participantName={participant.display_name}
            sessionCode={session.join_code}
            onSubmitResponse={submitResponse}
          />
        )}

        {/* === LIVE === */}
        {session.status === 'live' && (
          <LiveView
            currentStep={currentStep}
            liveSteps={liveSteps}
            onSubmitResponse={submitResponse}
          />
        )}

        {/* === HOMEWORK === */}
        {session.status === 'homework' && (
          <HomeworkView
            homeworkSteps={homeworkSteps}
            words={words}
            completed={!!participant.homework_completed_at}
            onSubmitResponse={submitResponse}
            onComplete={async () => {
              const ok = await completeHomework()
              if (ok) toast({ title: 'Домашняя работа выполнена!', variant: 'success' as any })
            }}
          />
        )}

        {/* === COMPLETED === */}
        {(session.status === 'completed' || session.status === 'cancelled') && (
          <CompletedView status={session.status} />
        )}
      </div>
    </div>
  )
}

function StatusBanner({ status, participantName }: { status: string; participantName: string }) {
  if (status === 'live') {
    return (
      <div className="gradient-live text-white rounded-xl p-4 flex items-center gap-3">
        <div className="w-3 h-3 rounded-full bg-white animate-pulse" />
        <div>
          <p className="font-bold text-lg">Сессия идёт сейчас</p>
          <p className="text-white/80 text-sm">Вы в эфире, {participantName}</p>
        </div>
      </div>
    )
  }
  if (status === 'homework') {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
        <p className="font-semibold text-amber-800">Живая встреча завершена</p>
        <p className="text-amber-700 text-sm">Теперь доступна домашняя работа</p>
      </div>
    )
  }
  if (status === 'lobby') {
    return (
      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex items-center gap-3">
        <div className="w-2.5 h-2.5 rounded-full bg-indigo-400" />
        <div>
          <p className="font-semibold text-indigo-800">Вы подключены к сессии</p>
          <p className="text-indigo-600 text-sm text-sm">Живая сессия ещё не началась</p>
        </div>
      </div>
    )
  }
  return null
}

function LobbyView({ prepareSteps, participantName, sessionCode, onSubmitResponse }: {
  prepareSteps: LessonStepSnapshotData[]
  participantName: string
  sessionCode: string
  onSubmitResponse: (stepId: string, response: Record<string, unknown>) => Promise<boolean>
}) {
  return (
    <div className="space-y-4">
      <div className="bg-white border rounded-xl p-5">
        <p className="text-sm text-gray-500">Привет, <strong>{participantName}</strong>!</p>
        <p className="text-sm text-gray-500 mt-1">
          Код сессии: <span className="font-mono font-bold tracking-widest">{sessionCode}</span>
        </p>
      </div>

      {prepareSteps.length > 0 && (
        <div>
          <h2 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-500" /> Подготовка
          </h2>
          <div className="space-y-3">
            {prepareSteps.map((step) => (
              <StepCard key={step.id} step={step} onSubmit={onSubmitResponse} />
            ))}
          </div>
        </div>
      )}

      <Card className="border-dashed">
        <CardContent className="py-6 text-center">
          <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-400 text-sm">Ожидаем начала живой сессии…</p>
        </CardContent>
      </Card>
    </div>
  )
}

function LiveView({ currentStep, liveSteps, onSubmitResponse }: {
  currentStep: LessonStepSnapshotData | null
  liveSteps: LessonStepSnapshotData[]
  onSubmitResponse: (stepId: string, response: Record<string, unknown>) => Promise<boolean>
}) {
  if (!currentStep && liveSteps.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Zap className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-400 text-sm">Ведущий скоро откроет первый блок</p>
        </CardContent>
      </Card>
    )
  }

  if (!currentStep) {
    return (
      <Card>
        <CardContent className="py-6 text-center text-gray-400 text-sm">
          Ожидание следующего блока от ведущего…
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <StepCard step={currentStep} onSubmit={onSubmitResponse} highlighted />
    </div>
  )
}

function HomeworkView({ homeworkSteps, words, completed, onSubmitResponse, onComplete }: {
  homeworkSteps: LessonStepSnapshotData[]
  words: any[]
  completed: boolean
  onSubmitResponse: (stepId: string, response: Record<string, unknown>) => Promise<boolean>
  onComplete: () => void
}) {
  if (completed) {
    return (
      <div className="text-center py-12">
        <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900">Домашняя работа выполнена!</h2>
        <p className="text-gray-500 text-sm mt-2">Отличная работа, до следующей встречи!</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {words.length > 0 && (
        <Card>
          <CardContent className="pt-5">
            <h3 className="font-semibold text-gray-800 mb-3">Слова из встречи</h3>
            <div className="space-y-2">
              {words.map((w) => (
                <div key={w.id} className="flex gap-3 text-sm">
                  <span className="font-medium text-gray-900">{w.term}</span>
                  {w.translation && <span className="text-gray-400">— {w.translation}</span>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {homeworkSteps.map((step) => (
        <StepCard key={step.id} step={step} onSubmit={onSubmitResponse} />
      ))}

      <Button size="lg" className="w-full" onClick={onComplete}>
        <CheckCircle className="w-4 h-4" />
        Выполнено
      </Button>
    </div>
  )
}

function StepCard({ step, onSubmit, highlighted = false }: {
  step: LessonStepSnapshotData
  onSubmit: (stepId: string, response: Record<string, unknown>) => Promise<boolean>
  highlighted?: boolean
}) {
  const [answer, setAnswer] = useState('')
  const [selectedOption, setSelectedOption] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const content = step.content as Record<string, unknown>

  async function handleSubmit() {
    setSaving(true)
    let response: Record<string, unknown> = {}

    if (step.type === 'poll') response = { selected: selectedOption }
    else if (['writing_task', 'question', 'reflection', 'discussion', 'sharing'].includes(step.type)) response = { text: answer }
    else response = { completed: true }

    const ok = await onSubmit(step.id, response)
    if (ok) {
      setSubmitted(true)
      toast({ title: 'Ответ сохранён' })
    } else {
      toast({ title: 'Ошибка', description: 'Не удалось сохранить ответ', variant: 'destructive' })
    }
    setSaving(false)
  }

  return (
    <Card className={highlighted ? 'border-indigo-300 shadow-md' : ''}>
      <CardContent className="pt-5 space-y-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="secondary" className="text-xs">{getTypeLabel(step.type)}</Badge>
            {highlighted && <Badge variant="default" className="text-xs">Текущий блок</Badge>}
          </div>
          <h3 className="font-semibold text-gray-900">{step.title}</h3>
          {step.instructions && <p className="text-sm text-gray-500 mt-1">{step.instructions}</p>}
        </div>

        {/* Content-type specific display */}
        {step.type === 'information' && content.body && (
          <p className="text-sm text-gray-700 leading-relaxed">{content.body as string}</p>
        )}

        {step.type === 'poll' && (content.options as string[])?.length > 0 && (
          <div className="space-y-2">
            {(content.options as string[]).map((opt) => (
              <button
                key={opt}
                onClick={() => !submitted && setSelectedOption(opt)}
                className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors ${
                  selectedOption === opt
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800 font-medium'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                } ${submitted ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {opt}
              </button>
            ))}
          </div>
        )}

        {['writing_task', 'question', 'reflection', 'discussion', 'sharing'].includes(step.type) && (
          <Textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Введите ваш ответ…"
            rows={4}
            disabled={submitted}
          />
        )}

        {['vocabulary', 'flashcards'].includes(step.type) && (content.words as any[])?.length > 0 && (
          <div className="space-y-2">
            {(content.words as any[]).map((w: any, i: number) => (
              <div key={i} className="flex gap-3 text-sm p-2 bg-gray-50 rounded-lg">
                <span className="font-medium">{w.term}</span>
                <span className="text-gray-400">—</span>
                <span className="text-gray-600">{w.translation}</span>
              </div>
            ))}
          </div>
        )}

        {submitted ? (
          <div className="flex items-center gap-2 text-green-600 text-sm font-medium">
            <CheckCircle className="w-4 h-4" />
            Ответ сохранён
          </div>
        ) : (
          step.type !== 'information' && (
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={saving || (step.type === 'poll' && !selectedOption)}
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-2" /> : null}
              Отправить
            </Button>
          )
        )}
      </CardContent>
    </Card>
  )
}

function CompletedView({ status }: { status: string }) {
  return (
    <div className="text-center py-16">
      <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
      <h2 className="text-xl font-bold text-gray-900">
        {status === 'cancelled' ? 'Сессия отменена' : 'Сессия завершена'}
      </h2>
      <p className="text-gray-500 text-sm mt-2">Спасибо за участие!</p>
    </div>
  )
}

function ConnectionBadge({ status }: { status: string }) {
  const map = {
    connected:    { label: 'Подключено',      color: 'text-green-600', icon: Wifi },
    connecting:   { label: 'Подключение…',    color: 'text-gray-400',  icon: Loader2 },
    reconnecting: { label: 'Переподключение…',color: 'text-amber-500', icon: RefreshCw },
    disconnected: { label: 'Нет соединения',  color: 'text-red-500',   icon: WifiOff },
  } as const
  const item = map[status as keyof typeof map] ?? map.disconnected
  const Icon = item.icon
  return (
    <span className={`flex items-center gap-1 text-xs ${item.color}`}>
      <Icon className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">{item.label}</span>
    </span>
  )
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mx-auto mb-3" />
        <p className="text-gray-500">Загрузка сессии…</p>
      </div>
    </div>
  )
}

function ErrorScreen({ error, onRetry, onLeave }: { error: string; onRetry: () => void; onLeave: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-sm w-full text-center">
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <div className="flex gap-3 justify-center">
          <Button onClick={onRetry}>Повторить</Button>
          <Button variant="outline" onClick={onLeave}>Выйти</Button>
        </div>
      </div>
    </div>
  )
}

function getTypeLabel(type: string) {
  const map: Record<string, string> = {
    information: 'Информация', vocabulary: 'Слова', question: 'Вопрос',
    poll: 'Опрос', discussion: 'Дискуссия', pair_task: 'Задание в парах',
    group_task: 'Групповое задание', sharing: 'Делимся', word_challenge: 'Вызов',
    reflection: 'Рефлексия', flashcards: 'Карточки', writing_task: 'Письмо',
    quiz: 'Квиз', feedback: 'Обратная связь', completion: 'Завершение',
  }
  return map[type] ?? type
}

