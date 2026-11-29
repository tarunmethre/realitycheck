import { performance } from "node:perf_hooks";
import { parseSource } from "@realitycheck/parser";
import { rules, runRule } from "@realitycheck/rules";
import { advancedFixtures } from "./benchmark-fixtures.js";

const introductoryFixtures = [
  [
    "RC001",
    true,
    "Empty download callback",
    "const download = () => {}; <button onClick={download}>Download</button>;",
  ],
  [
    "RC001",
    false,
    "Imported callback",
    "import download from './download'; <button onClick={download}>Download</button>;",
  ],
  ["RC002", true, "Fixed revenue", "const revenue = 15000; <p>{revenue}</p>;"],
  [
    "RC002",
    false,
    "Computed revenue",
    "const revenue = getRevenue(); <p>{revenue}</p>;",
  ],
  ["RC005", true, "Placeholder link", '<a href="#">Profile</a>;'],
  ["RC005", false, "Section navigation", '<a href="#profile">Profile</a>;'],
  ["RC008", true, "Swallowed exception", "try { run(); } catch {}"],
  [
    "RC008",
    false,
    "Handled exception",
    "try { run(); } catch (error) { report(error); }",
  ],
  [
    "RC010",
    true,
    "Export stub",
    'function exportFile() { throw new Error("Not implemented"); }',
  ],
  [
    "RC010",
    false,
    "Input validation",
    'function exportFile() { if (!ready()) throw new Error("Invalid input"); save(); }',
  ],
] as const;

const fixtures = [
  ...introductoryFixtures.map(([id, expected, name, source], index) => ({
    fixtureId: `basic-${index + 1}`,
    id,
    expected,
    name,
    source,
    difficulty: "basic" as const,
    framework: "react" as const,
    expectedLine: expected ? 1 : null,
    rationale: name,
  })),
  ...advancedFixtures,
];

function score(cases: { expected: boolean; detected: boolean }[]) {
  const tp = cases.filter(
    ({ expected, detected }) => expected && detected,
  ).length;
  const fp = cases.filter(
    ({ expected, detected }) => !expected && detected,
  ).length;
  const tn = cases.filter(
    ({ expected, detected }) => !expected && !detected,
  ).length;
  const fn = cases.filter(
    ({ expected, detected }) => expected && !detected,
  ).length;
  const precision = tp + fp ? tp / (tp + fp) : null;
  const recall = tp + fn ? tp / (tp + fn) : null;
  const f1 = 2 * tp + fp + fn ? (2 * tp) / (2 * tp + fp + fn) : null;
  return { tp, fp, tn, fn, precision, recall, f1 };
}

export function runBenchmark() {
  const timestamp = new Date().toISOString();
  const start = performance.now();
  const cases = fixtures.map((fixture) => {
    const { id, source, framework, expected, expectedLine } = fixture;
    const rule = rules.find(({ id: candidate }) => candidate === id);
    if (!rule) throw new Error(`Unknown benchmark rule: ${id}`);
    const file = framework === "react" ? "fixture.tsx" : "fixture.ts";
    const matches = runRule(
      rule,
      { file, source, framework, options: {} },
      parseSource(source, file),
    );
    const detected = expected
      ? matches.some(({ line }) => line === expectedLine)
      : matches.length > 0;
    const observedLines = [...new Set(matches.map(({ line }) => line ?? null))];
    const offTargetCount = expected
      ? observedLines.filter((line) => line !== expectedLine).length
      : 0;
    return { ...fixture, detected, observedLines, offTargetCount };
  });
  const duration = performance.now() - start;
  return {
    timestamp,
    cases,
    duration,
    averageDuration: duration / cases.length,
    ...score(cases),
    offTargetCount: cases.reduce(
      (total, fixture) => total + fixture.offTargetCount,
      0,
    ),
    processPeakRssKiB: process.resourceUsage().maxRSS,
    byDifficulty: (["basic", "advanced"] as const).map((difficulty) => ({
      difficulty,
      ...score(cases.filter((fixture) => fixture.difficulty === difficulty)),
    })),
    byFramework: (["react", "vanilla"] as const).map((framework) => ({
      framework,
      ...score(cases.filter((fixture) => fixture.framework === framework)),
    })),
    byRule: rules.map(({ id }) => ({
      id,
      ...score(cases.filter((fixture) => fixture.id === id)),
    })),
  };
}
