"use client";
import { useEffect, useState, useRef } from "react";
import { X, Loader2, AtSign } from "lucide-react";
import { toast } from "sonner";

interface User {
  id: string;
  name: string;
  role: string;
}

interface Props {
  moduleId: string;
  testCaseId?: string;
  issueId?: string; // if editing
  onClose: () => void;
  onSaved: () => void;
}

const SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;
const severityColors: Record<string, string> = {
  CRITICAL: "bg-red-100 text-red-800 border-red-300",
  HIGH: "bg-orange-100 text-orange-800 border-orange-300",
  MEDIUM: "bg-yellow-100 text-yellow-800 border-yellow-300",
  LOW: "bg-blue-100 text-blue-800 border-blue-300",
};

export function IssueDialog({
  moduleId,
  testCaseId,
  issueId,
  onClose,
  onSaved,
}: Props) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    severity: "HIGH" as (typeof SEVERITIES)[number],
    assigneeId: "",
  });
  const [users, setUsers] = useState<User[]>([]);
  const [mentionQ, setMentionQ] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(!!issueId);
  const descRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // Load module members for assignee dropdown + mention list
    fetch(`/api/modules/${moduleId}`)
      .then((r) => r.json())
      .then((m) =>
        setUsers(m.moduleUsers?.map((mu: { user: User }) => mu.user) ?? []),
      );

    if (issueId) {
      fetch(`/api/issues/${issueId}`)
        .then((r) => r.json())
        .then((issue) => {
          setForm({
            title: issue.title,
            description: issue.description ?? "",
            severity: issue.severity,
            assigneeId: issue.assigneeId ?? "",
          });
          setLoading(false);
        });
    }
  }, [moduleId, issueId]);

  // @mention detection
  function handleDescChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    setForm((f) => ({ ...f, description: val }));
    const words = val.slice(0, e.target.selectionEnd ?? val.length).split(/\s/);
    const last = words[words.length - 1];
    setMentionQ(last.startsWith("@") && last.length > 1 ? last.slice(1) : null);
  }

  function insertMention(name: string) {
    const desc = form.description;
    const el = descRef.current!;
    const cursor = el.selectionEnd ?? desc.length;
    const before = desc.slice(0, cursor);
    const after = desc.slice(cursor);
    const atIdx = before.lastIndexOf("@");
    const newDesc = before.slice(0, atIdx) + `@${name} ` + after;
    setForm((f) => ({ ...f, description: newDesc }));
    setMentionQ(null);
    setTimeout(() => el.focus(), 0);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const url = issueId
      ? `/api/issues/${issueId}`
      : `/api/modules/${moduleId}/issues`;
    const method = issueId ? "PATCH" : "POST";
    const body = {
      ...form,
      assigneeId: form.assigneeId || undefined,
      testCaseId: testCaseId || undefined,
    };
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      onSaved();
    } else {
      toast.error("Failed to save issue");
    }
    setSubmitting(false);
  }

  const filteredUsers = mentionQ
    ? users.filter((u) => u.name.toLowerCase().includes(mentionQ.toLowerCase()))
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0">
          <h2 className="font-semibold">
            {issueId ? "Edit Issue" : "Log Issue"}
          </h2>
          <button
            onClick={onClose}
            title="Close dialog"
            className="h-8 w-8 rounded-lg hover:bg-accent flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : (
          <form
            onSubmit={submit}
            className="flex flex-col flex-1 overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                  Title *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="Short description of the issue"
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                  Description{" "}
                  <span className="text-muted-foreground/60">
                    (use @name to mention)
                  </span>
                </label>
                <div className="relative">
                  <textarea
                    ref={descRef}
                    value={form.description}
                    onChange={handleDescChange}
                    rows={4}
                    placeholder="Describe the issue... use @username to notify someone"
                    className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                  />
                  {filteredUsers.length > 0 && (
                    <div className="absolute left-0 bottom-full mb-1 bg-white border rounded-xl shadow-lg py-1 z-10 min-w-40">
                      {filteredUsers.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => insertMention(u.name)}
                          className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent flex items-center gap-2"
                        >
                          <AtSign className="h-3 w-3 text-muted-foreground" />
                          {u.name}
                          <span className="text-xs text-muted-foreground capitalize">
                            {u.role.toLowerCase()}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                  Severity *
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {SEVERITIES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, severity: s }))}
                      className={`text-xs font-medium py-1.5 rounded-lg border transition-all ${
                        form.severity === s
                          ? severityColors[s]
                          : "hover:bg-muted/40"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                  Assign to
                </label>
                <select
                  title="Assign issue to a team member"
                  value={form.assigneeId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, assigneeId: e.target.value }))
                  }
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white"
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="px-6 py-4 border-t flex gap-2 justify-end flex-shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm rounded-lg hover:bg-accent transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="bg-primary text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-60 flex items-center gap-2 transition-colors"
              >
                {submitting && <Loader2 className="h-3 w-3 animate-spin" />}
                {issueId ? "Save Changes" : "Log Issue"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
