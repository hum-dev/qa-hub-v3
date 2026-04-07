'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, FolderKanban, Boxes, Bug,
  FileSpreadsheet, Users, ShieldCheck,
} from 'lucide-react'
import type { Role } from '@prisma/client'

const nav = [
  { href: '/dashboard', label: 'Dashboard',  icon: LayoutDashboard },
  { href: '/projects',  label: 'Projects',   icon: FolderKanban },
  { href: '/modules',   label: 'Modules',    icon: Boxes },
  { href: '/issues',    label: 'Issues',     icon: Bug },
  { href: '/templates', label: 'Templates',  icon: FileSpreadsheet },
]

const adminNav = [
  { href: '/admin', label: 'Admin', icon: Users },
]

export function Sidebar({ role }: { role: Role }) {
  const path = usePathname()

  return (
    <aside className="hidden md:flex w-56 flex-col border-r bg-card">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-4 border-b">
        <div className="h-7 w-7 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
          <ShieldCheck className="h-4 w-4 text-white" />
        </div>
        <span className="font-bold text-sm text-foreground tracking-tight">QA Hub</span>
      </div>

      <nav className="flex-1 p-3 space-y-0.5">
        {nav.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'sidebar-link',
              path.startsWith(href) && 'active',
            )}
          >
            <Icon className="h-4 w-4 flex-shrink-0" />
            {label}
          </Link>
        ))}

        {role === 'ADMIN' && (
          <>
            <div className="h-px bg-border my-2" />
            {adminNav.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={cn('sidebar-link', path.startsWith(href) && 'active')}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                {label}
              </Link>
            ))}
          </>
        )}
      </nav>

      <div className="p-3 border-t">
        <p className="text-xs text-muted-foreground px-3">
          Role: <span className="font-medium capitalize">{role.toLowerCase()}</span>
        </p>
      </div>
    </aside>
  )
}
