'use client'
import { useMemo, useState } from 'react'
import {
  BLOCK_TYPES, BLOCK_TYPE_LABELS, BLOCK_TYPE_DESCRIPTIONS, BLOCK_TYPE_PHASES,
  BLOCK_CATEGORY, BLOCK_CATEGORY_LABELS, type BlockType, type BlockCategory, type StepPhase,
} from '@/types'
import { getBlockIcon } from '@/components/host/block-icons'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Plus } from 'lucide-react'
import { phaseLabel } from '@/lib/utils'

const PHASES: StepPhase[] = ['prepare', 'live', 'homework']
const CATEGORIES: BlockCategory[] = ['warmup', 'speaking', 'content', 'homework']

// Highlighted in the quick-add row for the fastest 1-click path.
const QUICK_ADD_TYPES: BlockType[] = ['poll', 'discussion', 'pair_work', 'group_work', 'word_challenge', 'reflection']

interface BlockPickerProps {
  initialPhase: StepPhase
  onPick: (type: BlockType, phase: StepPhase) => void
  onClose: () => void
}

export function BlockPicker({ initialPhase, onPick, onClose }: BlockPickerProps) {
  const [phase, setPhase] = useState<StepPhase>(initialPhase)

  const availableTypes = useMemo(
    () => BLOCK_TYPES.filter((t) => BLOCK_TYPE_PHASES[t].includes(phase)),
    [phase],
  )

  const quickAdd = QUICK_ADD_TYPES.filter((t) => availableTypes.includes(t))

  const byCategory = useMemo(() => {
    const map = new Map<BlockCategory, BlockType[]>()
    for (const cat of CATEGORIES) map.set(cat, [])
    for (const t of availableTypes) map.get(BLOCK_CATEGORY[t])!.push(t)
    return map
  }, [availableTypes])

  function pick(type: BlockType) {
    onPick(type, phase)
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Добавить блок</DialogTitle>
        </DialogHeader>

        {/* Phase filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-gray-400 shrink-0">Раздел:</span>
          {PHASES.map((p) => (
            <button
              key={p}
              onClick={() => setPhase(p)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                phase === p
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'border-gray-200 text-gray-500 hover:border-gray-300'
              }`}
            >
              {phaseLabel(p)}
            </button>
          ))}
        </div>

        {/* Quick add */}
        {quickAdd.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-400 mb-2">Быстрое добавление</p>
            <div className="flex flex-wrap gap-2">
              {quickAdd.map((t) => (
                <button
                  key={t}
                  onClick={() => pick(t)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
                >
                  <Plus className="w-3 h-3" /> {BLOCK_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Categories */}
        <div className="space-y-5">
          {CATEGORIES.map((cat) => {
            const types = byCategory.get(cat) ?? []
            if (types.length === 0) return null
            return (
              <div key={cat}>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  {BLOCK_CATEGORY_LABELS[cat]}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {types.map((t) => (
                    <BlockCard key={t} type={t} currentPhase={phase} onPick={() => pick(t)} />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function BlockCard({ type, currentPhase, onPick }: { type: BlockType; currentPhase: StepPhase; onPick: () => void }) {
  const Icon = getBlockIcon(type)
  const phases = BLOCK_TYPE_PHASES[type]

  return (
    <div className="border rounded-xl p-3.5 flex flex-col gap-2.5 hover:border-indigo-300 hover:shadow-sm transition-all bg-white">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 text-sm leading-tight">{BLOCK_TYPE_LABELS[type]}</p>
          <p className="text-xs text-gray-400 mt-0.5 leading-snug">{BLOCK_TYPE_DESCRIPTIONS[type]}</p>
        </div>
      </div>

      <div className="flex items-center justify-between mt-auto">
        <div className="flex gap-1">
          {phases.map((p) => (
            <Badge
              key={p}
              variant={p === currentPhase ? 'info' : 'outline'}
              className="text-[10px] px-1.5 py-0"
            >
              {phaseLabel(p)}
            </Badge>
          ))}
        </div>
        <Button size="sm" onClick={onPick} aria-label={`Добавить ${BLOCK_TYPE_LABELS[type]}`}>
          <Plus className="w-3.5 h-3.5" /> Добавить
        </Button>
      </div>
    </div>
  )
}
