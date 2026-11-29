import type { ScanResult, Severity, TestRun } from "@realitycheck/shared";
export { testStatuses as statuses } from "@realitycheck/shared";
export type { TestRun, TestCase } from "@realitycheck/shared";
import type { RuntimeResult } from "@realitycheck/runtime";
import { z } from "zod";

const levels = ["info", "low", "medium", "high", "critical"] as const;
export const reportSchema = z.object({
  schemaVersion: z.literal(1),
  framework: z.enum(["react", "next", "express", "vanilla"]),
  findings: z
    .array(
      z.object({
        id: z.string(),
        ruleId: z.string(),
        title: z.string(),
        description: z.string(),
        severity: z.enum(levels),
        confidence: z.enum(["high", "medium", "low"]),
        status: z.enum(["confirmed", "suspected", "unverified", "verified"]),
        file: z.string().optional(),
        line: z.number().optional(),
        column: z.number().optional(),
        snippet: z.string().optional(),
        evidence: z.array(
          z.object({
            kind: z.enum(["ast", "assertion", "network", "dom"]),
            message: z.string(),
          }),
        ),
        recommendation: z.string(),
      }),
    )
    .max(25_000),
  diagnostics: z.array(z.object({ file: z.string(), message: z.string() })),
  statistics: z.object({
    discovered: z.number(),
    scanned: z.number(),
    skipped: z.number(),
    durationMs: z.number(),
    ruleExecutions: z.number().optional(),
  }),
});
export type Audit = {
  id: string;
  path: string;
  timestamp: string | null;
  commit?: string;
  report: ScanResult;
};
export type AuditSummary = Omit<Audit, "report"> & {
  framework: string;
  findings: number;
  duration: number;
};
export type Rule = {
  id: string;
  name: string;
  severity: Severity;
  description: string;
  recommendation: string;
};
export type Job = {
  kind: "audit" | "tests" | "runtime";
  id: string;
  status: "running" | "saving" | "failed" | "cancelled" | "completed";
  detail: string;
};
export type Scores = {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  precision: number | null;
  recall: number | null;
  f1: number | null;
};
export type Benchmark = Scores & {
  timestamp: string;
  duration: number;
  averageDuration: number;
  byRule: (Scores & { id: string })[];
  cases: {
    id: string;
    expected: boolean;
    detected: boolean;
    name: string;
    source: string;
  }[];
};
export type State = {
  root: string;
  job: Job | null;
  audits: AuditSummary[];
  testRun: TestRun | null;
  benchmark: Benchmark | null;
  runtime: RuntimeResult | null;
  key?: string;
  rules?: Rule[];
};

export function download(value: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const date = (value: string | null) =>
  value ? new Date(value).toLocaleString() : "Imported report";
export const ms = (value: number) =>
  value >= 1000 ? `${(value / 1000).toFixed(2)} s` : `${Math.round(value)} ms`;
export const percentage = (value: number | null) =>
  value === null ? "—" : `${(value * 100).toFixed(1)}%`;
