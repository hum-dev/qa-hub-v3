"use client";
import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/useSocket";
import { formatDistanceToNow } from "date-fns";
import { Bug, Loader2, Plus, ChevronDown } from "lucide-react";
import { IssueDialog } from "@/components/issues/IssueDialog";
import { toast } from "sonner";

type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
type IssueStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

interface Issue {
  id: string;
  title: string;
  description: string | null;
  severity: Severity;
  status: IssueStatus;
  module: { id: string; name: string; projectId: string };
  assignee: { id: string; name: string } | null;
  creator: { id: string; name: string } | null;
  testCase: { id: string; title: string } | null;
  _count: { comments: number };
  createdAt: string;
  updatedAt: string;
}

const SEVERITY_ORDER: Record<Severity, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};
const severityClass: Record<Severity, string> = {
  CRITICAL: "severity-critical",
  HIGH: "severity-high",
  MEDIUM: "severity-medium",
  LOW: "severity-low",
};
const statusClass: Record<IssueStatus, string> = {
  OPEN: "bg-red-100 text-red-700",
  IN_PROGRESS: "bg-amber-100 text-amber-700",
  RESOLVED: "bg-green-100 text-green-700",
};

export default function IssuesPage() {
  const { data: session } = useSession();
  const socket = useSocket();

  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState<Issue | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)
  const [filter, setFilter] = useState<{
    severity: string;
    status: string;
    search: string;
  }>({ severity: "", status: "", search: "" });

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (filter.severity) params.set("severity", filter.severity);
    if (filter.status) params.set("status", filter.status);

    // Fetch issues from all accessible modules by going through projects
    // Fetch all projects, then all modules per project (bypasses the 3-module preview limit)
    const projectsRes = await fetch("/api/projects?limit=100");
    const projectsData = await projectsRes.json();
    const projects = projectsData.data ?? [];

    const allIssues: Issue[] = [];
    await Promise.all(
      projects.map(async (p: { id: string }) => {
        const modRes = await fetch(`/api/projects/${p.id}/modules`);
        const modules: { id: string }[] = await modRes.json();
        await Promise.all(
          modules.map(async (m) => {
            const r = await fetch(
              `/api/modules/${m.id}/issues?${params}&limit=100`,
            );
            const d = await r.json();
            allIssues.push(...(d.data ?? []));
          }),
        );
      }),
    );

    allIssues.sort(
      (a, b) =>
        SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    setIssues(allIssues);
    setLoading(false);
  }, [filter.severity, filter.status]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Live updates
  useEffect(() => {
    if (!socket) return;
    socket.on(
      "issue:updated",
      ({ issueId, status }: { issueId: string; status: IssueStatus }) => {
        setIssues((prev) =>
          prev.map((i) => (i.id === issueId ? { ...i, status } : i)),
        );
      },
    );
    socket.on("issue:created", (issue: Issue) => {
      setIssues((prev) => [issue, ...prev]);
    });
    return () => {
      socket.off("issue:updated");
      socket.off("issue:created");
    };
  }, [socket]);

  async function updateStatus(issue: Issue, status: IssueStatus) {
    const res = await fetch(`/api/issues/${issue.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, updatedAt: issue.updatedAt }),
    });
    if (res.ok) {
      setIssues((prev) =>
        prev.map((i) => (i.id === issue.id ? { ...i, status } : i)),
      );
    } else {
      const err = await res.json();
      toast.error(err.error ?? "Failed to update");
    }
  }

  const filtered = issues.filter(
    (i) =>
      !filter.search ||
      i.title.toLowerCase().includes(filter.search.toLowerCase()) ||
      i.description?.toLowerCase().includes(filter.search.toLowerCase()),
  );

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Issues</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} issue{filtered.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <input
          value={filter.search}
          onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
          placeholder="Search issues..."
          className="rounded-lg border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 min-w-48"
        />
        <select
          value={filter.severity}
          onChange={(e) =>
            setFilter((f) => ({ ...f, severity: e.target.value }))
          }
          aria-label="Filter by severity"
          className="rounded-lg border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white"
        >
          <option value="">All Severities</option>
          {["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          value={filter.status}
          onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}
          aria-label="Filter by status"
          className="rounded-lg border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white"
        >
          <option value="">All Statuses</option>
          {["OPEN", "IN_PROGRESS", "RESOLVED"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Bug className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No issues found</p>
        </div>
      ) : (
        <div className="bg-card border rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/40">
                {[
                  "Severity",
                  "Title",
                  "Module",
                  "Assignee",
                  "Status",
                  "Created",
                  "",
                ].map((h) => (
                  <th
                    key={h}
                    className="text-left text-xs font-medium text-muted-foreground px-4 py-3 whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((issue) => (
                <tr
                  key={issue.id}
                  className="border-b last:border-0 hover:bg-muted/20 transition-colors"
                >
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded ${severityClass[issue.severity]}`}
                    >
                      {issue.severity}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <p className="text-sm font-medium text-foreground leading-snug">
                      {issue.title}
                    </p>
                    {issue.testCase && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        ↳ {issue.testCase.title}
                      </p>
                    )}
                    {issue._count.comments > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {issue._count.comments} comment
                        {issue._count.comments !== 1 ? "s" : ""}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="text-xs text-muted-foreground">
                      {issue.module.name}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {issue.assignee ? (
                      <span className="text-xs text-foreground">
                        {issue.assignee.name}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="relative inline-block">
                      <button
                        onClick={() => setOpenDropdownId(openDropdownId === issue.id ? null : issue.id)}
                        className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${statusClass[issue.status]}`}
                        aria-label={`Status: ${issue.status}`}
                      >
                        {issue.status.replace("_", " ")}
                        {(session?.user.role === "DEVELOPER" ||
                          session?.user.role === "ADMIN") && (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                      {openDropdownId === issue.id &&
                        (session?.user.role === "DEVELOPER" ||
                          session?.user.role === "ADMIN") && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setOpenDropdownId(null)} />
                          <div className="absolute left-0 top-full mt-1 bg-white border rounded-xl shadow-lg py-1 z-20 min-w-36">
                            {(
                              ["OPEN", "IN_PROGRESS", "RESOLVED"] as IssueStatus[]
                            ).map((s) => (
                              <button
                                key={s}
                                onClick={() => { updateStatus(issue, s); setOpenDropdownId(null) }}
                                className="w-full text-left px-3 py-1.5 text-xs hover:bg-accent transition-colors"
                              >
                                {s.replace("_", " ")}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(issue.createdAt), {
                        addSuffix: true,
                      })}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setEditTarget(issue)}
                      className="text-xs text-primary hover:underline"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editTarget && (
        <IssueDialog
          moduleId={editTarget.module.id}
          issueId={editTarget.id}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            setEditTarget(null);
            toast.success("Issue updated");
            load();
          }}
        />
      )}
    </div>
  );
}
