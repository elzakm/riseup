'use client'
import { useState, useTransition } from 'react'
import { generateGroupAssignment } from '@/app/actions/session-groups'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import { Shuffle, Users, AlertTriangle, Loader2 } from 'lucide-react'
import type { GroupSetWithGroups, LessonStepSnapshotData, SessionParticipant } from '@/types'

const GROUP_SIZE_OPTIONS = [3, 4, 5]

export function PairGroupPanel({ sessionId, step, participants, groupSet, onGroupSetChange }: {
  sessionId: string
  step: LessonStepSnapshotData
  participants: SessionParticipant[]
  groupSet: GroupSetWithGroups | null
  onGroupSetChange: (groupSet: GroupSetWithGroups) => void
}) {
  const { toast } = useToast()
  const [isPending, startTransition] = useTransition()
  const content = (step.content ?? {}) as Record<string, unknown>
  const isPair = step.type === 'pair_work'
  const [groupSize, setGroupSize] = useState<number>(
    typeof content.groupSize === 'number' ? content.groupSize : 4,
  )

  const activeParticipants = participants.filter((p) => p.connection_status === 'active')
  const disconnectedCount = participants.length - activeParticipants.length

  function handleGenerate() {
    startTransition(async () => {
      const res = await generateGroupAssignment({
        sessionId,
        lessonStepId: step.id,
        assignmentType: isPair ? 'pair_work' : 'group_work',
        targetGroupSize: isPair ? undefined : groupSize,
      })
      if ('error' in res) {
        toast({ title: 'Не удалось сформировать', description: res.error, variant: 'destructive' })
        return
      }
      onGroupSetChange(res.groupSet)
      toast({ title: isPair ? 'Пары сформированы' : 'Группы сформированы' })
    })
  }

  const actionLabel = groupSet
    ? (isPair ? 'Перемешать пары' : 'Перемешать группы')
    : (isPair ? 'Сформировать пары' : 'Сформировать группы')

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Users className="w-4 h-4" />
          {step.title || (isPair ? 'Pair Work' : 'Group Work')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {content.task ? <p className="text-sm text-gray-600">{content.task as string}</p> : null}

        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500">Подключено участников</span>
          <span className="font-semibold text-gray-900">{activeParticipants.length}</span>
        </div>

        {disconnectedCount > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 rounded-lg px-2.5 py-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            {disconnectedCount} участник(ов) отключены и не попадут в распределение
          </div>
        )}

        {!isPair && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-gray-500">Размер группы</span>
            <div className="flex gap-2">
              {GROUP_SIZE_OPTIONS.map((size) => (
                <button
                  key={size}
                  onClick={() => setGroupSize(size)}
                  className={`w-9 h-9 rounded-lg border text-sm font-medium transition-colors ${
                    groupSize === size ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}

        <Button className="w-full" onClick={handleGenerate} disabled={isPending}>
          {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shuffle className="w-4 h-4" />}
          {actionLabel}
        </Button>

        {groupSet && (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium text-gray-400">
              {isPair ? 'Пары' : 'Группы'} (версия {groupSet.versionNumber})
            </p>
            {groupSet.groups.map((g) => (
              <div key={g.id} className="border rounded-lg p-2.5">
                <p className="text-xs font-semibold text-gray-500 mb-1">{g.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {g.members.map((m) => (
                    <Badge key={m.participantId} variant="secondary" className="text-xs">{m.displayName}</Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
