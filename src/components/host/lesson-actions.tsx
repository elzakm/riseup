'use client'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { MoreVertical, Pencil, Copy, Archive, RotateCcw, Trash2, PlayCircle } from 'lucide-react'
import { archiveLesson, restoreLesson, duplicateLesson, deleteLesson } from '@/app/actions/lessons'
import { useToast } from '@/components/ui/use-toast'

interface Props {
  lessonId: string
  status: string
}

export function LessonActions({ lessonId, status }: Props) {
  const router = useRouter()
  const { toast } = useToast()
  const [isPending, startTransition] = useTransition()
  const isArchived = status === 'archived'

  function run(action: () => Promise<{ error?: string } | undefined>) {
    startTransition(async () => {
      const res = await action()
      if (res?.error) {
        toast({ title: 'Ошибка', description: res.error, variant: 'destructive' })
      }
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" disabled={isPending}>
          <MoreVertical className="w-4 h-4" />
          <span className="sr-only">Действия</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!isArchived && (
          <>
            <DropdownMenuItem onClick={() => router.push(`/lessons/${lessonId}`)}>
              <Pencil className="w-4 h-4" />
              Редактировать
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push(`/sessions/new?lesson=${lessonId}`)}>
              <PlayCircle className="w-4 h-4" />
              Создать сессию
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem onClick={() => run(() => duplicateLesson(lessonId))}>
          <Copy className="w-4 h-4" />
          Дублировать
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {isArchived ? (
          <DropdownMenuItem onClick={() => run(() => restoreLesson(lessonId))}>
            <RotateCcw className="w-4 h-4" />
            Восстановить
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onClick={() => run(() => archiveLesson(lessonId))}>
            <Archive className="w-4 h-4" />
            В архив
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className="text-red-600 focus:text-red-600"
          onClick={() => {
            if (confirm('Удалить урок? Это действие нельзя отменить.')) {
              run(() => deleteLesson(lessonId))
            }
          }}
        >
          <Trash2 className="w-4 h-4" />
          Удалить
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
