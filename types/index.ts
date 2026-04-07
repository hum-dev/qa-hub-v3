// Re-export Prisma enum values as plain TS types for client components
// (Prisma client can't be imported in browser bundles)

export type Role        = 'ADMIN' | 'TESTER' | 'DEVELOPER'
export type TestStatus  = 'PASS'  | 'FAIL'   | 'BLOCKED'
export type Severity    = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
export type IssueStatus = 'OPEN'  | 'IN_PROGRESS' | 'RESOLVED'

// ─── API response shapes ──────────────────────────────────────────────────────

export interface UserSummary {
  id:    string
  name:  string
  email: string
  role:  Role
  image: string | null
}

export interface ProjectSummary {
  id:          string
  name:        string
  description: string | null
  _count:      { modules: number; projectUsers: number }
  modules:     { id: string; name: string }[]
  updatedAt:   string
}

export interface ModuleSummary {
  id:          string
  name:        string
  description: string | null
  projectId:   string
  _count:      { testCases: number; issues: number }
  moduleUsers: { user: UserSummary }[]
  updatedAt:   string
}

export interface TestCaseSummary {
  id:          string
  title:       string
  description: string | null
  steps:       string | null
  expected:    string | null
  moduleId:    string
  results:     TestResultSummary[]
  _count:      { issues: number; results: number }
  createdAt:   string
  updatedAt:   string
}

export interface TestResultSummary {
  id:        string
  status:    TestStatus
  comment:   string | null
  runBy:     { id: string; name: string; image: string | null }
  runAt:     string
}

export interface IssueSummary {
  id:          string
  title:       string
  description: string | null
  severity:    Severity
  status:      IssueStatus
  moduleId:    string
  module:      { id: string; name: string; projectId: string }
  testCase:    { id: string; title: string } | null
  assignee:    UserSummary | null
  creator:     { id: string; name: string } | null
  _count:      { comments: number }
  createdAt:   string
  updatedAt:   string
}

export interface CommentSummary {
  id:        string
  body:      string
  issueId:   string
  author:    { id: string; name: string; image: string | null }
  createdAt: string
}

export interface NotificationItem {
  id:        string
  message:   string
  type:      string
  link:      string | null
  read:      boolean
  createdAt: string
}

export interface DashboardStats {
  totalModules:      number
  totalTestCases:    number
  passedTestCases:   number
  completionPct:     number
  openIssues:        number
  issuesBySeverity:  { severity: Severity; count: number }[]
  issuesByStatus:    { status: IssueStatus; count: number }[]
  recentActivity:    { text: string; actor: string; timestamp: string }[]
}

// ─── Paginated response wrapper ───────────────────────────────────────────────

export interface Paginated<T> {
  data:   T[]
  total:  number
  page:   number
  limit:  number
  pages:  number
}
