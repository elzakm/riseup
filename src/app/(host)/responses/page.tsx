import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { MessageSquare } from 'lucide-react'
import { formatDateTime } from '@/lib/utils'

export default async function ResponsesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Get all sessions for this host
  const { data: sessions } = await supabase
    .from('sessions')
    .select('id, title, join_code')
    .eq('host_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20)

  const sessionIds = sessions?.map((s) => s.id) ?? []

  const [{ data: responses }, { data: participants }] = await Promise.all([
    supabase.from('participant_responses').select('*').in('session_id', sessionIds).order('submitted_at', { ascending: false }).limit(100),
    supabase.from('session_participants').select('id, display_name, session_id').in('session_id', sessionIds),
  ])

  const participantById = Object.fromEntries((participants ?? []).map((p) => [p.id, p]))
  const sessionById = Object.fromEntries((sessions ?? []).map((s) => [s.id, s]))

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Ответы</h1>
        <p className="text-gray-500 text-sm mt-1">Последние {responses?.length ?? 0} ответов</p>
      </div>

      {!responses?.length ? (
        <div className="border rounded-xl p-10 text-center bg-white">
          <MessageSquare className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">Нет ответов</p>
        </div>
      ) : (
        <div className="space-y-3">
          {responses.map((r) => {
            const participant = participantById[r.participant_id]
            const session = sessionById[r.session_id]
            return (
              <Card key={r.id}>
                <CardContent className="py-3 text-sm">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-gray-900">{participant?.display_name ?? '—'}</span>
                    {session && (
                      <Badge variant="secondary" className="text-xs">
                        <Link href={`/history/${session.id}`}>{session.title ?? session.join_code}</Link>
                      </Badge>
                    )}
                    <span className="text-gray-300 text-xs ml-auto">{formatDateTime(r.submitted_at)}</span>
                  </div>
                  <p className="text-gray-600 break-words">{formatResponse(r.response as any)}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

function formatResponse(r: Record<string, unknown>): string {
  if (r.text) return r.text as string
  if (r.selected) return `Выбрано: ${r.selected}`
  if (r.completed) return 'Выполнено'
  return JSON.stringify(r)
}
