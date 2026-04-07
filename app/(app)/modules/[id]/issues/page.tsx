"use client";
import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Loader2, ArrowLeft, MessageSquare, Send } from "lucide-react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { IssueDialog } from "@/components/issues/IssueDialog";

type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
type IssueStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

interface Comment {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string; image: string | null };
}
interface Issue {
  id: string;
  title: string;
  description: string | null;
  severity: Severity;
  status: IssueStatus;
  assignee: { id: string; name: string } | null;
  creator: { id: string; name: string } | null;
  testCase: { id: string; title: string } | null;
  comments: Comment[];
  createdAt: string;
  updatedAt: string;
}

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

export default function ModuleIssuesPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Issue | null>(null);
  const [editing, setEditing] = useState<Issue | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [sending, setSending] = useState(false);
  const [moduleName, setModuleName] = useState("");

  const load = useCallback(() => {
    Promise.all([
      fetch(`/api/modules/${id}`).then((r) => r.json()),
      fetch(`/api/modules/${id}/issues?limit=100`).then((r) => r.json()),
    ]).then(([mod, data]) => {
      setModuleName(mod.name ?? "");
      setIssues(data.data ?? []);
      setLoading(false);
    });
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Reload selected issue when we update it
  const loadIssue = useCallback(async (issueId: string) => {
    const res = await fetch(`/api/issues/${issueId}`);
    const data = await res.json();
    setSelected(data);
    setIssues((prev) => prev.map((i) => (i.id === issueId ? data : i)));
  }, []);

  async function sendComment() {
    if (!selected || !commentBody.trim()) return;
    setSending(true);
    const res = await fetch(`/api/issues/${selected.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: commentBody }),
    });
    if (res.ok) {
      setCommentBody("");
      await loadIssue(selected.id);
      toast.success("Comment added");
    } else {
      toast.error("Failed to add comment");
    }
    setSending(false);
  }

  if (loading)
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );

  return (
    <div className="max-w-5xl space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href={`/modules/${id}`}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-xl font-bold">{moduleName} — Issues</h1>
        <span className="text-sm text-muted-foreground">({issues.length})</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-12rem)]">
        {/* Issue list */}
        <div className="bg-card border rounded-xl overflow-y-auto">
          {issues.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground py-16">
              <MessageSquare className="h-10 w-10 mb-3 opacity-30" />
              <p className="font-medium">No issues yet</p>
            </div>
          ) : (
            issues.map((issue) => (
              <button
                key={issue.id}
                onClick={() => {
                  setSelected(issue);
                  loadIssue(issue.id);
                }}
                className={`w-full text-left border-b last:border-0 px-4 py-3 hover:bg-muted/30 transition-colors ${selected?.id === issue.id ? "bg-primary/5 border-l-2 border-l-primary" : ""}`}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded mt-0.5 flex-shrink-0 ${severityClass[issue.severity]}`}
                  >
                    {issue.severity[0]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground leading-snug truncate">
                      {issue.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${statusClass[issue.status]}`}
                      >
                        {issue.status.replace("_", " ")}
                      </span>
                      {issue.assignee && (
                        <span className="text-xs text-muted-foreground">
                          {issue.assignee.name}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground ml-auto">
                        {issue.comments.length}💬
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Issue detail + comments */}
        {selected ? (
          <div className="bg-card border rounded-xl flex flex-col overflow-hidden">
            <div className="px-4 py-4 border-b flex-shrink-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded ${severityClass[selected.severity]}`}
                    >
                      {selected.severity}
                    </span>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusClass[selected.status]}`}
                    >
                      {selected.status.replace("_", " ")}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold">{selected.title}</h2>
                  {selected.description && (
                    <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">
                      {selected.description}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-2">
                    {selected.creator &&
                      `Logged by ${selected.creator.name} · `}
                    {formatDistanceToNow(new Date(selected.createdAt), {
                      addSuffix: true,
                    })}
                    {selected.assignee &&
                      ` · Assigned to ${selected.assignee.name}`}
                  </p>
                  {selected.testCase && (
                    <p className="text-xs text-muted-foreground">
                      ↳ Test: {selected.testCase.title}
                    </p>
                  )}
                </div>
                {(session?.user.role === "ADMIN" ||
                  session?.user.id === selected.creator?.id) && (
                  <button
                    onClick={() => setEditing(selected)}
                    className="text-xs text-primary hover:underline flex-shrink-0"
                  >
                    Edit
                  </button>
                )}
              </div>
            </div>

            {/* Comments */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {selected.comments.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">
                  No comments yet
                </p>
              )}
              {selected.comments.map((c) => (
                <div key={c.id} className="flex gap-2.5">
                  <div className="h-7 w-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[10px] font-semibold text-primary flex-shrink-0 mt-0.5">
                    {c.author.name[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-semibold">
                        {c.author.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {formatDistanceToNow(new Date(c.createdAt), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                    <p
                      className="text-xs text-foreground mt-0.5 leading-relaxed whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{
                        __html: c.body.replace(
                          /@(\w+)/g,
                          '<span class="text-primary font-medium">@$1</span>',
                        ),
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Comment input */}
            <div className="px-4 py-3 border-t flex-shrink-0">
              <div className="flex gap-2">
                <textarea
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey))
                      sendComment();
                  }}
                  placeholder="Add a comment... use @name to mention"
                  rows={2}
                  className="flex-1 rounded-lg border px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                />
                <button
                  onClick={sendComment}
                  disabled={sending || !commentBody.trim()}
                  aria-label="Send"
                  className="bg-primary text-white rounded-lg px-3 py-2 flex items-center justify-center disabled:opacity-60 hover:bg-primary/90 transition-colors self-end"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">
                ⌘↵ to send
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-card border rounded-xl flex items-center justify-center text-muted-foreground">
            <p className="text-sm">Select an issue to view details</p>
          </div>
        )}
      </div>

      {editing && (
        <IssueDialog
          moduleId={id}
          issueId={editing.id}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast.success("Issue updated");
            load();
            if (selected?.id === editing.id) loadIssue(editing.id);
          }}
        />
      )}
    </div>
  );
}
