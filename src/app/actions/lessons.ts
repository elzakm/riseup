'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createLessonSchema, updateLessonSchema } from '@/lib/validations'
import type { LessonSnapshotData } from '@/types'

async function getAuthenticatedHost() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) throw new Error('Unauthorized')
  return { supabase, userId: user.id }
}

export async function createLesson(formData: FormData) {
  const { supabase, userId } = await getAuthenticatedHost()

  const raw = {
    title: formData.get('title'),
    description: formData.get('description') || undefined,
    language: formData.get('language') || 'en',
    level: formData.get('level') || undefined,
  }

  const parsed = createLessonSchema.safeParse(raw)
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? 'Некорректные данные' }
  }

  const { data: lesson, error } = await supabase
    .from('lessons')
    .insert({
      owner_id: userId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      language: parsed.data.language ?? 'en',
      level: parsed.data.level ?? null,
      status: 'draft',
    })
    .select('id')
    .single()

  if (error || !lesson) {
    console.error('[createLesson]', error)
    return { error: 'Не удалось создать урок' }
  }

  revalidatePath('/lessons')
  redirect(`/lessons/${lesson.id}`)
}

export async function updateLesson(lessonId: string, data: {
  title?: string
  description?: string | null
  language?: string
  level?: string | null
  status?: 'draft' | 'published' | 'archived'
}) {
  const { supabase, userId } = await getAuthenticatedHost()

  // Verify ownership before update
  const { data: existing } = await supabase
    .from('lessons')
    .select('id, owner_id')
    .eq('id', lessonId)
    .eq('owner_id', userId)
    .single()

  if (!existing) return { error: 'Урок не найден' }

  const parsed = updateLessonSchema.safeParse(data)
  if (!parsed.success) return { error: parsed.error.errors[0]?.message }

  const { error } = await supabase
    .from('lessons')
    .update(parsed.data)
    .eq('id', lessonId)
    .eq('owner_id', userId)

  if (error) {
    console.error('[updateLesson]', error)
    return { error: 'Не удалось сохранить урок' }
  }

  revalidatePath(`/lessons/${lessonId}`)
  return { success: true }
}

export async function publishLesson(lessonId: string) {
  const { supabase, userId } = await getAuthenticatedHost()

  // Create a version snapshot before publishing
  const { data: lesson } = await supabase
    .from('lessons')
    .select('*, lesson_steps(*)')
    .eq('id', lessonId)
    .eq('owner_id', userId)
    .single()

  if (!lesson) return { error: 'Урок не найден' }

  // Get the current max version number
  const { data: lastVersion } = await supabase
    .from('lesson_versions')
    .select('version_number')
    .eq('lesson_id', lessonId)
    .order('version_number', { ascending: false })
    .limit(1)
    .single()

  const nextVersion = (lastVersion?.version_number ?? 0) + 1

  const snapshot: LessonSnapshotData = {
    id: lesson.id,
    title: lesson.title,
    description: lesson.description,
    language: lesson.language,
    level: lesson.level,
    steps: (lesson.lesson_steps as any[])
      .filter((s: any) => !s.deleted_at)
      .map((s: any) => ({
        id: s.id,
        phase: s.phase,
        type: s.type,
        title: s.title,
        instructions: s.instructions,
        content: s.content,
        position: s.position,
        is_required: s.is_required,
      }))
      .sort((a, b) => a.position - b.position),
  }

  await supabase.from('lesson_versions').insert({
    lesson_id: lessonId,
    version_number: nextVersion,
    snapshot: snapshot as any,
    created_by: userId,
    change_summary: 'Опубликован',
  })

  const { error } = await supabase
    .from('lessons')
    .update({ status: 'published' })
    .eq('id', lessonId)
    .eq('owner_id', userId)

  if (error) return { error: 'Не удалось опубликовать урок' }

  revalidatePath(`/lessons/${lessonId}`)
  revalidatePath('/lessons')
  return { success: true }
}

export async function archiveLesson(lessonId: string) {
  const { supabase, userId } = await getAuthenticatedHost()

  const { error } = await supabase
    .from('lessons')
    .update({ status: 'archived', archived_at: new Date().toISOString() })
    .eq('id', lessonId)
    .eq('owner_id', userId)

  if (error) return { error: 'Не удалось архивировать урок' }

  revalidatePath('/lessons')
  return { success: true }
}

export async function restoreLesson(lessonId: string) {
  const { supabase, userId } = await getAuthenticatedHost()

  const { error } = await supabase
    .from('lessons')
    .update({ status: 'draft', archived_at: null })
    .eq('id', lessonId)
    .eq('owner_id', userId)

  if (error) return { error: 'Не удалось восстановить урок' }

  revalidatePath('/lessons')
  return { success: true }
}

export async function duplicateLesson(lessonId: string) {
  const { supabase, userId } = await getAuthenticatedHost()
  const admin = createAdminClient()

  const { data: lesson } = await supabase
    .from('lessons')
    .select('*, lesson_steps(*)')
    .eq('id', lessonId)
    .eq('owner_id', userId)
    .single()

  if (!lesson) return { error: 'Урок не найден' }

  const { data: newLesson, error: lessonError } = await supabase
    .from('lessons')
    .insert({
      owner_id: userId,
      title: `${lesson.title} (копия)`,
      description: lesson.description,
      language: lesson.language,
      level: lesson.level,
      status: 'draft',
    })
    .select('id')
    .single()

  if (lessonError || !newLesson) return { error: 'Не удалось скопировать урок' }

  const steps = (lesson.lesson_steps as any[]).filter((s: any) => !s.deleted_at)
  if (steps.length > 0) {
    await admin.from('lesson_steps').insert(
      steps.map((s: any) => ({
        lesson_id: newLesson.id,
        phase: s.phase,
        type: s.type,
        title: s.title,
        instructions: s.instructions,
        content: s.content,
        position: s.position,
        is_required: s.is_required,
      })),
    )
  }

  revalidatePath('/lessons')
  return { success: true, lessonId: newLesson.id }
}

export async function deleteLesson(lessonId: string) {
  const { supabase, userId } = await getAuthenticatedHost()

  // Soft delete
  const { error } = await supabase
    .from('lessons')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', lessonId)
    .eq('owner_id', userId)

  if (error) return { error: 'Не удалось удалить урок' }

  revalidatePath('/lessons')
  return { success: true }
}
