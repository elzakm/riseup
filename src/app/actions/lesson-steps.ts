'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { upsertStepSchema, reorderStepsSchema } from '@/lib/validations'

async function getAuthenticatedHost() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  return { supabase, userId: user.id }
}

async function verifyLessonOwnership(supabase: Awaited<ReturnType<typeof createClient>>, lessonId: string, userId: string) {
  const { data } = await supabase
    .from('lessons')
    .select('id')
    .eq('id', lessonId)
    .eq('owner_id', userId)
    .is('deleted_at', null)
    .single()
  return !!data
}

export async function upsertStep(input: unknown) {
  const { supabase, userId } = await getAuthenticatedHost()

  const parsed = upsertStepSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.errors[0]?.message ?? 'Некорректные данные' }

  const { id, lesson_id, ...rest } = parsed.data

  const owned = await verifyLessonOwnership(supabase, lesson_id, userId)
  if (!owned) return { error: 'Урок не найден' }

  if (id) {
    // Update existing step — only update the provided fields
    const { error } = await supabase
      .from('lesson_steps')
      .update(rest as any)
      .eq('id', id)
      .eq('lesson_id', lesson_id)
      .is('deleted_at', null)

    if (error) {
      console.error('[upsertStep:update]', error)
      return { error: 'Не удалось сохранить блок' }
    }

    revalidatePath(`/lessons/${lesson_id}`)
    return { success: true, id }
  }

  // Create new step
  const { data: step, error } = await supabase
    .from('lesson_steps')
    .insert({ lesson_id, ...rest } as any)
    .select('id')
    .single()

  if (error || !step) {
    console.error('[upsertStep:insert]', error)
    return { error: 'Не удалось создать блок' }
  }

  revalidatePath(`/lessons/${lesson_id}`)
  return { success: true, id: step.id }
}

export async function deleteStep(stepId: string, lessonId: string) {
  const { supabase, userId } = await getAuthenticatedHost()

  const owned = await verifyLessonOwnership(supabase, lessonId, userId)
  if (!owned) return { error: 'Урок не найден' }

  // Soft delete — does not affect other steps
  const { error } = await supabase
    .from('lesson_steps')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', stepId)
    .eq('lesson_id', lessonId)

  if (error) return { error: 'Не удалось удалить блок' }

  revalidatePath(`/lessons/${lessonId}`)
  return { success: true }
}

export async function reorderSteps(input: unknown) {
  const { supabase, userId } = await getAuthenticatedHost()

  const parsed = reorderStepsSchema.safeParse(input)
  if (!parsed.success) return { error: 'Некорректные данные' }

  const { lesson_id, updates } = parsed.data

  const owned = await verifyLessonOwnership(supabase, lesson_id, userId)
  if (!owned) return { error: 'Урок не найден' }

  // Update each step's position individually — never recreates steps
  const results = await Promise.all(
    updates.map(({ id, position }) =>
      supabase
        .from('lesson_steps')
        .update({ position })
        .eq('id', id)
        .eq('lesson_id', lesson_id)
        .is('deleted_at', null),
    ),
  )

  const failed = results.find((r) => r.error)
  if (failed?.error) return { error: 'Не удалось изменить порядок блоков' }

  revalidatePath(`/lessons/${lesson_id}`)
  return { success: true }
}
