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
const findingStatuses = [
  "confirmed",
  "suspected",
  "unverified",
  "verified",
] as const;
export type FindingStatus = (typeof findingStatuses)[number];

const evidenceSchema = z.object({
  kind: z.enum(["ast", "assertion", "network", "dom"]),
  message: z.string(),
});
const findingSchema = z.object({
  id: z.string(),
  ruleId: z.string(),
  title: z.string(),
  description: z.string(),
  severity: z.enum(severities),
  confidence: z.enum(confidences),
  status: z.enum(findingStatuses),
  file: z.string().optional(),
  line: z.number().optional(),
  column: z.number().optional(),
  snippet: z.string().optional(),
  evidence: z.array(evidenceSchema),
  recommendation: z.string(),
});
export const scanResultSchema = z.object({
  schemaVersion: z.literal(1),
  framework: z.enum(frameworks),
  findings: z.array(findingSchema),
  diagnostics: z.array(z.object({ file: z.string(), message: z.string() })),
  statistics: z.object({
    discovered: z.number(),
    scanned: z.number(),
    skipped: z.number(),
    durationMs: z.number(),
    ruleExecutions: z.number().optional(),
  }),
});
export type Evidence = z.infer<typeof evidenceSchema>;
export type Finding = z.infer<typeof findingSchema>;
export type ScanResult = z.infer<typeof scanResultSchema>;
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
