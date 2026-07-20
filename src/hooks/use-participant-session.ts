'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { SessionStateForParticipant, BroadcastEvent } from '@/types'

type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected'

export function useParticipantSession(sessionId: string) {
  const [state, setState] = useState<SessionStateForParticipant | null>(null)
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting')
  const [error, setError] = useState<string | null>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const channelRef = useRef<any>(null)
  const supabaseRef = useRef(createClient())

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/participant', { credentials: 'same-origin' })
      if (res.status === 401) {
        setError('Сессия истекла. Присоединитесь заново.')
        return
      }
      if (!res.ok) {
        const data = await res.json()
        setError(data.error ?? 'Ошибка загрузки')
        return
      }
      const data: SessionStateForParticipant = await res.json()
      setState(data)
      setError(null)
    } catch {
      setError('Ошибка соединения')
    }
  }, [])

  useEffect(() => {
    fetchState()

    const supabase = supabaseRef.current
    // Subscribe to broadcast events from the host (no auth required)
    const channel = supabase
      .channel(`session:${sessionId}`)
      .on('broadcast', { event: 'session_update' }, (payload) => {
        const event = payload.payload as BroadcastEvent
        if (event.type === 'GROUPS_UPDATED') {
          // Group membership needs a fresh fetch (it's not embedded in the
          // broadcast payload), so just re-pull full state from the server.
          fetchState()
          return
        }
        setState((prev) => {
          if (!prev) return prev
          switch (event.type) {
            case 'SESSION_STATUS':
              return {
                ...prev,
                session: {
                  ...prev.session,
                  status: event.status,
                  current_step_id: event.stepId ?? null,
                },
              }
            case 'STEP_CHANGED':
              return {
                ...prev,
                session: { ...prev.session, current_step_id: event.stepId },
                groupAssignment: null,
              }
            case 'WORD_ADDED':
              return {
                ...prev,
                words: [...prev.words, event.word],
              }
            default:
              return prev
          }
        })
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('connected')
          // Broadcasts aren't replayed to a channel that wasn't subscribed yet, so a
          // status/step change the host triggers while this handshake is still in
          // flight would otherwise be missed until the 30s heartbeat. Resync now.
          fetchState()
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('reconnecting')
        } else if (status === 'CLOSED') {
          setConnectionStatus('disconnected')
        }
      })

    channelRef.current = channel as any

    // Heartbeat: refresh state as a fallback in case a broadcast is missed
    // (e.g. sent in the narrow window right around a reconnect). 30s left too
    // long a stale window for a live classroom session, so poll more often.
    const heartbeat = setInterval(fetchState, 5_000)

    return () => {
      clearInterval(heartbeat)
      supabase.removeChannel(channel)
    }
  }, [sessionId, fetchState])

  const submitResponse = useCallback(async (stepId: string, response: Record<string, unknown>) => {
    const res = await fetch('/api/participant/response', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lesson_step_id: stepId, response }),
    })
    return res.ok
  }, [])

  const completeHomework = useCallback(async () => {
    const res = await fetch('/api/participant', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ homework_completed_at: new Date().toISOString() }),
    })
    if (res.ok) {
      setState((prev) => prev ? {
        ...prev,
        participant: { ...prev.participant, homework_completed_at: new Date().toISOString() },
      } : prev)
    }
    return res.ok
  }, [])

  const leaveSession = useCallback(async () => {
    await fetch('/api/participant', { method: 'DELETE' })
  }, [])

  return {
    state,
    connectionStatus,
    error,
    refresh: fetchState,
    submitResponse,
    completeHomework,
    leaveSession,
  }
}
