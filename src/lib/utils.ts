import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Generate a human-readable join code. Excludes visually ambiguous chars (0/O, 1/I/L).
export function generateJoinCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length }, () =>
    chars[Math.floor(Math.random() * chars.length)],
  ).join('')
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'только что'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} мин. назад`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ч. назад`
  return formatDate(iso)
}

export function sessionStatusLabel(status: string): string {
  const map: Record<string, string> = {
    scheduled: 'Запланирована',
    lobby:     'Лобби открыто',
    live:      'Идёт сейчас',
    homework:  'Домашняя работа',
    completed: 'Завершена',
    cancelled: 'Отменена',
  }
  return map[status] ?? status
}

export function lessonStatusLabel(status: string): string {
  const map: Record<string, string> = {
    draft:     'Черновик',
    published: 'Опубликован',
    archived:  'В архиве',
  }
  return map[status] ?? status
}

export function phaseLabel(phase: string): string {
  const map: Record<string, string> = {
    prepare:  'Подготовка',
    live:     'Живая сессия',
    homework: 'Домашняя работа',
  }
  return map[phase] ?? phase
}

// Safely append application URL
export function appUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
}
