import {
  FileText, BookOpen, HelpCircle, BarChart3, MessagesSquare, Sparkles,
  Users, UsersRound, Share2, Puzzle, Brain, Layers, PenLine, ListChecks,
  Smile, CheckCircle2, type LucideIcon,
} from 'lucide-react'
import type { BlockType } from '@/types'

export const BLOCK_ICONS: Record<BlockType, LucideIcon> = {
  information:    FileText,
  vocabulary:     BookOpen,
  question:       HelpCircle,
  poll:           BarChart3,
  discussion:     MessagesSquare,
  icebreaker:     Sparkles,
  pair_work:      Users,
  group_work:     UsersRound,
  sharing:        Share2,
  word_challenge: Puzzle,
  reflection:     Brain,
  flashcards:     Layers,
  writing_task:   PenLine,
  quiz:           ListChecks,
  feedback:       Smile,
  completion:     CheckCircle2,
}

export function getBlockIcon(type: BlockType): LucideIcon {
  return BLOCK_ICONS[type] ?? FileText
}
