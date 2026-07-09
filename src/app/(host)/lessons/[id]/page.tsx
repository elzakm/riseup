import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { LessonBuilder } from '@/components/host/lesson-builder'

interface Props {
  params: Promise<{ id: string }>
}

export default async function LessonPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: lesson } = await supabase
    .from('lessons')
    .select('*')
    .eq('id', id)
    .eq('owner_id', user.id)
    .is('deleted_at', null)
    .single()

  if (!lesson) notFound()

  const { data: steps } = await supabase
    .from('lesson_steps')
    .select('*')
    .eq('lesson_id', id)
    .is('deleted_at', null)
    .order('position', { ascending: true })

  return <LessonBuilder lesson={lesson} initialSteps={steps ?? []} />
}
