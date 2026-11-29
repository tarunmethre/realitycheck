import type { ScanResult, Severity, TestRun } from "@realitycheck/shared";
export { testStatuses as statuses } from "@realitycheck/shared";
export type { TestRun, TestCase } from "@realitycheck/shared";
import type { RuntimeResult } from "@realitycheck/runtime";
import { scanResultSchema } from "@realitycheck/shared";

export const reportSchema = scanResultSchema.extend({
  findings: scanResultSchema.shape.findings.max(25_000),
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
