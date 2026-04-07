"use client";
import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/useSocket";
import { usePresence } from "@/hooks/usePresence";
import {
  Loader2,
  Plus,
  Play,
  CheckCircle,
  XCircle,
  MinusCircle,
  Bug,
} from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import {
  RunTestDialog,
  type RunStatus,
} from "@/components/test-cases/RunTestDialog";
import { IssueDialog } from "@/components/issues/IssueDialog";
import { PresenceAvatars } from "@/components/modules/PresenceAvatars";

interface LatestResult {
  status: RunStatus;
  runBy: { name: string };
}
interface TestCase {
  id: string;
  title: string;
  description: string | null;
  steps: string | null;
  expected: string | null;
  results: LatestResult[];
  _count: { issues: number };
}
interface Module {
  id: string;
  name: string;
  project: { id: string; name: string };
}

const statusIcon: Record<RunStatus, React.ReactNode> = {
  PASS: <CheckCircle className="h-4 w-4 text-green-600" />,
  FAIL: <XCircle className="h-4 w-4 text-red-600" />,
  BLOCKED: <MinusCircle className="h-4 w-4 text-amber-600" />,
};
const statusClass: Record<RunStatus, string> = {
  PASS: "status-pass",
  FAIL: "status-fail",
  BLOCKED: "status-blocked",
};

export default function ModulePage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const socket = useSocket();

  const [module, setModule] = useState<Module | null>(null);
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [runTarget, setRunTarget] = useState<TestCase | null>(null);
  const [issueTarget, setIssueTarget] = useState<{
    testCaseId: string;
    moduleId: string;
  } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    steps: "",
    expected: "",
  });
  const [creating, setCreating] = useState(false);

  const presence = usePresence(
    id,
    session?.user.id ?? "",
    session?.user.name ?? "",
  );

  const load = useCallback(() => {
    Promise.all([
      fetch(`/api/modules/${id}`).then((r) => r.json()),
      fetch(`/api/modules/${id}/test-cases?limit=100`).then((r) => r.json()),
    ]).then(([mod, tcs]) => {
      setModule(mod);
      setTestCases(tcs.data ?? []);
      setLoading(false);
    });
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Live updates: join project room + listen for test and issue events
  useEffect(() => {
    if (!socket || !module) return;
    socket.emit("join:project", module.project.id);
    socket.on(
      "module:testcase-updated",
      ({ testCaseId, status }: { testCaseId: string; status: RunStatus }) => {
        setTestCases((prev) =>
          prev.map((tc) =>
            tc.id === testCaseId
              ? { ...tc, results: [{ status, runBy: { name: "teammate" } }] }
              : tc,
          ),
        );
      },
    );
    return () => {
      socket.off("module:testcase-updated");
    };
  }, [socket, module]);

  async function addTestCase(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    const res = await fetch(`/api/modules/${id}/test-cases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      const tc = await res.json();
      setTestCases((p) => [
        ...p,
        { ...tc, results: [], _count: { issues: 0 } },
      ]);
      setShowForm(false);
      setForm({ title: "", description: "", steps: "", expected: "" });
      toast.success("Test case added");
    } else toast.error("Failed to add test case");
    setCreating(false);
  }

  const handleRunComplete = (
    tcId: string,
    status: RunStatus,
    openIssue: boolean,
  ) => {
    setTestCases((prev) =>
      prev.map((tc) =>
        tc.id === tcId
          ? {
              ...tc,
              results: [{ status, runBy: { name: session?.user.name ?? "" } }],
            }
          : tc,
      ),
    );
    if (openIssue && status === "FAIL") {
      setIssueTarget({ testCaseId: tcId, moduleId: id });
    }
    setRunTarget(null);
  };

  if (loading)
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  if (!module)
    return (
      <div className="text-center py-16 text-muted-foreground">
        Module not found
      </div>
    );

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground mb-1">
            <Link href="/projects" className="hover:underline">
              Projects
            </Link>{" "}
            /{" "}
            <Link
              href={`/projects/${module.project.id}`}
              className="hover:underline"
            >
              {module.project.name}
            </Link>{" "}
            /
          </p>
          <h1 className="text-xl font-bold">{module.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <PresenceAvatars users={presence} />
          <Link
            href={`/modules/${id}/issues`}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground border rounded-lg px-3 py-1.5 hover:bg-accent transition-colors"
          >
            <Bug className="h-4 w-4" /> Issues
          </Link>
          <button
            onClick={() => setShowForm((s) => !s)}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" /> Add Test
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={addTestCase}
          className="bg-card border rounded-xl p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold">New Test Case</h2>
          <input
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Title"
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <textarea
            value={form.steps}
            onChange={(e) => setForm((f) => ({ ...f, steps: e.target.value }))}
            placeholder="Steps (one per line)"
            rows={3}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          />
          <textarea
            value={form.expected}
            onChange={(e) =>
              setForm((f) => ({ ...f, expected: e.target.value }))
            }
            placeholder="Expected result"
            rows={2}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={creating}
              className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-60 flex items-center gap-2"
            >
              {creating && <Loader2 className="h-3 w-3 animate-spin" />} Add
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium hover:bg-accent transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Test cases table */}
      <div className="bg-card border rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/40">
              <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3 w-full">
                Test Case
              </th>
              <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3 whitespace-nowrap">
                Last Result
              </th>
              <th className="text-left text-xs font-medium text-muted-foreground px-4 py-3">
                Issues
              </th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {testCases.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="text-center py-12 text-sm text-muted-foreground"
                >
                  No test cases yet
                </td>
              </tr>
            )}
            {testCases.map((tc) => {
              const latest = tc.results[0];
              return (
                <tr
                  key={tc.id}
                  className="border-b last:border-0 hover:bg-muted/20 transition-colors"
                >
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-foreground">
                      {tc.title}
                    </p>
                    {tc.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-md">
                        {tc.description}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {latest ? (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${statusClass[latest.status]}`}
                      >
                        {statusIcon[latest.status]} {latest.status}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Not run
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs text-muted-foreground">
                      {tc._count.issues}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setRunTarget(tc)}
                      className="flex items-center gap-1.5 text-xs font-medium text-primary hover:bg-primary/10 px-2.5 py-1.5 rounded-lg transition-colors"
                    >
                      <Play className="h-3 w-3" /> Run
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {runTarget && (
        <RunTestDialog
          testCase={runTarget}
          onClose={() => setRunTarget(null)}
          onComplete={handleRunComplete}
        />
      )}
      {issueTarget && (
        <IssueDialog
          moduleId={issueTarget.moduleId}
          testCaseId={issueTarget.testCaseId}
          onClose={() => setIssueTarget(null)}
          onSaved={() => {
            setIssueTarget(null);
            toast.success("Issue logged");
          }}
        />
      )}
    </div>
  );
}
