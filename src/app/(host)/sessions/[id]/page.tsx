import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { HostSessionControl } from '@/components/host/session-control'

interface Props { params: Promise<{ id: string }> }

export default async function HostSessionPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: session } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', id)
    .eq('host_id', user.id)
    .single()

  if (!session) notFound()

  const [{ data: snapshot }, { data: participants }, { data: words }, { data: events }] = await Promise.all([
    supabase.from('session_lesson_snapshots').select('*').eq('session_id', id).single(),
    supabase.from('session_participants').select('*').eq('session_id', id).order('joined_at'),
    supabase.from('session_words').select('*').eq('session_id', id).order('created_at'),
    supabase.from('session_events').select('*').eq('session_id', id).order('created_at', { ascending: false }).limit(30),
  ])

  return (
    <HostSessionControl
      session={session}
      snapshot={snapshot}
      participants={participants ?? []}
      words={words ?? []}
      events={events ?? []}
    />
  )
}
