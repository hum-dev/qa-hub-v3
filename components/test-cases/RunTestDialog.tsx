"use client";
import { useState } from "react";
import { X, Loader2, CheckCircle, XCircle, MinusCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface TestCase {
  id: string;
  title: string;
  steps: string | null;
  expected: string | null;
}
export type RunStatus = "PASS" | "FAIL" | "BLOCKED";

interface Props {
  testCase: TestCase;
  onClose: () => void;
  onComplete: (id: string, status: RunStatus, openIssue: boolean) => void;
}

const OPTIONS: {
  value: RunStatus;
  label: string;
  icon: React.ReactNode;
  base: string;
  active: string;
}[] = [
  {
    value: "PASS",
    label: "Pass",
    icon: <CheckCircle className="h-5 w-5" />,
    base: "border-green-200  text-green-700  bg-green-50",
    active:
      "border-green-500  text-green-800  bg-green-100  ring-2 ring-green-300",
  },
  {
    value: "FAIL",
    label: "Fail",
    icon: <XCircle className="h-5 w-5" />,
    base: "border-red-200    text-red-700    bg-red-50",
    active:
      "border-red-500    text-red-800    bg-red-100    ring-2 ring-red-300",
  },
  {
    value: "BLOCKED",
    label: "Blocked",
    icon: <MinusCircle className="h-5 w-5" />,
    base: "border-amber-200  text-amber-700  bg-amber-50",
    active:
      "border-amber-500  text-amber-800  bg-amber-100  ring-2 ring-amber-300",
  },
];

export function RunTestDialog({ testCase, onClose, onComplete }: Props) {
  const [status, setStatus] = useState<RunStatus | null>(null);
  const [comment, setComment] = useState("");
  const [logIssue, setLogIssue] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function pickStatus(s: RunStatus) {
    setStatus(s);
    if (s === "FAIL") setLogIssue(true);
    else setLogIssue(false);
  }

  async function submit() {
    if (!status) return;
    setSubmitting(true);
    const res = await fetch(`/api/test-cases/${testCase.id}/results`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, comment: comment || undefined }),
    });
    if (res.ok) {
      toast.success(`Test marked as ${status}`);
      onComplete(testCase.id, status, logIssue);
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error ?? "Failed to save result");
    }
    setSubmitting(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div>
            <p className="text-xs text-muted-foreground">Running test</p>
            <h2 className="font-semibold text-foreground mt-0.5">
              {testCase.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            title="Close dialog"
            className="h-8 w-8 rounded-lg hover:bg-accent flex items-center justify-center transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Steps */}
          {testCase.steps && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1.5">
                Steps
              </p>
              <pre className="text-xs text-foreground bg-muted/40 rounded-lg p-3 whitespace-pre-wrap leading-relaxed font-sans">
                {testCase.steps}
              </pre>
            </div>
          )}

          {/* Expected */}
          {testCase.expected && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1.5">
                Expected result
              </p>
              <p className="text-xs text-foreground bg-muted/40 rounded-lg p-3">
                {testCase.expected}
              </p>
            </div>
          )}

          {/* Result picker */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Result <span className="text-red-500">*</span>
            </p>
            <div className="grid grid-cols-3 gap-2">
              {OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => pickStatus(opt.value)}
                  className={cn(
                    "flex items-center justify-center gap-2 border rounded-xl px-3 py-3 text-sm font-medium transition-all",
                    status === opt.value ? opt.active : opt.base,
                  )}
                >
                  {opt.icon} {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Comment */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1.5">
              Comment (optional)
            </p>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Add any notes about this test run…"
              rows={2}
              className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            />
          </div>

          {/* Log issue checkbox — only when FAIL */}
          {status === "FAIL" && (
            <label className="flex items-center gap-2.5 text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={logIssue}
                onChange={(e) => setLogIssue(e.target.checked)}
                className="rounded border-gray-300 text-primary focus:ring-primary"
              />
              <span>Log an issue for this failure</span>
            </label>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg hover:bg-accent transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!status || submitting}
            className="bg-primary text-white px-5 py-2 rounded-lg text-sm font-medium
                       hover:bg-primary/90 disabled:opacity-60 flex items-center gap-2 transition-colors"
          >
            {submitting && <Loader2 className="h-3 w-3 animate-spin" />}
            Save Result
          </button>
        </div>
      </div>
    </div>
  );
}
