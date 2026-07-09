'use client'
import { useState, useCallback, useRef, useTransition } from 'react'
import Link from 'next/link'
import type { Lesson, LessonStep } from '@/types'
import { BLOCK_TYPES, BLOCK_TYPE_LABELS, type BlockType, type StepPhase } from '@/types'
import { upsertStep, deleteStep, reorderSteps } from '@/app/actions/lesson-steps'
import { updateLesson, publishLesson, archiveLesson } from '@/app/actions/lessons'
import { useToast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Plus, Pencil, Trash2, ChevronUp, ChevronDown, Loader2, Globe, Archive } from 'lucide-react'
import { lessonStatusLabel, phaseLabel } from '@/lib/utils'

const PHASES: StepPhase[] = ['prepare', 'live', 'homework']

// Debounce helper
function useDebounce<T extends (...args: Parameters<T>) => void>(fn: T, delay: number) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  return useCallback((...args: Parameters<T>) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => fn(...args), delay)
  }, [fn, delay])
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export function LessonBuilder({ lesson, initialSteps }: { lesson: Lesson; initialSteps: LessonStep[] }) {
  const { toast } = useToast()
  const [steps, setSteps] = useState<LessonStep[]>(initialSteps)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [editingStep, setEditingStep] = useState<Partial<LessonStep> | null>(null)
  const [addingPhase, setAddingPhase] = useState<StepPhase | null>(null)
  const [addingType, setAddingType] = useState<BlockType>('information')
  const [isPending, startTransition] = useTransition()

  const stepsForPhase = (phase: StepPhase) =>
    steps.filter((s) => s.phase === phase).sort((a, b) => a.position - b.position)

  // Autosave title/description with debounce
  const autoSave = useDebounce(async (field: string, value: string) => {
    setSaveStatus('saving')
    const res = await updateLesson(lesson.id, { [field]: value })
    setSaveStatus(res?.error ? 'error' : 'saved')
    if (res?.error) toast({ title: 'Ошибка сохранения', description: res.error, variant: 'destructive' })
  }, 1200)

  function handleSaveStep(data: Partial<LessonStep>) {
    startTransition(async () => {
      setSaveStatus('saving')
      const res = await upsertStep({
        id: data.id,
        lesson_id: lesson.id,
        phase: data.phase,
        type: data.type,
        title: data.title ?? '',
        instructions: data.instructions ?? '',
        content: data.content ?? {},
        position: data.position ?? 0,
        is_required: data.is_required ?? false,
      })
      if (res.error) {
        setSaveStatus('error')
        toast({ title: 'Ошибка', description: res.error, variant: 'destructive' })
        return
      }
      setSaveStatus('saved')
      // Refresh steps from server by re-applying optimistic state
      setSteps((prev) => {
        if (data.id) {
          return prev.map((s) => s.id === data.id ? { ...s, ...data } : s)
        }
        // New step: add with the returned id
        return [...prev, { ...data, id: res.id! } as LessonStep]
      })
      setEditingStep(null)
      setAddingPhase(null)
    })
  }

  function handleDeleteStep(stepId: string, lessonId: string) {
    if (!confirm('Удалить блок?')) return
    startTransition(async () => {
      const res = await deleteStep(stepId, lessonId)
      if (res.error) {
        toast({ title: 'Ошибка', description: res.error, variant: 'destructive' })
        return
      }
      setSteps((prev) => prev.filter((s) => s.id !== stepId))
    })
  }

  function handleMove(stepId: string, phase: StepPhase, direction: 'up' | 'down') {
    const phaseSteps = stepsForPhase(phase)
    const idx = phaseSteps.findIndex((s) => s.id === stepId)
    if (direction === 'up' && idx === 0) return
    if (direction === 'down' && idx === phaseSteps.length - 1) return
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    const swapStep = phaseSteps[swapIdx]!
    const curStep = phaseSteps[idx]!
    const updates = [
      { id: curStep.id, position: swapStep.position },
      { id: swapStep.id, position: curStep.position },
    ]
    // Optimistic update
    setSteps((prev) =>
      prev.map((s) => {
        const u = updates.find((upd) => upd.id === s.id)
        return u ? { ...s, position: u.position } : s
      }),
    )
    startTransition(async () => {
      const res = await reorderSteps({ lesson_id: lesson.id, phase, updates })
      if (res.error) toast({ title: 'Ошибка', description: res.error, variant: 'destructive' })
    })
  }

  function handlePublish() {
    startTransition(async () => {
      const res = await publishLesson(lesson.id)
      if (res?.error) toast({ title: 'Ошибка', description: res.error, variant: 'destructive' })
      else toast({ title: 'Урок опубликован', variant: 'success' as any })
    })
  }

  return (
    <div className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b px-6 h-14 flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/lessons"><ArrowLeft className="w-4 h-4" /></Link>
        </Button>

        <div className="flex-1">
          <Input
            defaultValue={lesson.title}
            className="border-0 shadow-none text-base font-semibold px-0 focus-visible:ring-0 h-auto"
            onChange={(e) => autoSave('title', e.target.value)}
          />
        </div>

        <SaveStatusIndicator status={saveStatus} />

        <Badge variant={lesson.status === 'published' ? 'success' : 'outline'}>
          {lessonStatusLabel(lesson.status)}
        </Badge>

        {lesson.status !== 'published' && (
          <Button size="sm" onClick={handlePublish} disabled={isPending}>
            <Globe className="w-4 h-4" />
            Опубликовать
          </Button>
        )}
      </header>

      {/* Builder body */}
      <div className="flex-1 p-6 lg:p-8 max-w-3xl mx-auto w-full">
        <Tabs defaultValue="prepare">
          <TabsList className="mb-6 w-full">
            {PHASES.map((p) => (
              <TabsTrigger key={p} value={p} className="flex-1">
                {phaseLabel(p)}
                <span className="ml-1.5 text-xs opacity-60">({stepsForPhase(p).length})</span>
              </TabsTrigger>
            ))}
          </TabsList>

          {PHASES.map((phase) => (
            <TabsContent key={phase} value={phase} className="space-y-3">
              {stepsForPhase(phase).length === 0 && (
                <div className="border-2 border-dashed rounded-xl p-8 text-center text-gray-400">
                  <p className="text-sm">Нет блоков в разделе «{phaseLabel(phase)}»</p>
                  <p className="text-xs mt-1">Нажмите «Добавить блок», чтобы начать</p>
                </div>
              )}

              {stepsForPhase(phase).map((step, idx, arr) => (
                <div key={step.id} className="bg-white border rounded-xl p-4 flex items-start gap-3 group">
                  <div className="flex flex-col gap-1 mt-1">
                    <button
                      onClick={() => handleMove(step.id, phase, 'up')}
                      disabled={idx === 0}
                      className="text-gray-300 hover:text-gray-600 disabled:opacity-20"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleMove(step.id, phase, 'down')}
                      disabled={idx === arr.length - 1}
                      className="text-gray-300 hover:text-gray-600 disabled:opacity-20"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="secondary" className="text-xs">{BLOCK_TYPE_LABELS[step.type as BlockType] ?? step.type}</Badge>
                      {step.is_required && <Badge variant="info" className="text-xs">Обязательный</Badge>}
                    </div>
                    <p className="font-medium text-gray-900 text-sm truncate">{step.title || '(без названия)'}</p>
                    {step.instructions && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate">{step.instructions}</p>
                    )}
                  </div>

                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingStep(step)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-400 hover:text-red-600"
                      onClick={() => handleDeleteStep(step.id, lesson.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}

              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setAddingPhase(phase)
                  setAddingType('information')
                  setEditingStep({
                    phase,
                    type: 'information',
                    title: '',
                    instructions: '',
                    content: {},
                    position: stepsForPhase(phase).length,
                    is_required: false,
                  })
                }}
              >
                <Plus className="w-4 h-4" />
                Добавить блок
              </Button>
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {/* Step editor dialog */}
      {editingStep && (
        <StepEditorDialog
          step={editingStep}
          onSave={handleSaveStep}
          onClose={() => { setEditingStep(null); setAddingPhase(null) }}
          isPending={isPending}
        />
      )}
    </div>
  )
}

function SaveStatusIndicator({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null
  const map = {
    saving: { text: 'Сохранение…', color: 'text-gray-400' },
    saved:  { text: 'Сохранено',   color: 'text-green-600' },
    error:  { text: 'Ошибка сохранения', color: 'text-red-500' },
  } as const
  const item = map[status]
  return (
    <span className={`text-xs font-medium ${item.color} flex items-center gap-1`}>
      {status === 'saving' && <Loader2 className="w-3 h-3 animate-spin" />}
      {item.text}
    </span>
  )
}

function StepEditorDialog({
  step, onSave, onClose, isPending,
}: {
  step: Partial<LessonStep>
  onSave: (data: Partial<LessonStep>) => void
  onClose: () => void
  isPending: boolean
}) {
  const [data, setData] = useState<Partial<LessonStep>>(step)

  function set(field: keyof LessonStep, value: unknown) {
    setData((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{step.id ? 'Редактировать блок' : 'Новый блок'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {!step.id && (
            <div className="space-y-1.5">
              <Label>Тип блока</Label>
              <Select
                value={data.type}
                onValueChange={(v) => set('type', v)}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {BLOCK_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{BLOCK_TYPE_LABELS[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Название блока</Label>
            <Input
              value={data.title ?? ''}
              onChange={(e) => set('title', e.target.value)}
              placeholder="Например: Обсуждение темы путешествий"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Инструкция для участников</Label>
            <Textarea
              value={data.instructions ?? ''}
              onChange={(e) => set('instructions', e.target.value)}
              placeholder="Что должны сделать участники?"
              rows={3}
            />
          </div>

          {/* Type-specific content editor */}
          <ContentEditor type={data.type as BlockType} content={data.content as Record<string, unknown> ?? {}} onChange={(c) => set('content', c)} />

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="is_required"
              checked={data.is_required ?? false}
              onChange={(e) => set('is_required', e.target.checked)}
              className="rounded"
            />
            <Label htmlFor="is_required" className="cursor-pointer">Обязательный блок</Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Отмена</Button>
          <Button onClick={() => onSave(data)} disabled={isPending}>
            {isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            Сохранить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ContentEditor({
  type, content, onChange,
}: {
  type: BlockType
  content: Record<string, unknown>
  onChange: (c: Record<string, unknown>) => void
}) {
  function set(key: string, value: unknown) {
    onChange({ ...content, [key]: value })
  }

  switch (type) {
    case 'information':
      return (
        <div className="space-y-1.5">
          <Label>Текст</Label>
          <Textarea value={(content.body as string) ?? ''} onChange={(e) => set('body', e.target.value)} rows={4} placeholder="Текст для чтения..." />
        </div>
      )

    case 'poll':
      return (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Вопрос</Label>
            <Input value={(content.question as string) ?? ''} onChange={(e) => set('question', e.target.value)} placeholder="Вопрос опроса" />
          </div>
          <div className="space-y-1.5">
            <Label>Варианты ответа (по одному на строку)</Label>
            <Textarea
              value={((content.options as string[]) ?? []).join('\n')}
              onChange={(e) => set('options', e.target.value.split('\n').filter(Boolean))}
              rows={4}
              placeholder="Вариант 1&#10;Вариант 2&#10;Вариант 3"
            />
          </div>
        </div>
      )

    case 'question':
    case 'discussion':
    case 'sharing':
    case 'reflection':
      return (
        <div className="space-y-1.5">
          <Label>Тема / Вопрос</Label>
          <Textarea value={(content.topic as string) ?? ''} onChange={(e) => set('topic', e.target.value)} rows={3} placeholder="О чём дискуссия?" />
        </div>
      )

    case 'writing_task':
      return (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Задание</Label>
            <Textarea value={(content.prompt as string) ?? ''} onChange={(e) => set('prompt', e.target.value)} rows={3} placeholder="Что написать?" />
          </div>
          <div className="space-y-1.5">
            <Label>Минимум слов</Label>
            <Input type="number" min={0} value={(content.min_words as number) ?? ''} onChange={(e) => set('min_words', Number(e.target.value))} />
          </div>
        </div>
      )

    case 'vocabulary':
    case 'flashcards':
      return (
        <div className="space-y-1.5">
          <Label>Слова (формат: слово = перевод, по одному на строку)</Label>
          <Textarea
            value={((content.words as any[]) ?? []).map((w: any) => `${w.term} = ${w.translation}`).join('\n')}
            onChange={(e) => {
              const words = e.target.value.split('\n').filter(Boolean).map((line) => {
                const [term, ...rest] = line.split('=')
                return { term: term?.trim() ?? '', translation: rest.join('=').trim() }
              })
              set('words', words)
            }}
            rows={5}
            placeholder="journey = путешествие&#10;destination = место назначения"
          />
        </div>
      )

    default:
      return null
  }
}
