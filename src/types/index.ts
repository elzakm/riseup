import type { Database } from './database'

// ── Row aliases ───────────────────────────────────────────────
export type Profile             = Database['public']['Tables']['profiles']['Row']
export type Lesson              = Database['public']['Tables']['lessons']['Row']
export type LessonStep          = Database['public']['Tables']['lesson_steps']['Row']
export type LessonVersion       = Database['public']['Tables']['lesson_versions']['Row']
export type Session             = Database['public']['Tables']['sessions']['Row']
export type SessionSnapshot     = Database['public']['Tables']['session_lesson_snapshots']['Row']
export type SessionParticipant  = Database['public']['Tables']['session_participants']['Row']
export type ParticipantResponse = Database['public']['Tables']['participant_responses']['Row']
export type ParticipantProgress = Database['public']['Tables']['participant_progress']['Row']
export type SessionWord         = Database['public']['Tables']['session_words']['Row']
export type SessionEvent        = Database['public']['Tables']['session_events']['Row']

// ── Domain enums ──────────────────────────────────────────────
export type LessonStatus  = 'draft' | 'published' | 'archived'
export type SessionStatus = 'scheduled' | 'lobby' | 'live' | 'homework' | 'completed' | 'cancelled'
export type StepPhase     = 'prepare' | 'live' | 'homework'
export type ProgressStatus = 'not_started' | 'viewed' | 'completed'

// All supported block types
export const BLOCK_TYPES = [
  'information',
  'vocabulary',
  'question',
  'poll',
  'discussion',
  'pair_task',
  'group_task',
  'sharing',
  'word_challenge',
  'reflection',
  'flashcards',
  'writing_task',
  'quiz',
  'feedback',
  'completion',
] as const
export type BlockType = typeof BLOCK_TYPES[number]

export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  information:    'Текст / Информация',
  vocabulary:     'Словарный запас',
  question:       'Вопрос для обсуждения',
  poll:           'Опрос',
  discussion:     'Дискуссия',
  pair_task:      'Задание в парах',
  group_task:     'Групповое задание',
  sharing:        'Делимся',
  word_challenge: 'Слово-вызов',
  reflection:     'Рефлексия',
  flashcards:     'Карточки',
  writing_task:   'Письменное задание',
  quiz:           'Квиз',
  feedback:       'Обратная связь',
  completion:     'Завершение',
}

// Block content shapes (validated by Zod on server + client)
export interface VocabWord {
  term: string
  translation: string
  example?: string
}

export interface QuizQuestion {
  question: string
  options: string[]
  correct: number
}

// ── Participant session token (stored in httpOnly cookie) ─────
export interface ParticipantClaims {
  participantId: string
  sessionId: string
  exp: number
}

// ── Realtime broadcast payloads ───────────────────────────────
export type BroadcastEvent =
  | { type: 'SESSION_STATUS'; status: SessionStatus; stepId?: string | null }
  | { type: 'STEP_CHANGED'; stepId: string | null }
  | { type: 'WORD_ADDED'; word: Pick<SessionWord, 'id' | 'term' | 'translation' | 'example'> }
  | { type: 'PARTICIPANT_JOINED'; displayName: string; count: number }
  | { type: 'PARTICIPANT_DISCONNECTED'; count: number }

// ── API response shapes ───────────────────────────────────────
export interface ApiError {
  error: string
  details?: string
}

export interface JoinSessionResponse {
  participantId: string
  sessionId: string
  sessionTitle: string | null
}

export interface SessionStateForParticipant {
  session: Pick<Session, 'id' | 'status' | 'current_step_id' | 'title' | 'join_code'>
  participant: Pick<SessionParticipant, 'id' | 'display_name' | 'prepare_completed_at' | 'homework_completed_at'>
  snapshot: { lesson: LessonSnapshotData } | null
  words: Pick<SessionWord, 'id' | 'term' | 'translation' | 'example'>[]
}

// ── Lesson snapshot stored in session_lesson_snapshots ────────
export interface LessonSnapshotData {
  id: string
  title: string
  description: string | null
  language: string
  level: string | null
  steps: LessonStepSnapshotData[]
}

export interface LessonStepSnapshotData {
  id: string
  phase: StepPhase
  type: string
  title: string
  instructions: string
  content: Record<string, unknown>
  position: number
  is_required: boolean
}

// ── Extended types with joins ─────────────────────────────────
export interface LessonWithStepCount extends Lesson {
  step_count: number
}

export interface SessionWithLesson extends Session {
  lesson: Pick<Lesson, 'title' | 'language' | 'level'> | null
  participant_count: number
}

export interface SessionWithDetails extends Session {
  lesson: Lesson | null
  snapshot: LessonSnapshotData | null
  participants: SessionParticipant[]
  words: SessionWord[]
  events: SessionEvent[]
}
