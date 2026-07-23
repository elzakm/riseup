'use client'
import { Badge } from '@/components/ui/badge'
import { BLOCK_TYPE_LABELS, type BlockType } from '@/types'
import { asString, asNumber, asStringArray } from '@/components/host/block-editors'
import { Clock, Users, CheckCircle2 } from 'lucide-react'

type Content = Record<string, unknown>

interface VocabWordLike { term?: string; translation?: string; example?: string }
interface FlashCardLike { front?: string; back?: string; example?: string }
interface QuizQuestionLike { question?: string; options?: unknown; correctAnswer?: number; explanation?: string }

function SentenceStarters({ items }: { items: string[] }) {
  if (items.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.filter(Boolean).map((s, i) => (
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

// Approximates what a participant will actually see (mobile-first).
// This intentionally mirrors the field names/shapes used in
// src/components/participant/session-view.tsx StepCard.
export function BlockPreview({ type, title, instructions, content }: {
  type: BlockType
  title: string
  instructions: string
  content: Content
}) {
  return (
    <div className="mx-auto max-w-[380px] border rounded-[1.75rem] shadow-sm bg-gray-50 p-3">
      <div className="bg-white rounded-2xl p-4 space-y-3">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Badge variant="secondary" className="text-xs">{BLOCK_TYPE_LABELS[type]}</Badge>
          </div>
          <h3 className="font-semibold text-gray-900">{title || '(без названия)'}</h3>
          {instructions && <p className="text-sm text-gray-500 mt-1">{instructions}</p>}
        </div>

        <PreviewBody type={type} content={content} />
      </div>
    </div>
  )
}

function PreviewBody({ type, content }: { type: BlockType; content: Content }) {
  switch (type) {
    case 'information':
      return <p className="text-sm text-gray-700 leading-relaxed">{asString(content.text ?? content.body) || '—'}</p>

    case 'vocabulary':
    case 'flashcards': {
      const key = type === 'vocabulary' ? 'words' : 'cards'
      const rows = Array.isArray(content[key]) ? (content[key] as (VocabWordLike & FlashCardLike)[]) : []
      return (
        <div className="space-y-2">
          {rows.length === 0 && <p className="text-sm text-gray-300">Нет слов</p>}
          {rows.map((w, i) => (
            <div key={i} className="flex gap-3 text-sm p-2 bg-gray-50 rounded-lg">
              <span className="font-medium">{w.term ?? w.front}</span>
              <span className="text-gray-300">—</span>
              <span className="text-gray-600">{w.translation ?? w.back}</span>
            </div>
          ))}
        </div>
      )
    }

    case 'question':
      return (
        <div className="space-y-2">
          <p className="text-sm text-gray-700">{asString(content.question) || '—'}</p>
          <SentenceStarters items={asStringArray(content.sentenceStarters)} />
        </div>
      )

    case 'poll': {
      const options = asStringArray(content.options)
      return (
        <div className="space-y-2">
          <p className="text-sm text-gray-700 font-medium">{asString(content.question) || '—'}</p>
          {options.map((opt, i) => (
            <div key={i} className="w-full text-left px-4 py-2.5 rounded-lg border text-sm border-gray-200 text-gray-600">
              {opt}
            </div>
          ))}
        </div>
      )
    }

    case 'discussion':
    case 'sharing':
      return (
        <div className="space-y-2">
          <p className="text-sm text-gray-700">{asString(content.prompt ?? content.topic) || '—'}</p>
          <SentenceStarters items={asStringArray(content.sentenceStarters)} />
          {type === 'discussion' && <TimerBadge minutes={asNumber(content.timerMinutes)} />}
        </div>
      )

    case 'icebreaker':
      return (
        <div className="space-y-2">
          <p className="text-sm text-gray-700">{asString(content.task) || '—'}</p>
          <SentenceStarters items={asStringArray(content.sentenceStarters)} />
          <TimerBadge minutes={asNumber(content.timerMinutes)} />
        </div>
      )

    case 'pair_work':
    case 'group_work':
      return (
        <div className="space-y-2.5">
          <p className="text-sm text-gray-700">{asString(content.task) || '—'}</p>
          <SentenceStarters items={asStringArray(content.sentenceStarters)} />
          <div className="flex items-center gap-2">
            <TimerBadge minutes={asNumber(content.timerMinutes)} />
          </div>
          <div className="border border-dashed rounded-lg p-3 text-center text-xs text-gray-400 flex items-center justify-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Ведущий сейчас формирует {type === 'pair_work' ? 'пары' : 'группы'}…
          </div>
        </div>
      )

    case 'word_challenge': {
      const words = asStringArray(content.targetWords)
      return (
        <div className="space-y-2">
          {words.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {words.map((w, i) => (
                <span key={i} className="text-xs font-medium bg-indigo-50 text-indigo-700 rounded-full px-2.5 py-1">{w}</span>
              ))}
            </div>
          )}
          <p className="text-sm text-gray-700">{asString(content.task) || '—'}</p>
          <SentenceStarters items={asStringArray(content.sentenceStarters)} />
        </div>
      )
    }

    case 'reflection': {
      const prompts = asStringArray(content.prompts)
      return (
        <div className="space-y-2">
          {prompts.filter(Boolean).map((p, i) => (
            <p key={i} className="text-sm text-gray-700">{p}</p>
          ))}
        </div>
      )
    }

    case 'writing_task':
      return (
        <div className="space-y-2">
          <p className="text-sm text-gray-700">{asString(content.prompt) || '—'}</p>
          <SentenceStarters items={asStringArray(content.sentenceStarters)} />
          {asNumber(content.minSentences) > 0 && (
            <p className="text-xs text-gray-400">Минимум предложений: {asNumber(content.minSentences)}</p>
          )}
        </div>
      )

    case 'quiz': {
      const questions = Array.isArray(content.questions) ? (content.questions as QuizQuestionLike[]) : []
      return (
        <div className="space-y-3">
          {questions.length === 0 && <p className="text-sm text-gray-300">Нет вопросов</p>}
          {questions.map((q, qi) => (
            <div key={qi} className="space-y-1.5">
              <p className="text-sm font-medium text-gray-800">{qi + 1}. {q.question || '—'}</p>
              <div className="space-y-1.5">
                {asStringArray(q.options).map((opt, oi) => (
                  <div
                    key={oi}
                    className={`text-xs px-3 py-1.5 rounded-lg border ${
                      oi === q.correctAnswer ? 'border-green-300 bg-green-50 text-green-700' : 'border-gray-200 text-gray-600'
                    }`}
                  >
                    {opt}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )
    }

    case 'feedback':
      return (
        <div className="space-y-2">
          <p className="text-sm text-gray-700">{asString(content.ratingQuestion) || '—'}</p>
          <div className="flex gap-2 text-xl">
            {asStringArray(content.options).map((o, i) => <span key={i}>{o}</span>)}
          </div>
          {asString(content.openQuestion) && <p className="text-sm text-gray-500">{asString(content.openQuestion)}</p>}
        </div>
      )

    case 'completion':
      return (
        <div className="text-center py-4">
          <CheckCircle2 className="w-10 h-10 text-green-400 mx-auto mb-2" />
          <p className="text-sm text-gray-500">{asString(content.completionMessage) || 'Отличная работа!'}</p>
          <div className="mt-3 inline-flex items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-medium px-4 py-2">
            {asString(content.buttonText, 'Выполнено')}
          </div>
        </div>
      )

    default:
      return null
  }
}
