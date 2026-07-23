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
import {
  Wifi, WifiOff, RefreshCw, CheckCircle, BookOpen,
  Zap, LogOut, Loader2, Clock, Users,
} from 'lucide-react'
import type { LessonStepSnapshotData, ParticipantGroupAssignment } from '@/types'
import { BLOCK_TYPE_LABELS, normalizeBlockType } from '@/types'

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

  const { session, participant, snapshot, words, groupAssignment, responses } = state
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
            responses={responses}
          />
        )}

        {/* === LIVE === */}
        {session.status === 'live' && (
          <LiveView
            currentStep={currentStep}
            liveSteps={liveSteps}
            groupAssignment={groupAssignment}
            onSubmitResponse={submitResponse}
            responses={responses}
          />
        )}

        {/* === HOMEWORK === */}
        {session.status === 'homework' && (
          <HomeworkView
            homeworkSteps={homeworkSteps}
            words={words}
            completed={!!participant.homework_completed_at}
            onSubmitResponse={submitResponse}
            responses={responses}
            onComplete={async () => {
              const ok = await completeHomework()
              if (ok) toast({ title: 'Домашняя работа выполнена!' })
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
        <p className="text-amber-700 text-sm">Домашнее задание открыто</p>
      </div>
    )
  }
  if (status === 'lobby') {
    return (
      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex items-center gap-3">
        <div className="w-2.5 h-2.5 rounded-full bg-indigo-400" />
        <div>
          <p className="font-semibold text-indigo-800">Вы подключены</p>
          <p className="text-indigo-600 text-sm">Сессия ещё не началась</p>
        </div>
      </div>
    )
  }
  return null
}

function LobbyView({ prepareSteps, participantName, sessionCode, onSubmitResponse, responses }: {
  prepareSteps: LessonStepSnapshotData[]
  participantName: string
  sessionCode: string
  onSubmitResponse: (stepId: string, response: Record<string, unknown>) => Promise<boolean>
  responses: Record<string, Record<string, unknown>>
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
              <StepCard key={step.id} step={step} onSubmit={onSubmitResponse} existingResponse={responses[step.id] ?? null} />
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

function LiveView({ currentStep, liveSteps, groupAssignment, onSubmitResponse, responses }: {
  currentStep: LessonStepSnapshotData | null
  liveSteps: LessonStepSnapshotData[]
  groupAssignment: ParticipantGroupAssignment | null
  onSubmitResponse: (stepId: string, response: Record<string, unknown>) => Promise<boolean>
  responses: Record<string, Record<string, unknown>>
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
          Ведущий переключает задание…
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <StepCard step={currentStep} onSubmit={onSubmitResponse} groupAssignment={groupAssignment} existingResponse={responses[currentStep.id] ?? null} highlighted />
    </div>
  )
}

function HomeworkView({ homeworkSteps, words, completed, onSubmitResponse, onComplete, responses }: {
  homeworkSteps: LessonStepSnapshotData[]
  words: any[]
  completed: boolean
  onSubmitResponse: (stepId: string, response: Record<string, unknown>) => Promise<boolean>
  onComplete: () => void
  responses: Record<string, Record<string, unknown>>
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
        <StepCard key={step.id} step={step} onSubmit={onSubmitResponse} existingResponse={responses[step.id] ?? null} />
      ))}

      <Button size="lg" className="w-full" onClick={onComplete}>
        <CheckCircle className="w-4 h-4" />
        Выполнено
      </Button>
    </div>
  )
}

// ── Shared small display helpers ────────────────────────────────
function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}
function asNumber(v: unknown): number {
  return typeof v === 'number' && !Number.isNaN(v) ? v : 0
}
function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

function SentenceStarters({ items }: { items: string[] }) {
  const visible = items.filter(Boolean)
  if (visible.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {visible.map((s, i) => (
        <span key={i} className="text-xs bg-gray-100 text-gray-600 rounded-full px-2.5 py-1">{s}</span>
      ))}
    </div>
  )
}

function TimerBadge({ minutes }: { minutes: number }) {
  if (!minutes) return null
  return (
    <span className="inline-flex items-center gap-1 text-xs text-amber-600 bg-amber-50 rounded-full px-2.5 py-1">
      <Clock className="w-3 h-3" /> {minutes} мин.
    </span>
  )
}

