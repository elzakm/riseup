import { z } from 'zod'
import { BLOCK_TYPES } from '@/types'

// ── Lesson ────────────────────────────────────────────────────
export const createLessonSchema = z.object({
  title: z
    .string()
    .min(2, 'Минимум 2 символа')
    .max(120, 'Максимум 120 символов'),
  description: z.string().max(500, 'Максимум 500 символов').optional(),
  language: z.string().min(2).max(10).default('en'),
  level: z.string().max(20).optional(),
})

export const updateLessonSchema = createLessonSchema.partial()

export const lessonStatusSchema = z.enum(['draft', 'published', 'archived'])

// ── Lesson step ───────────────────────────────────────────────
export const upsertStepSchema = z.object({
  id: z.string().uuid().optional(),
  lesson_id: z.string().uuid(),
  phase: z.enum(['prepare', 'live', 'homework']),
  type: z.enum(BLOCK_TYPES),
  title: z.string().max(200).default(''),
  instructions: z.string().max(2000).default(''),
  content: z.record(z.unknown()).default({}),
  position: z.number().int().min(0).default(0),
  is_required: z.boolean().default(false),
})

export const reorderStepsSchema = z.object({
  lesson_id: z.string().uuid(),
  phase: z.enum(['prepare', 'live', 'homework']),
  // Array of { id, position } pairs — only the positions change
  updates: z.array(z.object({ id: z.string().uuid(), position: z.number().int().min(0) })),
})

// ── Session ───────────────────────────────────────────────────
export const createSessionSchema = z.object({
  lesson_id: z.string().uuid(),
  title: z.string().max(200).optional(),
})

export const sessionStatusSchema = z.enum([
  'scheduled', 'lobby', 'live', 'homework', 'completed', 'cancelled',
])

// ── Participant join ──────────────────────────────────────────
export const joinSessionSchema = z.object({
  join_code: z
    .string()
    .min(4, 'Неверный код')
    .max(10, 'Неверный код')
    .toUpperCase(),
  display_name: z
    .string()
    .min(2, 'Минимум 2 символа')
    .max(50, 'Максимум 50 символов')
    .trim(),
})

// ── Participant response ──────────────────────────────────────
export const submitResponseSchema = z.object({
  lesson_step_id: z.string().uuid(),
  response: z.record(z.unknown()),
})

// ── Random pair/group assignment ──────────────────────────────
export const generateGroupAssignmentSchema = z.object({
  sessionId: z.string().uuid(),
  lessonStepId: z.string().uuid(),
  assignmentType: z.enum(['pair_work', 'group_work']),
  targetGroupSize: z.number().int().min(2).max(10).optional(),
})

// ── Session word ──────────────────────────────────────────────
export const addWordSchema = z.object({
  term: z.string().min(1).max(100),
  translation: z.string().max(200).optional(),
  example: z.string().max(500).optional(),
  notes: z.string().max(500).optional(),
})

// ── Auth ──────────────────────────────────────────────────────
export const loginSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(6, 'Минимум 6 символов'),
})

export const registerSchema = z.object({
  display_name: z.string().min(2, 'Минимум 2 символа').max(60),
  email: z.string().email('Некорректный email'),
  password: z.string().min(8, 'Минимум 8 символов'),
})
