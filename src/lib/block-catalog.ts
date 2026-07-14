// Default editable content templates inserted when a host adds a new block
// from the visual block picker. Field names here are the canonical schema —
// see ContentEditor components under src/components/host/block-editors/ and
// the read-side renderers in src/components/participant/session-view.tsx,
// which also fall back to a couple of legacy field names (body/topic) so
// blocks created before this rework keep rendering correctly.
import { BLOCK_TYPE_LABELS, type BlockType } from '@/types'

export function getDefaultBlockTitle(type: BlockType): string {
  return BLOCK_TYPE_LABELS[type]
}

export function getDefaultBlockContent(type: BlockType): Record<string, unknown> {
  switch (type) {
    case 'information':
      return { text: 'Добавьте краткое объяснение темы или инструкцию для участников.' }
    case 'vocabulary':
      return { words: [{ term: '', translation: '', example: '' }] }
    case 'question':
      return { question: '', sentenceStarters: [] }
    case 'poll':
      return {
        question: '',
        options: ['Option 1', 'Option 2', 'Option 3'],
        allowMultiple: false,
        showResultsToParticipants: true,
      }
    case 'discussion':
      return { prompt: '', sentenceStarters: [], timerMinutes: 5 }
    case 'icebreaker':
      return { task: '', sentenceStarters: [], timerMinutes: 3 }
    case 'pair_work':
      return { task: '', roles: [], sentenceStarters: [], timerMinutes: 5, randomizePairsEnabled: true }
    case 'group_work':
      return { task: '', groupSize: 4, sentenceStarters: [], timerMinutes: 8, randomizeGroupsEnabled: true }
    case 'sharing':
      return { prompt: '', sentenceStarters: [] }
    case 'word_challenge':
      return { targetWords: [], task: '', sentenceStarters: [] }
    case 'reflection':
      return { prompts: [''] }
    case 'flashcards':
      return { cards: [{ front: '', back: '', example: '' }] }
    case 'writing_task':
      return { prompt: '', sentenceStarters: [], minSentences: 5 }
    case 'quiz':
      return { questions: [{ question: '', options: ['', ''], correctAnswer: 0, explanation: '' }] }
    case 'feedback':
      return { ratingQuestion: 'Как прошла встреча?', openQuestion: '', options: ['😞', '😐', '🙂', '😄'] }
    case 'completion':
      return { buttonText: 'Выполнено', completionMessage: 'Отличная работа! До следующей встречи.' }
    default:
      return {}
  }
}
