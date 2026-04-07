'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2, Boxes, Bug, FileCheck2, ChevronRight } from 'lucide-react'

interface Module {
  id:          string
  name:        string
  description: string | null
  projectId:   string
  projectName: string
  _count: { testCases: number; issues: number }
  updatedAt: string
}

export default function ModulesPage() {
  const [modules, setModules] = useState<Module[]>([])
  const [loading, setLoading] = useState(true)
  const [search,  setSearch]  = useState('')

  useEffect(() => {
    async function load() {
      const projectsRes = await fetch('/api/projects?limit=100')
      const projectsData = await projectsRes.json()
      const projects = projectsData.data ?? []

      const all: Module[] = []
      await Promise.all(
        projects.map(async (p: { id: string; name: string }) => {
          const res  = await fetch(`/api/projects/${p.id}/modules`)
          const data: Module[] = await res.json()
          for (const m of data) {
            all.push({ ...m, projectName: p.name, projectId: p.id })
          }
        }),
      )

      all.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      setModules(all)
      setLoading(false)
    }
    load()
  }, [])

  const filtered = modules.filter(
    (m) =>
      !search ||
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.projectName.toLowerCase().includes(search.toLowerCase()),
  )

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  )

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Modules</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} module{filtered.length !== 1 ? 's' : ''} across all projects</p>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search modules..."
          className="rounded-lg border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 w-52"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Boxes className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{search ? 'No modules match your search' : 'No modules yet'}</p>
          <p className="text-sm">
            <Link href="/projects" className="text-primary hover:underline">Create a project</Link>
            {' '}and add modules to get started
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Group by project */}
          {Array.from(new Set(filtered.map((m) => m.projectId))).map((projectId) => {
            const projectModules = filtered.filter((m) => m.projectId === projectId)
            const projectName    = projectModules[0].projectName
            return (
              <div key={projectId}>
                <div className="flex items-center gap-2 mb-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    {projectName}
                  </p>
                  <div className="flex-1 h-px bg-border" />
                  <Link href={`/projects/${projectId}`}
                    className="text-xs text-primary hover:underline">
                    View project →
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                  {projectModules.map((m) => (
                    <Link key={m.id} href={`/modules/${m.id}`}
                      className="bg-card border rounded-xl p-4 hover:border-primary/40 hover:shadow-sm transition-all group flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors">
                          {m.name}
                        </h3>
                        {m.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">{m.description}</p>
                        )}
                        <div className="flex gap-3 mt-2">
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <FileCheck2 className="h-3.5 w-3.5" />
                            {m._count.testCases} test{m._count.testCases !== 1 ? 's' : ''}
                          </span>
                          <span className={`flex items-center gap-1 text-xs ${m._count.issues > 0 ? 'text-red-600' : 'text-muted-foreground'}`}>
                            <Bug className="h-3.5 w-3.5" />
                            {m._count.issues} issue{m._count.issues !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors mt-0.5 flex-shrink-0" />
                    </Link>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
