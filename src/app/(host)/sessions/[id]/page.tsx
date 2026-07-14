import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { HostSessionControl } from '@/components/host/session-control'
import type { GroupSetWithGroups } from '@/types'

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

  const [{ data: snapshot }, { data: participants }, { data: words }, { data: events }, { data: groupSetRows }] = await Promise.all([
    supabase.from('session_lesson_snapshots').select('*').eq('session_id', id).single(),
    supabase.from('session_participants').select('*').eq('session_id', id).order('joined_at'),
    supabase.from('session_words').select('*').eq('session_id', id).order('created_at'),
    supabase.from('session_events').select('*').eq('session_id', id).order('created_at', { ascending: false }).limit(30),
    supabase
      .from('session_group_sets')
      .select('id, session_id, lesson_step_id, assignment_type, target_group_size, version_number, is_active, created_at, session_groups(id, label, position, session_group_members(participant_id, session_participants(display_name)))')
      .eq('session_id', id)
      .eq('is_active', true),
  ])

  const initialGroupSets: GroupSetWithGroups[] = ((groupSetRows ?? []) as any[]).map((gs) => ({
    id: gs.id,
    sessionId: gs.session_id,
    lessonStepId: gs.lesson_step_id,
    assignmentType: gs.assignment_type,
    targetGroupSize: gs.target_group_size,
    versionNumber: gs.version_number,
    isActive: gs.is_active,
    createdAt: gs.created_at,
    groups: (gs.session_groups ?? [])
      .sort((a: any, b: any) => a.position - b.position)
      .map((g: any) => ({
        id: g.id,
        label: g.label,
        position: g.position,
        members: (g.session_group_members ?? []).map((m: any) => ({
          participantId: m.participant_id,
          displayName: m.session_participants?.display_name ?? '',
        })),
      })),
  }))

  return (
    <HostSessionControl
      session={session}
      snapshot={snapshot}
      participants={participants ?? []}
      words={words ?? []}
      events={events ?? []}
      initialGroupSets={initialGroupSets}
    />
  )
}
