'use client'
import { useCallback, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import type { Lesson, LessonStep } from '@/types'
import { BLOCK_TYPE_LABELS, BLOCK_TYPE_PHASES, normalizeBlockType, type BlockType, type StepPhase } from '@/types'
import { upsertStep, deleteStep, reorderSteps } from '@/app/actions/lesson-steps'
import { updateLesson, publishLesson } from '@/app/actions/lessons'
import { getDefaultBlockContent, getDefaultBlockTitle } from '@/lib/block-catalog'
import { useToast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ArrowLeft, Plus, Pencil, Trash2, GripVertical, Loader2, Globe } from 'lucide-react'
import { lessonStatusLabel, phaseLabel } from '@/lib/utils'
import { BlockPicker } from '@/components/host/block-picker'
import { BlockContentEditor } from '@/components/host/block-editors'
import { BlockPreview } from '@/components/host/block-preview'
import { getBlockIcon } from '@/components/host/block-icons'

const PHASES: StepPhase[] = ['prepare', 'live', 'homework']
const QUICK_ADD_TYPES: BlockType[] = ['poll', 'discussion', 'pair_work', 'group_work', 'word_challenge', 'reflection']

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
  const [editingStep, setEditingStep] = useState<LessonStep | null>(null)
  const [pickerPhase, setPickerPhase] = useState<StepPhase | null>(null)
  const [dragStepId, setDragStepId] = useState<string | null>(null)
  const [dragOverStepId, setDragOverStepId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const stepsForPhase = (phase: StepPhase) =>
    steps.filter((s) => s.phase === phase).sort((a, b) => a.position - b.position)

  // Autosave title with debounce
  const autoSave = useDebounce(async (field: string, value: string) => {
    setSaveStatus('saving')
    const res = await updateLesson(lesson.id, { [field]: value })
    setSaveStatus(res?.error ? 'error' : 'saved')
    if (res?.error) toast({ title: 'Ошибка сохранения', description: res.error, variant: 'destructive' })
  }, 1200)

  function handleAddBlock(type: BlockType, phase: StepPhase) {
    startTransition(async () => {
      setSaveStatus('saving')
      const title = getDefaultBlockTitle(type)
      const content = getDefaultBlockContent(type)
      const position = stepsForPhase(phase).length

      const res = await upsertStep({
        lesson_id: lesson.id,
        phase,
        type,
        title,
        instructions: '',
        content,
        position,
        is_required: false,
      })

      if (res.error || !res.id) {
        setSaveStatus('error')
        toast({ title: 'Ошибка', description: res.error ?? 'Не удалось создать блок', variant: 'destructive' })
        return
      }

      setSaveStatus('saved')
      const now = new Date().toISOString()
      const newStep: LessonStep = {
        id: res.id,
        lesson_id: lesson.id,
        phase,
        type,
        title,
        instructions: '',
        content: content as LessonStep['content'],
        position,
        is_required: false,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      }
      setSteps((prev) => [...prev, newStep])
      setPickerPhase(null)
      setEditingStep(newStep)
    })
  }

  function handleSaveStep(data: LessonStep) {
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
      setSteps((prev) => prev.map((s) => (s.id === data.id ? { ...s, ...data } : s)))
      setEditingStep(null)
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

  // Drag-and-drop reorder within a phase. Only position values change —
  // step ids, content, and responses tied to them are never touched.
  function handleDrop(phase: StepPhase, targetId: string) {
    setDragOverStepId(null)
    if (!dragStepId || dragStepId === targetId) { setDragStepId(null); return }

    const ordered = stepsForPhase(phase)
    const fromIdx = ordered.findIndex((s) => s.id === dragStepId)
    const toIdx = ordered.findIndex((s) => s.id === targetId)
    if (fromIdx === -1 || toIdx === -1) { setDragStepId(null); return }

    const reordered = [...ordered]
    const [moved] = reordered.splice(fromIdx, 1)
    reordered.splice(toIdx, 0, moved!)

    const updates = reordered.map((s, i) => ({ id: s.id, position: i }))
    setSteps((prev) =>
      prev.map((s) => {
        const u = updates.find((upd) => upd.id === s.id)
        return u ? { ...s, position: u.position } : s
      }),
    )
    setDragStepId(null)

    startTransition(async () => {
      const res = await reorderSteps({ lesson_id: lesson.id, phase, updates })
      if (res.error) toast({ title: 'Ошибка', description: res.error, variant: 'destructive' })
    })
  }

  function handlePublish() {
    startTransition(async () => {
      const res = await publishLesson(lesson.id)
      if (res?.error) toast({ title: 'Ошибка', description: res.error, variant: 'destructive' })
      else toast({ title: 'Урок опубликован' })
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

          {PHASES.map((phase) => {
            const quickAdd = QUICK_ADD_TYPES.filter((t) => BLOCK_TYPE_PHASES[t].includes(phase))
            return (
              <TabsContent key={phase} value={phase} className="space-y-3">
                {stepsForPhase(phase).length === 0 && (
                  <div className="border-2 border-dashed rounded-xl p-8 text-center text-gray-400">
                    <p className="text-sm">Нет блоков в разделе «{phaseLabel(phase)}»</p>
                    <p className="text-xs mt-1">Нажмите «Добавить блок», чтобы начать</p>
                  </div>
                )}

                {stepsForPhase(phase).map((step) => {
                  const type = normalizeBlockType(step.type)
                  const Icon = getBlockIcon(type)
                  return (
                    <div
                      key={step.id}
                      draggable
                      onDragStart={() => setDragStepId(step.id)}
                      onDragOver={(e) => { e.preventDefault(); setDragOverStepId(step.id) }}
                      onDragLeave={() => setDragOverStepId((cur) => (cur === step.id ? null : cur))}
                      onDrop={(e) => { e.preventDefault(); handleDrop(phase, step.id) }}
                      onDragEnd={() => { setDragStepId(null); setDragOverStepId(null) }}
                      className={`bg-white border rounded-xl p-4 flex items-start gap-3 group transition-colors ${
                        dragOverStepId === step.id ? 'border-indigo-400 bg-indigo-50/40' : ''
                      } ${dragStepId === step.id ? 'opacity-50' : ''}`}
                    >
                      <div className="mt-1 cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-500" title="Перетащите, чтобы изменить порядок">
                        <GripVertical className="w-4 h-4" />
                      </div>

                      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="secondary" className="text-xs">{BLOCK_TYPE_LABELS[type]}</Badge>
                          {step.is_required && <Badge variant="info" className="text-xs">Обязательный</Badge>}
                        </div>
                        <p className="font-medium text-gray-900 text-sm truncate">{step.title || '(без названия)'}</p>
                        {step.instructions && (
                          <p className="text-xs text-gray-400 mt-0.5 truncate">{step.instructions}</p>
                        )}
                      </div>

                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Редактировать блок" onClick={() => setEditingStep(step)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-400 hover:text-red-600"
                          aria-label="Удалить блок"
                          onClick={() => handleDeleteStep(step.id, lesson.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  )
                })}

                {/* Quick add row */}
                <div className="flex flex-wrap gap-2">
                  {quickAdd.map((t) => (
                    <button
                      key={t}
                      onClick={() => handleAddBlock(t, phase)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors disabled:opacity-40"
                      disabled={isPending}
                    >
                      <Plus className="w-3 h-3" /> {BLOCK_TYPE_LABELS[t]}
                    </button>
                  ))}
                </div>

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setPickerPhase(phase)}
                >
                  <Plus className="w-4 h-4" />
                  Добавить блок
                </Button>
              </TabsContent>
            )
          })}
        </Tabs>
      </div>

      {/* Visual block picker */}
      {pickerPhase && (
        <BlockPicker
          initialPhase={pickerPhase}
          onPick={(type, phase) => handleAddBlock(type, phase)}
          onClose={() => setPickerPhase(null)}
        />
      )}

      {/* Step editor dialog */}
      {editingStep && (
        <StepEditorDialog
          step={editingStep}
          onSave={handleSaveStep}
          onClose={() => setEditingStep(null)}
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
  step: LessonStep
  onSave: (data: LessonStep) => void
  onClose: () => void
  isPending: boolean
}) {
  const [data, setData] = useState<LessonStep>(step)
  const type = normalizeBlockType(data.type)

  function set<K extends keyof LessonStep>(field: K, value: LessonStep[K]) {
    setData((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>Редактировать блок</DialogTitle>
            <Badge variant="secondary" className="text-xs">{BLOCK_TYPE_LABELS[type]}</Badge>
          </div>
        </DialogHeader>

        <Tabs defaultValue="edit">
          <TabsList className="mb-2">
            <TabsTrigger value="edit">Редактировать</TabsTrigger>
            <TabsTrigger value="preview">Предпросмотр</TabsTrigger>
          </TabsList>

          <TabsContent value="edit" className="space-y-4 mt-0">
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

            <BlockContentEditor
              type={type}
              content={(data.content as Record<string, unknown>) ?? {}}
              onChange={(c) => set('content', c as LessonStep['content'])}
            />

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
          </TabsContent>

          <TabsContent value="preview" className="mt-0">
            <BlockPreview
              type={type}
              title={data.title ?? ''}
              instructions={data.instructions ?? ''}
              content={(data.content as Record<string, unknown>) ?? {}}
            />
          </TabsContent>
        </Tabs>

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
