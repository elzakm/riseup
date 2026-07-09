'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, BookOpen, PlayCircle, History,
  MessageSquare, LogOut, Menu, X,
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

const NAV = [
  { href: '/dashboard', label: 'Главная',        icon: LayoutDashboard },
  { href: '/lessons',   label: 'Уроки',           icon: BookOpen },
  { href: '/sessions',  label: 'Сессии',          icon: PlayCircle },
  { href: '/history',   label: 'История',         icon: History },
  { href: '/responses', label: 'Ответы',          icon: MessageSquare },
]

export function HostSidebar({ displayName, userId }: { displayName: string; userId: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const SidebarContent = () => (
    <>
      {/* Logo */}
      <div className="px-5 py-5 border-b">
        <Link href="/dashboard" className="font-bold text-lg bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
          RiseUp
        </Link>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
              pathname.startsWith(href) && href !== '/dashboard'
                ? 'bg-indigo-50 text-indigo-700'
                : pathname === href && href === '/dashboard'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
            )}
          >
            <Icon className="w-5 h-5 shrink-0" />
            {label}
          </Link>
        ))}
      </nav>

      {/* User + logout */}
      <div className="px-3 pb-4 border-t pt-4">
        <div className="px-3 py-2 text-xs text-gray-500 truncate mb-1">{displayName}</div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 w-full transition-colors"
        >
          <LogOut className="w-5 h-5 shrink-0" />
          Выйти
        </button>
      </div>
    </>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-56 shrink-0 bg-white border-r min-h-screen sticky top-0">
        <SidebarContent />
      </aside>

      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-white border-b px-4 h-14 flex items-center justify-between">
        <Link href="/dashboard" className="font-bold text-lg bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
          RiseUp
        </Link>
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)}>
          <Menu className="w-5 h-5" />
        </Button>
      </div>

      {/* Mobile overlay menu */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="bg-black/40 flex-1" onClick={() => setOpen(false)} />
          <div className="w-64 bg-white flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <span className="font-bold text-lg text-indigo-600">RiseUp</span>
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Mobile content spacer */}
      <div className="lg:hidden h-14 w-full" />
    </>
  )
}
