'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { Loader2, Plus, ChevronRight, Bug, FileCheck2, Settings2 } from 'lucide-react'
import { toast } from 'sonner'

interface Module {
  id: string; name: string; description: string | null
  _count: { testCases: number; issues: number }
}
interface Project { id: string; name: string; description: string | null; modules: Module[] }

export default function ProjectDetailPage() {
  const { id }          = useParams<{ id: string }>()
  const { data: session } = useSession()
  const [project,  setProject]  = useState<Project | null>(null)
  const [loading,  setLoading]  = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form,     setForm]     = useState({ name: '', description: '' })
  const [creating, setCreating] = useState(false)

  const isAdmin = session?.user.role === 'ADMIN'

  useEffect(() => {
    fetch(`/api/projects/${id}`).then((r) => r.json()).then((d) => {
      setProject(d); setLoading(false)
    })
  }, [id])

  async function createModule(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    const res = await fetch(`/api/projects/${id}/modules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if (res.ok) {
      const m = await res.json()
      setProject((p) => p ? { ...p, modules: [...p.modules, { ...m, _count: { testCases: 0, issues: 0 } }] } : p)
      setShowForm(false); setForm({ name: '', description: '' })
      toast.success('Module created')
    } else toast.error('Failed to create module')
    setCreating(false)
  }

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
  if (!project) return <div className="text-center py-16 text-muted-foreground">Project not found</div>

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground mb-1">
            <Link href="/projects" className="hover:underline">Projects</Link> /
          </p>
          <h1 className="text-xl font-bold">{project.name}</h1>
          {project.description && <p className="text-sm text-muted-foreground mt-0.5">{project.description}</p>}
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <Link href={`/projects/${id}/settings`}
              className="flex items-center gap-1.5 text-sm border rounded-lg px-3 py-2 hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
              <Settings2 className="h-4 w-4" /> Settings
            </Link>
          )}
          {isAdmin && (
            <button onClick={() => setShowForm((s) => !s)}
              className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
              <Plus className="h-4 w-4" /> Add Module
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form onSubmit={createModule} className="bg-card border rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">New Module</h2>
          <input required value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Module name (e.g. Authentication)"
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          <textarea value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Description (optional)" rows={2}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
          <div className="flex gap-2">
            <button type="submit" disabled={creating}
              className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-60 flex items-center gap-2">
              {creating && <Loader2 className="h-3 w-3 animate-spin" />} Create
            </button>
            <button type="button" onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium hover:bg-accent transition-colors">Cancel</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {project.modules.map((m) => (
          <Link key={m.id} href={`/modules/${m.id}`}
            className="bg-card border rounded-xl p-5 hover:border-primary/40 hover:shadow-sm transition-all group">
            <div className="flex items-start justify-between mb-3">
              <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">{m.name}</h3>
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            {m.description && <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{m.description}</p>}
            <div className="flex gap-3">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <FileCheck2 className="h-3.5 w-3.5" />{m._count.testCases} tests
              </span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Bug className="h-3.5 w-3.5" />{m._count.issues} issues
              </span>
            </div>
          </Link>
        ))}
        {project.modules.length === 0 && (
          <div className="col-span-3 text-center py-16 text-muted-foreground">
            <p className="font-medium">No modules yet</p>
            {isAdmin && <p className="text-sm">Add a module to start organising test cases</p>}
          </div>
        )}
      </div>
    </div>
  )
}
