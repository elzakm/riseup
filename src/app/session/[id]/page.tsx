import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { verifyParticipantToken, COOKIE_NAME } from '@/lib/participant-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { ParticipantSessionView } from '@/components/participant/session-view'

interface Props { params: Promise<{ id: string }> }

export default async function ParticipantSessionPage({ params }: Props) {
  const { id } = await params
  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value

  if (!token) redirect(`/join`)

  const claims = await verifyParticipantToken(token)
  if (!claims || claims.sessionId !== id) redirect(`/join`)

  const admin = createAdminClient()
  const { data: session } = await admin
    .from('sessions')
    .select('id, status, current_step_id, title, join_code')
    .eq('id', id)
    .single()

  if (!session) redirect('/join')

  return <ParticipantSessionView sessionId={id} />
}
