'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { Plus, Loader2, FolderKanban, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'

interface Project {
  id: string; name: string; description: string | null
  _count: { modules: number; projectUsers: number }
  modules: { id: string; name: string }[]
  updatedAt: string
}

export default function ProjectsPage() {
  const { data: session } = useSession()
  const [projects, setProjects] = useState<Project[]>([])
  const [loading,  setLoading]  = useState(true)
  const [creating, setCreating] = useState(false)
  const [form,     setForm]     = useState({ name: '', description: '' })
  const [showForm, setShowForm] = useState(false)

  const isAdmin = session?.user.role === 'ADMIN'

  useEffect(() => {
    fetch('/api/projects').then((r) => r.json()).then((d) => {
      setProjects(d.data ?? [])
      setLoading(false)
    })
  }, [])

  async function createProject(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if (res.ok) {
      const p = await res.json()
      setProjects((prev) => [p, ...prev])
      setShowForm(false)
      setForm({ name: '', description: '' })
      toast.success('Project created')
    } else {
      toast.error('Failed to create project')
    }
    setCreating(false)
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  )

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Projects</h1>
          <p className="text-sm text-muted-foreground">{projects.length} project{projects.length !== 1 ? 's' : ''}</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowForm((s) => !s)}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" /> New Project
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={createProject} className="bg-card border rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">New Project</h2>
          <input
            required value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Project name"
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <textarea
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Description (optional)"
            rows={2}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          />
          <div className="flex gap-2">
            <button type="submit" disabled={creating}
              className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-60 flex items-center gap-2">
              {creating && <Loader2 className="h-3 w-3 animate-spin" />} Create
            </button>
            <button type="button" onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium hover:bg-accent transition-colors">
              Cancel
            </button>
          </div>
        </form>
      )}

      {projects.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FolderKanban className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No projects yet</p>
          {isAdmin && <p className="text-sm">Create one to get started</p>}
        </div>
      ) : (
        <div className="grid gap-3">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`}
              className="bg-card border rounded-xl p-5 hover:border-primary/40 hover:shadow-sm transition-all group">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-foreground group-hover:text-primary transition-colors">{p.name}</h2>
                  {p.description && <p className="text-sm text-muted-foreground mt-0.5 truncate">{p.description}</p>}
                  <div className="flex gap-4 mt-3">
                    <span className="text-xs text-muted-foreground">{p._count.modules} modules</span>
                    <span className="text-xs text-muted-foreground">{p._count.projectUsers} members</span>
                    {p.modules.slice(0, 3).map((m) => (
                      <span key={m.id} className="text-xs bg-secondary rounded-full px-2 py-0.5">{m.name}</span>
                    ))}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors mt-1" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
