'use client'
import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileSpreadsheet, Loader2, ArrowRight, X } from 'lucide-react'
import { toast } from 'sonner'

interface ParseResult {
  headers:   string[]
  rows:      string[][]
  totalRows: number
  sheetNames: string[]
  // present in direct-mode only
  fileBase64?: string
  fileName?:   string
  // present in azure-mode only
  blobUrl?: string
}
interface Template { id: string; name: string; blobUrl: string; createdAt: string }
interface Module   { id: string; name: string }

const TC_FIELDS = ['title', 'description', 'steps', 'expected'] as const
type  TCField   = typeof TC_FIELDS[number]

// Detect if Azure Storage is configured (server signals via a public env var)
// We attempt the direct-mode path if AZURE_STORAGE_CONNECTION_STRING is absent.
// The page never reads secrets — it tries the upload, and if it fails it falls
// back to direct (base64) mode automatically.

export default function TemplatesPage() {
  const { data: session } = useSession()
  const isAdmin = session?.user.role === 'ADMIN'

  const [stage,       setStage]       = useState<'idle' | 'uploading' | 'mapping' | 'importing'>('idle')
  const [parseResult, setParseResult] = useState<ParseResult | null>(null)
  const [columnMap,   setColumnMap]   = useState<Partial<Record<TCField, string>>>({})
  const [moduleId,    setModuleId]    = useState('')
  const [templateName,setTemplateName]= useState('')
  const [templates,   setTemplates]   = useState<Template[]>([])
  const [modules,     setModules]     = useState<Module[]>([])

  useEffect(() => {
    fetch('/api/templates').then((r) => r.json()).then(setTemplates)
    fetch('/api/projects?limit=100').then((r) => r.json()).then(async (data) => {
      const projects = data.data ?? []
      const all: Module[] = []
      await Promise.all(projects.map(async (p: { id: string; name: string }) => {
        const res  = await fetch(`/api/projects/${p.id}/modules`)
        const mods: Module[] = await res.json()
        all.push(...mods.map((m) => ({ id: m.id, name: `${p.name} / ${m.name}` })))
      }))
      setModules(all)
    })
  }, [])

  // ── File reading helper ────────────────────────────────────────────────────
  function readFileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload  = () => resolve((reader.result as string).split(',')[1])
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  // ── Upload handler ─────────────────────────────────────────────────────────
  const onDrop = useCallback(async (accepted: File[]) => {
    const file = accepted[0]
    if (!file) return
    setStage('uploading')
    setTemplateName(file.name.replace(/\.[^.]+$/, ''))

    // Strategy 1: try Azure blob upload first
    try {
      const fd     = new FormData()
      fd.append('file', file)
      const upRes  = await fetch('/api/upload', { method: 'POST', body: fd })

      if (upRes.ok) {
        // Azure worked — use the blob URL path
        const { blobUrl } = await upRes.json()
        const parseRes = await fetch('/api/templates/parse', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ blobUrl }),
        })
        if (!parseRes.ok) throw new Error('parse failed')
        const parsed = await parseRes.json()
        setParseResult({ ...parsed, blobUrl })
        setStage('mapping')
        return
      }
    } catch {
      // Fall through to direct mode
    }

    // Strategy 2: direct (base64) mode — works without Azure
    try {
      const fileBase64 = await readFileAsBase64(file)
      const parseRes = await fetch('/api/templates/parse-direct', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ fileBase64, fileName: file.name }),
      })
      if (!parseRes.ok) {
        const err = await parseRes.json()
        toast.error(err.error ?? 'Could not parse file')
        setStage('idle')
        return
      }
      const parsed = await parseRes.json()
      setParseResult(parsed) // includes fileBase64 echoed back
      setStage('mapping')
    } catch {
      toast.error('Failed to process file')
      setStage('idle')
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
      'text/csv': ['.csv'],
    },
    maxFiles: 1,
    disabled: !isAdmin || stage !== 'idle',
  })

  // ── Import handler ─────────────────────────────────────────────────────────
  async function importTemplate() {
    if (!columnMap.title || !moduleId) {
      toast.error('Map the Title column and select a module')
      return
    }
    setStage('importing')

    // Pick endpoint based on whether we have a blobUrl or raw base64
    const isDirectMode = !!parseResult?.fileBase64 && !parseResult?.blobUrl
    const endpoint = isDirectMode ? '/api/templates/import-direct' : '/api/templates/import'
    const body     = isDirectMode
      ? { fileBase64: parseResult!.fileBase64, moduleId, columnMap, templateName }
      : { blobUrl: parseResult!.blobUrl, moduleId, columnMap, templateName }

    const res = await fetch(endpoint, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
    })

    if (res.ok) {
      const { created } = await res.json()
      toast.success(`Imported ${created} test case${created !== 1 ? 's' : ''}`)
      fetch('/api/templates').then((r) => r.json()).then(setTemplates)
    } else {
      const err = await res.json()
      toast.error(err.error ?? 'Import failed')
    }

    setStage('idle')
    setParseResult(null)
    setColumnMap({})
  }

  // ── Re-use a saved template ────────────────────────────────────────────────
  async function reuseTemplate(t: Template) {
    setStage('uploading')
    setTemplateName(t.name)

    if (t.blobUrl === 'direct-upload') {
      toast.error('This template was imported in direct mode — re-upload the file to use it again.')
      setStage('idle')
      return
    }

    const parseRes = await fetch('/api/templates/parse', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ blobUrl: t.blobUrl }),
    })
    if (parseRes.ok) {
      const parsed = await parseRes.json()
      setParseResult({ ...parsed, blobUrl: t.blobUrl })
      setStage('mapping')
    } else {
      toast.error('Could not reload template')
      setStage('idle')
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold">Templates</h1>
        <p className="text-sm text-muted-foreground">Upload Excel or CSV files to bulk-import test cases into any module</p>
      </div>

      {/* Upload zone */}
      {isAdmin && stage === 'idle' && (
        <div {...getRootProps()}
          className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-colors
            ${isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30'}`}>
          <input {...getInputProps()} />
          <Upload className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
          <p className="font-medium text-foreground">
            {isDragActive ? 'Drop it here' : 'Drag & drop a file here'}
          </p>
          <p className="text-sm text-muted-foreground mt-1">Supports .xlsx, .xls, .csv · Max 10 MB</p>
          <button type="button"
            className="mt-4 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
            Browse Files
          </button>
        </div>
      )}

      {stage === 'uploading' && (
        <div className="border rounded-2xl p-10 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
          <p className="text-sm font-medium">Reading and parsing file…</p>
        </div>
      )}

      {/* Column mapper */}
      {stage === 'mapping' && parseResult && (
        <div className="bg-card border rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Map Columns</h2>
              <p className="text-sm text-muted-foreground">
                {parseResult.totalRows} rows detected · {parseResult.headers.length} columns
                {parseResult.fileBase64 && !parseResult.blobUrl && (
                  <span className="ml-2 text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">Local mode</span>
                )}
              </p>
            </div>
            <button onClick={() => { setStage('idle'); setParseResult(null) }}
              className="h-8 w-8 rounded-lg hover:bg-muted flex items-center justify-center">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Preview table */}
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-muted/40">
                  {parseResult.headers.map((h) => (
                    <th key={h} className="text-left px-3 py-2 font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parseResult.rows.slice(0, 3).map((row, i) => (
                  <tr key={i} className="border-b last:border-0">
                    {row.map((cell, j) => (
                      <td key={j} className="px-3 py-2 text-foreground max-w-40 truncate">{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Field mapping dropdowns */}
          <div className="grid grid-cols-2 gap-4">
            {TC_FIELDS.map((field) => (
              <div key={field}>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5 capitalize">
                  {field} {field === 'title' && <span className="text-red-500">*</span>}
                </label>
                <select value={columnMap[field] ?? ''}
                  onChange={(e) => setColumnMap((m) => ({ ...m, [field]: e.target.value || undefined }))}
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white">
                  <option value="">— skip —</option>
                  {parseResult.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                Import into Module <span className="text-red-500">*</span>
              </label>
              <select value={moduleId} onChange={(e) => setModuleId(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white">
                <option value="">Select module…</option>
                {modules.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1.5">Save as template name</label>
              <input value={templateName} onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Template name (optional)"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button onClick={() => { setStage('idle'); setParseResult(null) }}
              className="px-4 py-2 rounded-lg text-sm font-medium hover:bg-accent transition-colors">
              Cancel
            </button>
            <button onClick={importTemplate} disabled={!columnMap.title || !moduleId}
              className="flex items-center gap-2 bg-primary text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition-colors">
              <ArrowRight className="h-4 w-4" /> Import {parseResult.totalRows} rows
            </button>
          </div>
        </div>
      )}

      {stage === 'importing' && (
        <div className="border rounded-2xl p-10 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
          <p className="text-sm font-medium">Importing test cases…</p>
        </div>
      )}

      {/* Saved templates */}
      {templates.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold mb-3">Saved Templates</h2>
          <div className="grid gap-2">
            {templates.map((t) => (
              <div key={t.id} className="bg-card border rounded-xl px-4 py-3 flex items-center gap-3">
                <FileSpreadsheet className="h-5 w-5 text-green-600 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{t.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(t.createdAt).toLocaleDateString()}
                    {t.blobUrl === 'direct-upload' && ' · local import'}
                  </p>
                </div>
                {isAdmin && t.blobUrl !== 'direct-upload' && (
                  <button onClick={() => reuseTemplate(t)}
                    className="text-xs text-primary hover:underline flex items-center gap-1">
                    Re-use <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
