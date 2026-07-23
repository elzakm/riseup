'use client'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Plus, Trash2, GripVertical, Check } from 'lucide-react'
import type { BlockType } from '@/types'

type Content = Record<string, unknown>
type SetContent = (patch: Content) => void

export function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}
export function asNumber(v: unknown, fallback = 0): number {
  return typeof v === 'number' && !Number.isNaN(v) ? v : fallback
}
export function asBool(v: unknown, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback
}
export function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
}

// ── Shared field primitives ─────────────────────────────────────
function TextField({ label, value, onChange, placeholder, rows }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {rows ? (
        <Textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={rows} />
      ) : (
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      )}
    </div>
  )
}

function NumberField({ label, value, onChange, min = 0, max }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="w-28"
      />
    </div>
  )
}

function ToggleField({ label, checked, onChange, hint }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string
}) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="rounded"
      />
      <span className="text-sm text-gray-700">
        {label}
        {hint && <span className="block text-xs text-gray-400">{hint}</span>}
      </span>
    </label>
  )
}

// Generic editable list of plain strings — used for sentence starters,
// target words, reflection prompts, poll options, roles, etc.
function StringListField({ label, items, onChange, itemPlaceholder, addLabel }: {
  label: string
  items: string[]
  onChange: (items: string[]) => void
  itemPlaceholder?: string
  addLabel?: string
}) {
  function update(i: number, value: string) {
    const next = [...items]
    next[i] = value
    onChange(next)
  }
  function remove(i: number) {
    onChange(items.filter((_, idx) => idx !== i))
  }
  function add() {
    onChange([...items, ''])
  }
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="space-y-2">
        {items.map((item, i) => (
          <div key={i} className="flex items-center gap-2">
            <GripVertical className="w-3.5 h-3.5 text-gray-300 shrink-0" />
            <Input value={item} onChange={(e) => update(i, e.target.value)} placeholder={itemPlaceholder} />
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-red-400 hover:text-red-600" onClick={() => remove(i)}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        ))}
      </div>
      <Button variant="outline" size="sm" onClick={add}>
        <Plus className="w-3.5 h-3.5" /> {addLabel ?? 'Добавить'}
      </Button>
    </div>
  )
}

// Editable list of { term, translation, example } rows — vocabulary + flashcards.
function WordRowsField({ label, rows, onChange, fieldLabels, addLabel }: {
  label: string
  rows: { a: string; b: string; c: string }[]
  onChange: (rows: { a: string; b: string; c: string }[]) => void
  fieldLabels: [string, string, string]
  addLabel: string
}) {
  function update(i: number, key: 'a' | 'b' | 'c', value: string) {
    const next = rows.map((r, idx) => (idx === i ? { ...r, [key]: value } : r))
    onChange(next)
  }
  function remove(i: number) {
    onChange(rows.filter((_, idx) => idx !== i))
  }
  function add() {
    onChange([...rows, { a: '', b: '', c: '' }])
  }
  function move(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= rows.length) return
    const next = [...rows]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    onChange(next)
  }
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="space-y-2">
        {rows.map((row, i) => (
          <div key={i} className="border rounded-lg p-2.5 space-y-1.5 bg-gray-50/50">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-400">#{i + 1}</span>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-6 w-6" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
                <Button variant="ghost" size="icon" className="h-6 w-6" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>↓</Button>
                <Button variant="ghost" size="icon" className="h-6 w-6 text-red-400 hover:text-red-600" onClick={() => remove(i)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Input value={row.a} onChange={(e) => update(i, 'a', e.target.value)} placeholder={fieldLabels[0]} />
              <Input value={row.b} onChange={(e) => update(i, 'b', e.target.value)} placeholder={fieldLabels[1]} />
              <Input value={row.c} onChange={(e) => update(i, 'c', e.target.value)} placeholder={fieldLabels[2]} />
            </div>
          </div>
        ))}
      </div>
      <Button variant="outline" size="sm" onClick={add}>
        <Plus className="w-3.5 h-3.5" /> {addLabel}
      </Button>
    </div>
  )
}

interface VocabWordLike { term?: string; translation?: string; example?: string }
function toWordRows(words: unknown): { a: string; b: string; c: string }[] {
  if (!Array.isArray(words)) return []
  return words.map((w) => {
    const item = (w ?? {}) as VocabWordLike
    return { a: asString(item.term), b: asString(item.translation), c: asString(item.example) }
  })
}
function fromWordRows(rows: { a: string; b: string; c: string }[]) {
  return rows.map((r) => ({ term: r.a, translation: r.b, example: r.c }))
}

interface FlashCardLike { front?: string; back?: string; example?: string }
function toCardRows(cards: unknown): { a: string; b: string; c: string }[] {
  if (!Array.isArray(cards)) return []
  return cards.map((c) => {
    const item = (c ?? {}) as FlashCardLike
    return { a: asString(item.front), b: asString(item.back), c: asString(item.example) }
  })
}
function fromCardRows(rows: { a: string; b: string; c: string }[]) {
  return rows.map((r) => ({ front: r.a, back: r.b, example: r.c }))
}

interface QuizQuestionLike { question?: string; options?: unknown; correctAnswer?: number; explanation?: string }

function QuizEditor({ content, set }: { content: Content; set: SetContent }) {
  const questions: QuizQuestionLike[] = Array.isArray(content.questions) ? content.questions : []

  function updateQuestion(i: number, patch: Partial<QuizQuestionLike>) {
    const next = questions.map((q, idx) => (idx === i ? { ...q, ...patch } : q))
    set({ questions: next })
  }
  function updateOption(qi: number, oi: number, value: string) {
    const q = questions[qi]!
    const options = asStringArray(q.options)
    options[oi] = value
    updateQuestion(qi, { options })
  }
  function addOption(qi: number) {
    const q = questions[qi]!
    updateQuestion(qi, { options: [...asStringArray(q.options), ''] })
  }
  function removeOption(qi: number, oi: number) {
    const q = questions[qi]!
    const options = asStringArray(q.options).filter((_, idx) => idx !== oi)
    const correctAnswer = asNumber(q.correctAnswer) >= options.length ? 0 : asNumber(q.correctAnswer)
    updateQuestion(qi, { options, correctAnswer })
  }
  function addQuestion() {
    set({ questions: [...questions, { question: '', options: ['', ''], correctAnswer: 0, explanation: '' }] })
  }
  function removeQuestion(qi: number) {
    set({ questions: questions.filter((_, idx) => idx !== qi) })
  }

  return (
    <div className="space-y-3">
      <Label>Вопросы квиза</Label>
      {questions.map((q, qi) => {
        const options = asStringArray(q.options)
        return (
          <div key={qi} className="border rounded-lg p-3 space-y-2.5 bg-gray-50/50">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-400">Вопрос {qi + 1}</span>
              <Button variant="ghost" size="icon" className="h-6 w-6 text-red-400 hover:text-red-600" onClick={() => removeQuestion(qi)}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
            <Input value={asString(q.question)} onChange={(e) => updateQuestion(qi, { question: e.target.value })} placeholder="Текст вопроса" />
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-400">Ответы (отметьте правильный)</Label>
              {options.map((opt, oi) => (
                <div key={oi} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateQuestion(qi, { correctAnswer: oi })}
                    className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                      asNumber(q.correctAnswer) === oi ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300'
                    }`}
                    title="Правильный ответ"
                  >
                    {asNumber(q.correctAnswer) === oi && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <Input value={opt} onChange={(e) => updateOption(qi, oi, e.target.value)} placeholder={`Вариант ${oi + 1}`} />
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-red-400 hover:text-red-600" onClick={() => removeOption(qi, oi)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => addOption(qi)}>
                <Plus className="w-3.5 h-3.5" /> Добавить ответ
              </Button>
            </div>
            <Input value={asString(q.explanation)} onChange={(e) => updateQuestion(qi, { explanation: e.target.value })} placeholder="Объяснение (необязательно)" />
          </div>
        )
      })}
      <Button variant="outline" size="sm" onClick={addQuestion}>
        <Plus className="w-3.5 h-3.5" /> Добавить вопрос
      </Button>
    </div>
  )
}

function PollEditor({ content, set }: { content: Content; set: SetContent }) {
  const options = asStringArray(content.options)
  return (
    <div className="space-y-3">
      <TextField label="Вопрос" value={asString(content.question)} onChange={(v) => set({ question: v })} placeholder="Вопрос опроса" />
      <StringListField
        label="Варианты ответа"
        items={options}
        onChange={(items) => set({ options: items })}
        itemPlaceholder="Вариант ответа"
        addLabel="Добавить вариант"
      />
      <ToggleField label="Разрешить несколько ответов" checked={asBool(content.allowMultiple)} onChange={(v) => set({ allowMultiple: v })} />
      <ToggleField
        label="Показывать результаты участникам"
        checked={asBool(content.showResultsToParticipants, true)}
        onChange={(v) => set({ showResultsToParticipants: v })}
      />
    </div>
  )
}

// ── Main dispatcher ──────────────────────────────────────────────
export function BlockContentEditor({ type, content, onChange }: {
  type: BlockType
  content: Content
  onChange: (c: Content) => void
}) {
  function set(patch: Content) {
    onChange({ ...content, ...patch })
  }

  switch (type) {
    case 'information':
      return (
        <TextField
          label="Текст"
          value={asString(content.text ?? content.body)}
          onChange={(v) => set({ text: v })}
          rows={4}
          placeholder="Текст для чтения..."
        />
      )

    case 'vocabulary':
      return (
        <WordRowsField
          label="Слова"
          rows={toWordRows(content.words)}
          onChange={(rows) => set({ words: fromWordRows(rows) })}
          fieldLabels={['Слово', 'Перевод', 'Пример']}
          addLabel="Добавить слово"
        />
      )

    case 'flashcards':
      return (
        <WordRowsField
          label="Карточки"
          rows={toCardRows(content.cards)}
          onChange={(rows) => set({ cards: fromCardRows(rows) })}
          fieldLabels={['Лицевая сторона', 'Обратная сторона', 'Пример']}
          addLabel="Добавить карточку"
        />
      )

    case 'question':
      return (
        <div className="space-y-3">
          <TextField label="Вопрос" value={asString(content.question)} onChange={(v) => set({ question: v })} rows={2} placeholder="О чём вопрос?" />
          <StringListField
            label="Подсказки для ответа"
            items={asStringArray(content.sentenceStarters)}
            onChange={(items) => set({ sentenceStarters: items })}
            itemPlaceholder="Например: I think that…"
            addLabel="Добавить подсказку"
          />
        </div>
      )

    case 'poll':
      return <PollEditor content={content} set={set} />

    case 'discussion':
    case 'sharing':
      return (
        <div className="space-y-3">
          <TextField label="Тема / вопрос" value={asString(content.prompt ?? content.topic)} onChange={(v) => set({ prompt: v })} rows={3} placeholder="О чём дискуссия?" />
          <StringListField
            label="Подсказки для ответа"
            items={asStringArray(content.sentenceStarters)}
            onChange={(items) => set({ sentenceStarters: items })}
            itemPlaceholder="Например: In my opinion…"
            addLabel="Добавить подсказку"
          />
          {type === 'discussion' && (
            <NumberField label="Таймер (мин)" value={asNumber(content.timerMinutes, 5)} onChange={(v) => set({ timerMinutes: v })} min={0} />
          )}
        </div>
      )

    case 'icebreaker':
      return (
        <div className="space-y-3">
          <TextField label="Задание" value={asString(content.task)} onChange={(v) => set({ task: v })} rows={3} placeholder="Разминочное задание" />
          <StringListField
            label="Подсказки для ответа"
            items={asStringArray(content.sentenceStarters)}
            onChange={(items) => set({ sentenceStarters: items })}
            addLabel="Добавить подсказку"
          />
          <NumberField label="Таймер (мин)" value={asNumber(content.timerMinutes, 3)} onChange={(v) => set({ timerMinutes: v })} min={0} />
        </div>
      )

    case 'pair_work':
      return (
        <div className="space-y-3">
          <TextField label="Задание" value={asString(content.task)} onChange={(v) => set({ task: v })} rows={3} placeholder="Что делают пары?" />
          <StringListField
            label="Роли (необязательно)"
            items={asStringArray(content.roles)}
            onChange={(items) => set({ roles: items })}
            itemPlaceholder="Например: Speaker A"
            addLabel="Добавить роль"
          />
          <StringListField
            label="Подсказки для ответа"
            items={asStringArray(content.sentenceStarters)}
            onChange={(items) => set({ sentenceStarters: items })}
            addLabel="Добавить подсказку"
          />
          <NumberField label="Таймер (мин)" value={asNumber(content.timerMinutes, 5)} onChange={(v) => set({ timerMinutes: v })} min={0} />
          <ToggleField
            label="Случайное распределение пар"
            hint="Ведущий сможет сформировать и перемешать пары во время живой сессии"
            checked={asBool(content.randomizePairsEnabled, true)}
            onChange={(v) => set({ randomizePairsEnabled: v })}
          />
        </div>
      )

    case 'group_work':
      return (
        <div className="space-y-3">
          <TextField label="Задание" value={asString(content.task)} onChange={(v) => set({ task: v })} rows={3} placeholder="Что делают группы?" />
          <NumberField label="Предпочитаемый размер группы" value={asNumber(content.groupSize, 4)} onChange={(v) => set({ groupSize: v })} min={2} max={8} />
          <StringListField
            label="Подсказки для ответа"
            items={asStringArray(content.sentenceStarters)}
            onChange={(items) => set({ sentenceStarters: items })}
            addLabel="Добавить подсказку"
          />
          <NumberField label="Таймер (мин)" value={asNumber(content.timerMinutes, 8)} onChange={(v) => set({ timerMinutes: v })} min={0} />
          <ToggleField
            label="Случайное распределение групп"
            hint="Ведущий сможет сформировать и перемешать группы во время живой сессии"
            checked={asBool(content.randomizeGroupsEnabled, true)}
            onChange={(v) => set({ randomizeGroupsEnabled: v })}
          />
        </div>
      )

    case 'word_challenge':
      return (
        <div className="space-y-3">
          <StringListField
            label="Целевые слова"
            items={asStringArray(content.targetWords)}
            onChange={(items) => set({ targetWords: items })}
            itemPlaceholder="Слово"
            addLabel="Добавить слово"
          />
          <TextField label="Задание" value={asString(content.task)} onChange={(v) => set({ task: v })} rows={2} placeholder="Что нужно сделать с этими словами?" />
          <StringListField
            label="Подсказки для ответа"
            items={asStringArray(content.sentenceStarters)}
            onChange={(items) => set({ sentenceStarters: items })}
            addLabel="Добавить подсказку"
          />
        </div>
      )

    case 'reflection':
      return (
        <StringListField
          label="Вопросы для рефлексии"
          items={asStringArray(content.prompts)}
          onChange={(items) => set({ prompts: items })}
          itemPlaceholder="Например: Что было самым сложным сегодня?"
          addLabel="Добавить вопрос"
        />
      )

    case 'writing_task':
      return (
        <div className="space-y-3">
          <TextField label="Задание" value={asString(content.prompt)} onChange={(v) => set({ prompt: v })} rows={3} placeholder="Что написать?" />
          <StringListField
            label="Подсказки для ответа"
            items={asStringArray(content.sentenceStarters)}
            onChange={(items) => set({ sentenceStarters: items })}
            addLabel="Добавить подсказку"
          />
          <NumberField label="Минимум предложений" value={asNumber(content.minSentences, 5)} onChange={(v) => set({ minSentences: v })} min={0} />
        </div>
      )

    case 'quiz':
      return <QuizEditor content={content} set={set} />

    case 'feedback':
      return (
        <div className="space-y-3">
          <TextField label="Вопрос с оценкой" value={asString(content.ratingQuestion)} onChange={(v) => set({ ratingQuestion: v })} placeholder="Как прошла встреча?" />
          <StringListField
            label="Варианты оценки"
            items={asStringArray(content.options)}
            onChange={(items) => set({ options: items })}
            itemPlaceholder="🙂"
            addLabel="Добавить вариант"
          />
          <TextField label="Открытый вопрос (необязательно)" value={asString(content.openQuestion)} onChange={(v) => set({ openQuestion: v })} rows={2} placeholder="Что можно улучшить?" />
        </div>
      )

    case 'completion':
      return (
        <div className="space-y-3">
          <TextField label="Текст кнопки" value={asString(content.buttonText, 'Выполнено')} onChange={(v) => set({ buttonText: v })} />
          <TextField label="Сообщение после завершения" value={asString(content.completionMessage)} onChange={(v) => set({ completionMessage: v })} rows={2} />
        </div>
      )

    default:
      return null
  }
}
