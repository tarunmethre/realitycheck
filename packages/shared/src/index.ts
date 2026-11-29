import { z } from "zod";

export const severities = [
  "info",
  "low",
  "medium",
  "high",
  "critical",
] as const;
export const confidences = ["low", "medium", "high"] as const;
export const frameworks = ["react", "next", "express", "vanilla"] as const;
export type Severity = (typeof severities)[number];
export type Confidence = (typeof confidences)[number];
export type Framework = (typeof frameworks)[number];
export type FindingStatus =
  "confirmed" | "suspected" | "unverified" | "verified";

export interface Evidence {
  kind: "ast" | "assertion" | "network" | "dom";
  message: string;
}
export interface Finding {
  id: string;
  ruleId: string;
  title: string;
  description: string;
  severity: Severity;
  confidence: Confidence;
  status: FindingStatus;
  file?: string;
  line?: number;
  column?: number;
  snippet?: string;
  evidence: Evidence[];
  recommendation: string;
}
export interface ScanResult {
  schemaVersion: 1;
  framework: Framework;
  findings: Finding[];
  diagnostics: { file: string; message: string }[];
  statistics: {
    discovered: number;
    scanned: number;
    skipped: number;
    durationMs: number;
    ruleExecutions?: number;
  };
}
export type Reporter = (result: ScanResult) => string;

const level = z.enum(["off", "warn", "error"]);
export const configSchema = z.strictObject({
  framework: z.enum(["auto", ...frameworks]).default("auto"),
  include: z.array(z.string().min(1)).default([]),
  exclude: z.array(z.string().min(1)).default([]),
  includeTests: z.boolean().default(false),
  maxFileBytes: z.int().min(1).max(50_000_000).default(1_000_000),
  concurrency: z.int().min(1).max(32).default(8),
  rules: z
    .record(
      z.string(),
      z.union([
        level,
        z.strictObject({
          level,
          options: z.record(z.string(), z.unknown()).default({}),
        }),
      ]),
    )
    .default({}),
  report: z
    .strictObject({
      format: z
        .enum(["terminal", "json", "markdown", "sarif", "html"])
        .default("terminal"),
      outputDir: z.string().min(1).optional(),
    })
    .default({ format: "terminal" }),
});
export type RealityCheckConfig = z.infer<typeof configSchema>;

export { testResultSchema, testStatuses } from "./test-results.js";
export type { TestRun, TestCase } from "./test-results.js";
