import { z } from "zod";

export const testStatuses = [
  "passed",
  "failed",
  "skipped",
  "timed-out",
  "unverified",
] as const;
export const testResultSchema = z.object({
  category: z.literal("internal"),
  timestamp: z.iso.datetime(),
  duration: z.number().nonnegative(),
  mode: z.enum(["all", "unit", "integration", "failed"]),
  log: z.string(),
  success: z.boolean(),
  commit: z
    .string()
    .regex(/^[a-f0-9]{40,64}$/)
    .optional(),
  cases: z.array(
    z.object({
      name: z.string(),
      file: z.string(),
      suite: z.enum(["Unit", "Integration"]),
      status: z.enum(testStatuses),
      duration: z.number().nonnegative().nullable(),
      rule: z.string().nullable(),
      error: z.string(),
    }),
  ),
});
export type TestRun = z.infer<typeof testResultSchema>;
export type TestCase = TestRun["cases"][number];
