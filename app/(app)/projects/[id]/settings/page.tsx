'use client'
import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Loader2, UserPlus, X, ArrowLeft, Users, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'

type Role = 'ADMIN' | 'TESTER' | 'DEVELOPER'

interface User    { id: string; name: string; email: string; role: Role }
interface Project { id: string; name: string }

const roleColors: Record<Role, string> = {
  ADMIN:     'bg-purple-100 text-purple-700',
  TESTER:    'bg-blue-100   text-blue-700',
  DEVELOPER: 'bg-green-100  text-green-700',
}

export default function ProjectSettingsPage() {
  const { id }            = useParams<{ id: string }>()
  const { data: session, status } = useSession()
  const router            = useRouter()

  const [project,   setProject]   = useState<Project | null>(null)
  const [members,   setMembers]   = useState<User[]>([])
  const [allUsers,  setAllUsers]  = useState<User[]>([])
  const [search,    setSearch]    = useState('')
  const [loading,   setLoading]   = useState(true)
  const [assigning, setAssigning] = useState<string | null>(null)
  const [removing,  setRemoving]  = useState<string | null>(null)

  // Client-side admin guard
  useEffect(() => {
    if (status === 'authenticated' && session.user.role !== 'ADMIN') {
      router.replace(`/projects/${id}`)
    }
  }, [status, session, router, id])

  const loadProject = useCallback(async () => {
    const [projRes, usersRes] = await Promise.all([
      fetch(`/api/projects/${id}`),
      fetch('/api/users?limit=100'),
    ])
    const proj      = await projRes.json()
    const usersData = await usersRes.json()

    setProject({ id: proj.id, name: proj.name })
    setMembers(proj.projectUsers?.map((pu: { user: User }) => pu.user) ?? [])
    setAllUsers(usersData.data ?? [])
    setLoading(false)
  }, [id])

  useEffect(() => {
    if (status === 'authenticated') loadProject()
  }, [status, loadProject])

  async function assignUser(userId: string) {
    setAssigning(userId)
    const res = await fetch(`/api/projects/${id}/users`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ userId }),
    })
    if (res.ok) {
      const user = allUsers.find((u) => u.id === userId)
      if (user) setMembers((prev) => [...prev, user])
      toast.success('User added to project')
    } else {
      toast.error('Failed to add user')
    }
    setAssigning(null)
  }

  async function removeUser(userId: string) {
    setRemoving(userId)
    const res = await fetch(`/api/projects/${id}/users`, {
      method:  'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ userId }),
    })
    if (res.ok) {
      setMembers((prev) => prev.filter((u) => u.id !== userId))
      toast.success('User removed from project')
    } else {
      toast.error('Failed to remove user')
    }
    setRemoving(null)
  }

  // Show access-denied state while redirect is processing
  if (status === 'authenticated' && session.user.role !== 'ADMIN') {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3 text-muted-foreground">
        <ShieldAlert className="h-10 w-10 opacity-40" />
        <p className="font-medium">Admin access required</p>
      </div>
    )
  }

  if (loading || status === 'loading') return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  )

  const memberIds = new Set(members.map((u) => u.id))
  const available = allUsers.filter(
    (u) =>
      !memberIds.has(u.id) &&
      (!search ||
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase())),
  )

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Link href={`/projects/${id}`}
          className="h-8 w-8 rounded-lg hover:bg-accent flex items-center justify-center transition-colors">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <p className="text-xs text-muted-foreground">
            <Link href="/projects" className="hover:underline">Projects</Link> /{' '}
            <Link href={`/projects/${id}`} className="hover:underline">{project?.name}</Link> /
          </p>
          <h1 className="text-xl font-bold">Settings</h1>
        </div>
      </div>

      {/* Current members */}
      <div className="bg-card border rounded-xl overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-3 border-b bg-muted/30">
          <Users className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-semibold">Project Members</span>
          <span className="ml-auto text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
            {members.length}
          </span>
        </div>

        {members.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">No members yet</div>
        ) : (
          <ul>
            {members.map((user) => (
              <li key={user.id}
                className="flex items-center gap-3 px-5 py-3 border-b last:border-0 hover:bg-muted/20 transition-colors">
                <div className="h-8 w-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-xs font-semibold text-primary flex-shrink-0">
                  {user.name[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-none">{user.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">{user.email}</p>
                </div>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${roleColors[user.role]}`}>
                  {user.role}
                </span>
                <button
                  onClick={() => removeUser(user.id)}
                  disabled={removing === user.id}
                  className="h-7 w-7 rounded-lg hover:bg-red-50 hover:text-red-600 flex items-center justify-center transition-colors disabled:opacity-50 flex-shrink-0"
                  title="Remove from project"
                >
                  {removing === user.id
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : <X className="h-3.5 w-3.5" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Add members */}
      <div className="bg-card border rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b bg-muted/30">
          <div className="flex items-center gap-2 mb-3">
            <UserPlus className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Add Members</span>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="w-full rounded-lg border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        {available.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {search ? 'No users match your search' : 'All registered users are already members'}
          </div>
        ) : (
          <ul className="max-h-64 overflow-y-auto">
            {available.map((user) => (
              <li key={user.id}
                className="flex items-center gap-3 px-5 py-3 border-b last:border-0 hover:bg-muted/20 transition-colors">
                <div className="h-8 w-8 rounded-full bg-muted border flex items-center justify-center text-xs font-semibold flex-shrink-0">
                  {user.name[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-none">{user.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">{user.email}</p>
                </div>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${roleColors[user.role]}`}>
                  {user.role}
                </span>
                <button
                  onClick={() => assignUser(user.id)}
                  disabled={assigning === user.id}
                  className="flex items-center gap-1.5 text-xs font-medium text-primary hover:bg-primary/10 px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50 flex-shrink-0">
                  {assigning === user.id
                    ? <Loader2 className="h-3 w-3 animate-spin" />
                    : <UserPlus className="h-3 w-3" />}
                  Add
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
