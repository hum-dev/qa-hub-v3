'use client'
import { useEffect, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { CheckCircle2, Bug, Layers, FileCheck2, Loader2 } from 'lucide-react'
import type { Role } from '@prisma/client'

interface DashboardData {
  totalModules:    number
  totalTestCases:  number
  completionPct:   number
  openIssues:      number
  issuesBySeverity: { severity: string; count: number }[]
  issuesByStatus:   { status: string; count: number }[]
  recentActivity:   { text: string; actor: string; timestamp: string }[]
}

const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: '#DC2626', HIGH: '#EA580C', MEDIUM: '#D97706', LOW: '#2563EB',
}
const STATUS_COLORS: Record<string, string> = {
  OPEN: '#DC2626', IN_PROGRESS: '#D97706', RESOLVED: '#16A34A',
}

export function DashboardClient({ user }: { user: { name: string | null; role: Role } }) {
  const [data, setData]       = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  const tiles = [
    { label: 'Total Modules',  value: data?.totalModules  ?? 0, icon: Layers,      color: 'text-blue-600',  bg: 'bg-blue-50' },
    { label: 'Test Cases',     value: data?.totalTestCases ?? 0, icon: FileCheck2, color: 'text-violet-600', bg: 'bg-violet-50' },
    { label: 'Completion',     value: `${data?.completionPct ?? 0}%`, icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Open Issues',    value: data?.openIssues    ?? 0, icon: Bug,          color: 'text-red-600',   bg: 'bg-red-50' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          Welcome back, {user.name?.split(' ')[0]} 👋
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">Here's what's happening across your projects.</p>
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {tiles.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-card rounded-xl border p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-muted-foreground">{label}</p>
              <div className={`${bg} rounded-lg p-1.5`}>
                <Icon className={`h-4 w-4 ${color}`} />
              </div>
            </div>
            <p className="text-2xl font-bold text-foreground">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Issues by Severity */}
        <div className="bg-card rounded-xl border p-5">
          <h2 className="text-sm font-semibold mb-4">Issues by Severity</h2>
          {(data?.issuesBySeverity?.length ?? 0) === 0 ? (
            <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">No issues yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={data!.issuesBySeverity} barSize={32}>
                <XAxis dataKey="severity" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {data!.issuesBySeverity.map((entry) => (
                    <Cell key={entry.severity} fill={SEVERITY_COLORS[entry.severity] ?? '#94a3b8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Issues by Status */}
        <div className="bg-card rounded-xl border p-5">
          <h2 className="text-sm font-semibold mb-4">Issues by Status</h2>
          {(data?.issuesByStatus?.length ?? 0) === 0 ? (
            <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">No issues yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={data!.issuesByStatus} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={65} label>
                  {data!.issuesByStatus.map((entry) => (
                    <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? '#94a3b8'} />
                  ))}
                </Pie>
                <Legend formatter={(v) => v.replace('_', ' ')} />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  )
}