// Pair/Group Work: this replaces the normal text/poll interaction entirely —
// the actual "activity" happens live between participants, not as a
// written submission.
function GroupAssignmentCard({ type, content, assignment }: {
  type: 'pair_work' | 'group_work'
  content: Record<string, unknown>
  assignment: ParticipantGroupAssignment | null
}) {
  const isPair = type === 'pair_work'
  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-700">{asString(content.task) || '—'}</p>
      <SentenceStarters items={asStringArray(content.sentenceStarters)} />
      <TimerBadge minutes={asNumber(content.timerMinutes)} />

      {!assignment ? (
        <div className="border border-dashed rounded-lg p-4 text-center text-gray-400 flex flex-col items-center gap-1.5">
          <Users className="w-5 h-5" />
          <p className="text-sm">Ведущий сейчас формирует {isPair ? 'пары' : 'группы'}…</p>
        </div>
      ) : (
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 space-y-2">
          <p className="font-semibold text-indigo-800 text-sm">
            {isPair ? 'Вы работаете в паре' : 'Ваша группа'}
          </p>
          <ul className="space-y-1">
            {assignment.members.map((m) => (
              <li key={m.participantId} className="text-sm text-indigo-900">{m.displayName}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function StepCard({ step, onSubmit, highlighted = false, groupAssignment = null, existingResponse = null }: {
  step: LessonStepSnapshotData
  onSubmit: (stepId: string, response: Record<string, unknown>) => Promise<boolean>
  highlighted?: boolean
  groupAssignment?: ParticipantGroupAssignment | null
  existingResponse?: Record<string, unknown> | null
}) {
  const content = (step.content ?? {}) as Record<string, unknown>
  const type = normalizeBlockType(step.type)

  // Restores what was already answered, so a reload doesn't show a blank form
  // for a response that's already saved server-side.
  const [answer, setAnswer] = useState(() => typeof existingResponse?.text === 'string' ? existingResponse.text : '')
  const [selectedOptions, setSelectedOptions] = useState<string[]>(() => {
    if (!existingResponse) return []
    if (type === 'poll') {
      const sel = existingResponse.selected
      if (Array.isArray(sel)) return sel as string[]
      return typeof sel === 'string' ? [sel] : []
    }
    if (type === 'feedback' && typeof existingResponse.rating === 'string') return [existingResponse.rating]
    return []
  })
  const [quizAnswers, setQuizAnswers] = useState<number[]>(() =>
    Array.isArray(existingResponse?.answers) ? existingResponse.answers as number[] : [])
  const [submitted, setSubmitted] = useState(!!existingResponse)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  function toggleOption(opt: string) {
    if (submitted) return
    const allowMultiple = type === 'poll' && content.allowMultiple === true
    setSelectedOptions((prev) => {
      if (!allowMultiple) return [opt]
      return prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt]
    })
  }

  async function handleSubmit() {
    setSaving(true)
    let response: Record<string, unknown> = {}

    if (type === 'poll') {
      const allowMultiple = content.allowMultiple === true
      response = { selected: allowMultiple ? selectedOptions : selectedOptions[0] ?? null }
    } else if (type === 'quiz') {
      response = { answers: quizAnswers }
    } else if (type === 'feedback') {
      response = { rating: selectedOptions[0] ?? null, text: answer }
    } else if (type === 'completion') {
      response = { completed: true }
    } else {
      response = { text: answer }
    }

    const ok = await onSubmit(step.id, response)
    if (ok) {
      setSubmitted(true)
      toast({ title: 'Ответ сохранён' })
    } else {
      toast({ title: 'Ошибка', description: 'Не удалось сохранить ответ', variant: 'destructive' })
    }
    setSaving(false)
  }

  // Pair/Group Work has no written response — render its own dedicated view.
  if (type === 'pair_work' || type === 'group_work') {
    return (
      <Card className={highlighted ? 'border-indigo-300 shadow-md' : ''}>
        <CardContent className="pt-5 space-y-4">
          <StepHeader type={type} title={step.title} instructions={step.instructions} highlighted={highlighted} />
          <GroupAssignmentCard type={type} content={content} assignment={groupAssignment ?? null} />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={highlighted ? 'border-indigo-300 shadow-md' : ''}>
      <CardContent className="pt-5 space-y-4">
        <StepHeader type={type} title={step.title} instructions={step.instructions} highlighted={highlighted} />

        {type === 'information' && (
          <p className="text-sm text-gray-700 leading-relaxed">{asString(content.text ?? content.body)}</p>
        )}

        {(type === 'vocabulary' || type === 'flashcards') && (
          <div className="space-y-2">
            {(Array.isArray(content.words) ? content.words : Array.isArray(content.cards) ? content.cards : [])
              .map((w: any, i: number) => (
                <div key={i} className="flex gap-3 text-sm p-2 bg-gray-50 rounded-lg">
                  <span className="font-medium">{w.term ?? w.front}</span>
                  <span className="text-gray-400">—</span>
                  <span className="text-gray-600">{w.translation ?? w.back}</span>
                </div>
              ))}
          </div>
        )}

        {type === 'question' && (
          <SentenceStarters items={asStringArray(content.sentenceStarters)} />
        )}

        {['discussion', 'sharing', 'icebreaker', 'word_challenge', 'writing_task'].includes(type) && (
          <>
            {type === 'word_challenge' && asStringArray(content.targetWords).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {asStringArray(content.targetWords).map((w, i) => (
                  <span key={i} className="text-xs font-medium bg-indigo-50 text-indigo-700 rounded-full px-2.5 py-1">{w}</span>
                ))}
              </div>
            )}
            <SentenceStarters items={asStringArray(content.sentenceStarters)} />
            <TimerBadge minutes={asNumber(content.timerMinutes)} />
          </>
        )}

        {type === 'reflection' && asStringArray(content.prompts).filter(Boolean).length > 0 && (
          <ul className="list-disc list-inside space-y-1 text-sm text-gray-700">
            {asStringArray(content.prompts).filter(Boolean).map((p, i) => <li key={i}>{p}</li>)}
          </ul>
        )}

        {type === 'poll' && (Array.isArray(content.options) ? content.options : []).length > 0 && (
          <div className="space-y-2">
            {(content.options as string[]).map((opt) => (
              <button
                key={opt}
                onClick={() => toggleOption(opt)}
                className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors ${
                  selectedOptions.includes(opt)
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800 font-medium'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                } ${submitted ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {opt}
              </button>
            ))}
          </div>
        )}

        {type === 'quiz' && Array.isArray(content.questions) && (
          <div className="space-y-4">
            {(content.questions as any[]).map((q, qi) => (
              <div key={qi} className="space-y-1.5">
                <p className="text-sm font-medium text-gray-800">{qi + 1}. {q.question}</p>
                <div className="space-y-1.5">
                  {asStringArray(q.options).map((opt, oi) => (
                    <button
                      key={oi}
                      disabled={submitted}
                      onClick={() => setQuizAnswers((prev) => {
                        const next = [...prev]
                        next[qi] = oi
                        return next
                      })}
                      className={`w-full text-left px-3 py-2 rounded-lg border text-sm ${
                        quizAnswers[qi] === oi ? 'border-indigo-500 bg-indigo-50 text-indigo-800 font-medium' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {type === 'feedback' && (
          <div className="space-y-3">
            <p className="text-sm text-gray-700">{asString(content.ratingQuestion)}</p>
            <div className="flex gap-2">
              {asStringArray(content.options).map((opt) => (
                <button
                  key={opt}
                  disabled={submitted}
                  onClick={() => toggleOption(opt)}
                  className={`text-2xl px-2 py-1 rounded-lg border ${
                    selectedOptions.includes(opt) ? 'border-indigo-500 bg-indigo-50' : 'border-transparent'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {['writing_task', 'question', 'reflection', 'discussion', 'sharing', 'icebreaker', 'word_challenge', 'feedback'].includes(type) && (
          <Textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder={type === 'feedback' ? 'Что можно улучшить? (необязательно)' : 'Введите ваш ответ…'}
            rows={4}
            disabled={submitted}
          />
        )}

        {type === 'completion' && submitted && (
          <p className="text-sm text-gray-600">{asString(content.completionMessage)}</p>
        )}

        {submitted ? (
          <div className="flex items-center gap-2 text-green-600 text-sm font-medium">
            <CheckCircle className="w-4 h-4" />
            Ответ сохранён
          </div>
        ) : (
          type !== 'information' && (
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={saving || (type === 'poll' && selectedOptions.length === 0)}
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-2" /> : null}
              {type === 'completion' ? asString(content.buttonText, 'Выполнено') : 'Отправить'}
            </Button>
          )
        )}
      </CardContent>
    </Card>
  )
}

function StepHeader({ type, title, instructions, highlighted }: {
  type: string; title: string; instructions: string; highlighted: boolean
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Badge variant="secondary" className="text-xs">{BLOCK_TYPE_LABELS[normalizeBlockType(type)]}</Badge>
        {highlighted && <Badge variant="default" className="text-xs">Текущий блок</Badge>}
      </div>
      <h3 className="font-semibold text-gray-900">{title}</h3>
      {instructions && <p className="text-sm text-gray-500 mt-1">{instructions}</p>}
    </div>
  )
}

function CompletedView({ status }: { status: string }) {
  return (
    <div className="text-center py-16">
      <CheckCircle className="w-14 h-14 text-green-500 mx-auto mb-4" />
      <h2 className="text-xl font-bold text-gray-900">
        {status === 'cancelled' ? 'Сессия отменена' : 'Живая сессия завершена'}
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
