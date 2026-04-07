'use client'
import { useEffect, useState, useCallback } from 'react'
import { Loader2, Shield, RefreshCw, Plus, X, ChevronDown, ChevronRight, FolderKanban, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'
import type { Role } from '@/types'

interface User {
  id: string; name: string; email: string; role: Role; createdAt: string
}
interface Project { id: string; name: string; description: string | null }

const roleColors: Record<Role, string> = {
  ADMIN:     'bg-purple-100 text-purple-800',
  TESTER:    'bg-blue-100   text-blue-800',
  DEVELOPER: 'bg-green-100  text-green-800',
}
const ROLES: Role[] = ['ADMIN', 'TESTER', 'DEVELOPER']

export default function AdminPage() {
  const [users,       setUsers]       = useState<User[]>([])
  const [allProjects, setAllProjects] = useState<Project[]>([])
  const [loading,     setLoading]     = useState(true)
  const [updating,    setUpdating]    = useState<string | null>(null)

  // Create user form
  const [showCreate, setShowCreate] = useState(false)
  const [creating,   setCreating]   = useState(false)
  const [newUser, setNewUser] = useState({ name: '', email: '', role: 'TESTER' as Role, projectId: '' })

  // Expanded user row (for project assignment)
  const [expandedId,       setExpandedId]       = useState<string | null>(null)
  const [userProjects,     setUserProjects]      = useState<Record<string, Project[]>>({})
  const [loadingProjects,  setLoadingProjects]   = useState<string | null>(null)
  const [assigningProject, setAssigningProject]  = useState(false)
  const [projectToAssign,  setProjectToAssign]   = useState('')

  const loadUsers = useCallback(async () => {
    setLoading(true)
    const res  = await fetch('/api/users?limit=100')
    const data = await res.json()
    setUsers(data.data ?? [])
    setLoading(false)
  }, [])

  const loadProjects = useCallback(async () => {
    const res  = await fetch('/api/projects?limit=100')
    const data = await res.json()
    setAllProjects(data.data ?? [])
  }, [])

  useEffect(() => {
    loadUsers()
    loadProjects()
  }, [loadUsers, loadProjects])

  // ── Create user ────────────────────────────────────────────────────────────
  async function createUser(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    const res = await fetch('/api/admin/users', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        name:      newUser.name,
        email:     newUser.email,
        role:      newUser.role,
        projectId: newUser.projectId || undefined,
      }),
    })
    if (res.ok) {
      const created = await res.json()
      setUsers((prev) => [created, ...prev].sort((a, b) => a.name.localeCompare(b.name)))
      setNewUser({ name: '', email: '', role: 'TESTER', projectId: '' })
      setShowCreate(false)
      toast.success(`User ${created.name} created`)
    } else {
      const err = await res.json()
      toast.error(err.error ?? 'Failed to create user')
    }
    setCreating(false)
  }

  // ── Change role ────────────────────────────────────────────────────────────
  async function changeRole(userId: string, role: Role) {
    setUpdating(userId)
    const res = await fetch(`/api/admin/users/${userId}`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ role }),
    })
    if (res.ok) {
      setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, role } : u))
      toast.success(`Role updated to ${role}`)
    } else {
      const err = await res.json()
      toast.error(err.error ?? 'Failed to update role')
      loadUsers()
    }
    setUpdating(null)
  }

  // ── Expand user row & load their projects ──────────────────────────────────
  async function toggleExpand(userId: string) {
    if (expandedId === userId) { setExpandedId(null); return }
    setExpandedId(userId)
    if (userProjects[userId]) return // already loaded
    setLoadingProjects(userId)
    const res  = await fetch(`/api/admin/users/${userId}/projects`)
    const data = await res.json()
    setUserProjects((prev) => ({ ...prev, [userId]: data ?? [] }))
    setLoadingProjects(null)
  }

  // ── Assign user to project ─────────────────────────────────────────────────
  async function assignProject(userId: string) {
    if (!projectToAssign) return
    setAssigningProject(true)
    const res = await fetch(`/api/admin/users/${userId}/projects`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ projectId: projectToAssign }),
    })
    if (res.ok) {
      const proj = allProjects.find((p) => p.id === projectToAssign)
      if (proj) {
        setUserProjects((prev) => ({
          ...prev,
          [userId]: [...(prev[userId] ?? []), proj],
        }))
      }
      setProjectToAssign('')
      toast.success('User assigned to project')
    } else {
      toast.error('Failed to assign project')
    }
    setAssigningProject(false)
  }

  // ── Remove from project ────────────────────────────────────────────────────
  async function removeFromProject(userId: string, projectId: string) {
    const res = await fetch(`/api/admin/users/${userId}/projects`, {
      method:  'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ projectId }),
    })
    if (res.ok) {
      setUserProjects((prev) => ({
        ...prev,
        [userId]: (prev[userId] ?? []).filter((p) => p.id !== projectId),
      }))
      toast.success('Removed from project')
    } else {
      toast.error('Failed to remove')
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-purple-100 flex items-center justify-center">
            <Shield className="h-5 w-5 text-purple-700" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Admin</h1>
            <p className="text-sm text-muted-foreground">{users.length} registered users</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={loadUsers} disabled={loading}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground border rounded-lg px-3 py-1.5 hover:bg-accent transition-colors disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button onClick={() => setShowCreate((s) => !s)}
            className="flex items-center gap-1.5 text-sm bg-primary text-white rounded-lg px-3 py-1.5 hover:bg-primary/90 transition-colors">
            <Plus className="h-4 w-4" />
            Add User
          </button>
        </div>
      </div>

      {/* Create user form */}
      {showCreate && (
        <form onSubmit={createUser} className="bg-card border rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-primary" /> New User
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1">Full Name *</label>
              <input required value={newUser.name}
                onChange={(e) => setNewUser((u) => ({ ...u, name: e.target.value }))}
                placeholder="e.g. Jane Smith"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1">Email Address *</label>
              <input required type="email" value={newUser.email}
                onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
                placeholder="jane@company.com"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1">Role *</label>
              <select value={newUser.role}
                onChange={(e) => setNewUser((u) => ({ ...u, role: e.target.value as Role }))}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white">
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1">Assign to Project (optional)</label>
              <select value={newUser.projectId}
                onChange={(e) => setNewUser((u) => ({ ...u, projectId: e.target.value }))}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white">
                <option value="">— no project yet —</option>
                {allProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={creating}
              className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition-colors">
              {creating && <Loader2 className="h-3 w-3 animate-spin" />}
              Create User
            </button>
            <button type="button" onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium hover:bg-accent transition-colors">
              Cancel
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            The user will log in with this email via the login page. No password is set — authentication is handled by Azure AD B2C in production, or email-only in dev mode.
          </p>
        </form>
      )}

      {/* User table */}
      <div className="bg-card border rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/30">
                {['', 'User', 'Email', 'Role', 'Since'].map((h) => (
                  <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <>
                  <tr key={u.id}
                    className={`border-b hover:bg-muted/20 transition-colors ${expandedId === u.id ? 'bg-primary/5' : ''}`}>
                    {/* Expand toggle */}
                    <td className="pl-3 pr-1 py-3">
                      <button onClick={() => toggleExpand(u.id)}
                        className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                        {expandedId === u.id
                          ? <ChevronDown className="h-3.5 w-3.5" />
                          : <ChevronRight className="h-3.5 w-3.5" />}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary flex-shrink-0">
                          {u.name[0]?.toUpperCase()}
                        </div>
                        <span className="text-sm font-medium">{u.name}</span>
                        {updating === u.id && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-muted-foreground">{u.email}</span>
                    </td>
                    <td className="px-4 py-3">
                      <select value={u.role}
                        onChange={(e) => changeRole(u.id, e.target.value as Role)}
                        disabled={updating === u.id}
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border-0 cursor-pointer
                          focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60 ${roleColors[u.role]}`}>
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-muted-foreground">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                  </tr>

                  {/* Expanded project assignment row */}
                  {expandedId === u.id && (
                    <tr key={`${u.id}-projects`} className="bg-primary/5 border-b">
                      <td />
                      <td colSpan={4} className="px-4 py-4">
                        <div className="space-y-3">
                          <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                            <FolderKanban className="h-3.5 w-3.5" /> Project Assignments
                          </p>

                          {loadingProjects === u.id ? (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Loader2 className="h-3 w-3 animate-spin" /> Loading projects…
                            </div>
                          ) : (
                            <>
                              {/* Current assignments */}
                              <div className="flex flex-wrap gap-2">
                                {(userProjects[u.id] ?? []).length === 0 && (
                                  <span className="text-xs text-muted-foreground italic">Not assigned to any projects</span>
                                )}
                                {(userProjects[u.id] ?? []).map((proj) => (
                                  <span key={proj.id}
                                    className="flex items-center gap-1.5 text-xs bg-white border rounded-full px-3 py-1">
                                    {proj.name}
                                    <button onClick={() => removeFromProject(u.id, proj.id)}
                                      className="text-muted-foreground hover:text-red-600 transition-colors">
                                      <X className="h-3 w-3" />
                                    </button>
                                  </span>
                                ))}
                              </div>

                              {/* Add to project */}
                              <div className="flex items-center gap-2">
                                <select value={projectToAssign}
                                  onChange={(e) => setProjectToAssign(e.target.value)}
                                  className="rounded-lg border px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white">
                                  <option value="">Add to a project…</option>
                                  {allProjects
                                    .filter((p) => !(userProjects[u.id] ?? []).find((up) => up.id === p.id))
                                    .map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                                <button
                                  onClick={() => assignProject(u.id)}
                                  disabled={!projectToAssign || assigningProject}
                                  className="flex items-center gap-1.5 text-xs font-medium bg-primary text-white px-3 py-1.5 rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors">
                                  {assigningProject ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                                  Assign
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/projects"
          className="bg-card border rounded-xl p-4 hover:border-primary/40 hover:shadow-sm transition-all">
          <p className="text-sm font-semibold">Manage Projects</p>
          <p className="text-xs text-muted-foreground mt-0.5">Create projects and configure modules</p>
        </Link>
        <Link href="/templates"
          className="bg-card border rounded-xl p-4 hover:border-primary/40 hover:shadow-sm transition-all">
          <p className="text-sm font-semibold">Import Templates</p>
          <p className="text-xs text-muted-foreground mt-0.5">Upload Excel/CSV to bulk-create test cases</p>
        </Link>
      </div>
    </div>
  )
}
