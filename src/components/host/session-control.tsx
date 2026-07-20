'use client'
import { useState, useEffect, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Session, SessionParticipant, SessionWord, SessionEvent, LessonStepSnapshotData, GroupSetWithGroups } from '@/types'
import { normalizeBlockType } from '@/types'
import {
  openLobby, startLiveSession, changeCurrentStep,
  endLiveSession, completeSession, addSessionWord,
} from '@/app/actions/sessions'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/use-toast'
import {
  Users, ChevronLeft, ChevronRight, Play, Square, CheckCircle,
  Plus, Copy, ArrowLeft, Wifi, WifiOff,
} from 'lucide-react'
import { sessionStatusLabel, appUrl, formatDateTime } from '@/lib/utils'
import { PairGroupPanel } from '@/components/host/pair-group-panel'

interface Props {
  session: Session
  snapshot: any
  participants: SessionParticipant[]
  words: SessionWord[]
  events: SessionEvent[]
  initialGroupSets: GroupSetWithGroups[]
}

export function HostSessionControl({ session: initialSession, snapshot, participants: initialParticipants, words: initialWords, initialGroupSets }: Props) {
  const router = useRouter()
  const { toast } = useToast()
  const [session, setSession] = useState(initialSession)
  const [participants, setParticipants] = useState(initialParticipants)
  const [words, setWords] = useState(initialWords)
  const [groupSets, setGroupSets] = useState<Record<string, GroupSetWithGroups>>(
    Object.fromEntries(initialGroupSets.map((gs) => [gs.lessonStepId, gs])),
  )
  const [isPending, startTransition] = useTransition()
  const [addWordOpen, setAddWordOpen] = useState(false)
  const [connected, setConnected] = useState(true)

  // router.refresh() (called after the host's own actions, see run() below) re-fetches
  // these as new props but does not remount this component, so useState's initial
  // value is never revisited on its own — resync local state whenever it happens.
  useEffect(() => { setSession(initialSession) }, [initialSession])
  useEffect(() => { setParticipants(initialParticipants) }, [initialParticipants])
  useEffect(() => { setWords(initialWords) }, [initialWords])
  useEffect(() => {
    setGroupSets(Object.fromEntries(initialGroupSets.map((gs) => [gs.lessonStepId, gs])))
  }, [initialGroupSets])

  const lessonData = snapshot?.lesson_snapshot?.lesson
  const liveSteps: LessonStepSnapshotData[] = (lessonData?.steps ?? [])
    .filter((s: any) => s.phase === 'live')
    .sort((a: any, b: any) => a.position - b.position)

  const currentIdx = liveSteps.findIndex((s) => s.id === session.current_step_id)
  const currentStep = currentIdx >= 0 ? liveSteps[currentIdx] : null
  const canGoBack = currentIdx > 0
  const canGoNext = currentIdx < liveSteps.length - 1
  const currentStepType = currentStep ? normalizeBlockType(currentStep.type) : null
  const isGroupBlock = currentStepType === 'pair_work' || currentStepType === 'group_work'

  // Real-time subscription for host to see participant joins and session updates
  useEffect(() => {
    const supabase = createClient()

    const sessionChannel = supabase
      .channel(`host_session_${session.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'session_participants',
        filter: `session_id=eq.${session.id}`,
      }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setParticipants((prev) => [...prev, payload.new as SessionParticipant])
        } else if (payload.eventType === 'UPDATE') {
          setParticipants((prev) => prev.map((p) => p.id === payload.new.id ? payload.new as SessionParticipant : p))
        }
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'session_words',
        filter: `session_id=eq.${session.id}`,
      }, (payload) => {
        setWords((prev) => [...prev, payload.new as SessionWord])
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'sessions',
        filter: `id=eq.${session.id}`,
      }, (payload) => {
        setSession((prev) => ({ ...prev, ...payload.new }))
      })
      .subscribe((status) => {
        setConnected(status === 'SUBSCRIBED')
      })

    return () => { supabase.removeChannel(sessionChannel) }
  }, [session.id])

  function run(action: () => Promise<{ error?: string } | { success: boolean; error?: string }>) {
    startTransition(async () => {
      const res = await action()
      if (res && 'error' in res && res.error) {
        toast({ title: 'Ошибка', description: res.error, variant: 'destructive' })
      } else {
        router.refresh()
      }
    })
  }

  function copyCode() {
    navigator.clipboard.writeText(session.join_code)
    toast({ title: 'Код скопирован', description: session.join_code })
  }

  function copyLink() {
    navigator.clipboard.writeText(appUrl(`/join/${session.join_code}`))
    toast({ title: 'Ссылка скопирована' })
  }

  const joinUrl = appUrl(`/join/${session.join_code}`)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-white border-b px-6 h-14 flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/sessions"><ArrowLeft className="w-4 h-4" /></Link>
        </Button>
        <div className="flex-1">
          <span className="font-semibold text-gray-900">{session.title ?? 'Сессия'}</span>
        </div>
        <ConnectionStatus connected={connected} />
        <Badge variant={session.status === 'live' ? 'default' : session.status === 'homework' ? 'warning' : 'outline'}>
          {sessionStatusLabel(session.status)}
        </Badge>
      </header>

      <div className="p-6 lg:p-8 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left col: session info + controls */}
        <div className="lg:col-span-2 space-y-4">
          {/* Join code */}
          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-gray-500">Код сессии</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={copyCode}>
                    <Copy className="w-3.5 h-3.5" /> Код
                  </Button>
                  <Button variant="outline" size="sm" onClick={copyLink}>
                    <Copy className="w-3.5 h-3.5" /> Ссылка
                  </Button>
                </div>
              </div>
              <div className="text-4xl font-mono font-bold tracking-[0.3em] text-indigo-700 mb-1">
                {session.join_code}
              </div>
              <p className="text-xs text-gray-400 truncate">{joinUrl}</p>
            </CardContent>
          </Card>

          {/* Status controls */}
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Управление сессией</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {session.status === 'scheduled' && (
                <Button className="w-full" onClick={() => run(() => openLobby(session.id))} disabled={isPending}>
                  <Play className="w-4 h-4" /> Открыть лобби
                </Button>
              )}
              {session.status === 'lobby' && (
                <Button className="w-full" onClick={() => run(() => startLiveSession(session.id))} disabled={isPending}>
                  <Play className="w-4 h-4" /> Начать живую сессию
                </Button>
              )}
              {session.status === 'live' && (
                <>
                  {/* Step navigation */}
                  {liveSteps.length > 0 && (
                    <div className="bg-indigo-50 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-indigo-800">
                          Текущий блок ({currentIdx + 1} / {liveSteps.length})
                        </span>
                      </div>
                      {currentStep && (
                        <div>
                          <p className="font-semibold text-gray-900">{currentStep.title || '(без названия)'}</p>
                          {currentStep.instructions && (
                            <p className="text-sm text-gray-500 mt-1">{currentStep.instructions}</p>
                          )}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          className="flex-1"
                          disabled={!canGoBack || isPending}
                          onClick={() => run(() => changeCurrentStep(session.id, liveSteps[currentIdx - 1]!.id))}
                        >
                          <ChevronLeft className="w-4 h-4" /> Назад
                        </Button>
                        <Button
                          className="flex-1"
                          disabled={!canGoNext || isPending}
                          onClick={() => run(() => changeCurrentStep(session.id, liveSteps[currentIdx + 1]!.id))}
                        >
                          Вперёд <ChevronRight className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  )}

                  <Button variant="outline" className="w-full" onClick={() => setAddWordOpen(true)}>
                    <Plus className="w-4 h-4" /> Добавить слово
                  </Button>

                  <Button
                    variant="destructive"
                    className="w-full"
                    disabled={isPending}
                    onClick={() => {
                      if (confirm('Завершить живую сессию? Откроется домашняя работа для участников.')) {
                        run(() => endLiveSession(session.id))
                      }
                    }}
                  >
                    <Square className="w-4 h-4" /> Завершить живую сессию
                  </Button>
                </>
              )}
              {session.status === 'homework' && (
                <Button
                  className="w-full"
                  onClick={() => {
                    if (confirm('Завершить сессию полностью?')) run(() => completeSession(session.id))
                  }}
                  disabled={isPending}
                >
                  <CheckCircle className="w-4 h-4" /> Завершить сессию
                </Button>
              )}
              {session.status === 'completed' && (
                <div className="text-center py-4 text-gray-400">
                  <CheckCircle className="w-10 h-10 mx-auto mb-2 text-green-500" />
                  <p className="font-medium text-gray-700">Сессия завершена</p>
                  {session.completed_at && <p className="text-xs">{formatDateTime(session.completed_at)}</p>}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Words added */}
          {words.length > 0 && (
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Слова ({words.length})</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {words.map((w) => (
                    <div key={w.id} className="flex items-start gap-3 text-sm">
                      <span className="font-medium text-gray-900">{w.term}</span>
                      {w.translation && <span className="text-gray-400">— {w.translation}</span>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right col: participants */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-4 h-4" />
                Участники ({participants.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {participants.length === 0 ? (
                <p className="text-sm text-gray-400">Никто ещё не присоединился</p>
              ) : (
                <ul className="space-y-2">
                  {participants.map((p) => (
                    <li key={p.id} className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full shrink-0 ${p.connection_status === 'active' ? 'bg-green-500' : 'bg-gray-300'}`} />
                      <span className="text-sm text-gray-800 truncate">{p.display_name}</span>
                      {p.homework_completed_at && (
                        <CheckCircle className="w-3.5 h-3.5 text-green-500 ml-auto shrink-0" />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Pair/Group Work live control */}
          {session.status === 'live' && currentStep && isGroupBlock && (
            <PairGroupPanel
              sessionId={session.id}
              step={currentStep}
              participants={participants}
              groupSet={groupSets[currentStep.id] ?? null}
              onGroupSetChange={(gs) => setGroupSets((prev) => ({ ...prev, [gs.lessonStepId]: gs }))}
            />
          )}

          {/* All live steps */}
          {liveSteps.length > 0 && session.status === 'live' && (
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Блоки живой сессии</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-1">
                  {liveSteps.map((s, i) => (
                    <li key={s.id}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer text-sm transition-colors ${
                        s.id === session.current_step_id ? 'bg-indigo-50 text-indigo-800 font-medium' : 'text-gray-600 hover:bg-gray-50'
                      }`}
                      onClick={() => run(() => changeCurrentStep(session.id, s.id))}
                    >
                      <span className="text-xs text-gray-400 w-5 shrink-0">{i + 1}</span>
                      <span className="truncate">{s.title || '(блок)'}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Add word dialog */}
      {addWordOpen && (
        <AddWordDialog
          sessionId={session.id}
          onClose={() => setAddWordOpen(false)}
          onAdded={(word) => {
            setWords((prev) => [...prev, word as any])
            setAddWordOpen(false)
          }}
        />
      )}
    </div>
  )
}

function ConnectionStatus({ connected }: { connected: boolean }) {
  return (
    <span className={`flex items-center gap-1 text-xs ${connected ? 'text-green-600' : 'text-red-500'}`}>
      {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
      {connected ? 'Подключено' : 'Нет соединения'}
    </span>
  )
}

function AddWordDialog({ sessionId, onClose, onAdded }: {
  sessionId: string
  onClose: () => void
  onAdded: (word: unknown) => void
}) {
  const { toast } = useToast()
  const [pending, setPending] = useState(false)
  const [form, setForm] = useState({ term: '', translation: '', example: '' })

  async function handleAdd() {
    if (!form.term.trim()) return
    setPending(true)
    const res = await addSessionWord(sessionId, form)
    setPending(false)
    if (res.error) {
      toast({ title: 'Ошибка', description: res.error, variant: 'destructive' })
      return
    }
    onAdded(res.word)
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Добавить слово</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Слово / фраза *</Label>
            <Input value={form.term} onChange={(e) => setForm((f) => ({ ...f, term: e.target.value }))} placeholder="journey" />
          </div>
          <div className="space-y-1.5">
            <Label>Перевод</Label>
            <Input value={form.translation} onChange={(e) => setForm((f) => ({ ...f, translation: e.target.value }))} placeholder="путешествие" />
          </div>
          <div className="space-y-1.5">
            <Label>Пример</Label>
            <Input value={form.example} onChange={(e) => setForm((f) => ({ ...f, example: e.target.value }))} placeholder="It was a long journey." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Отмена</Button>
          <Button onClick={handleAdd} disabled={pending || !form.term.trim()}>Добавить</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
