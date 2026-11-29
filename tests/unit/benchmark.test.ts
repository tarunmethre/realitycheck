import { expect, test } from "vitest";
import { runBenchmark } from "../../packages/core/dist/index.js";

test("RealityBench executes basic and realistic fixtures with unique labels and matching source evidence", () => {
  const result = runBenchmark();
  expect(result.cases).toHaveLength(20);
  expect(new Set(result.cases.map(({ fixtureId }) => fixtureId)).size).toBe(20);
  expect(result.offTargetCount).toBe(0);
  for (const fixture of result.cases.filter(({ expected }) => expected))
    expect(fixture.observedLines).toContain(fixture.expectedLine);
  expect(result.byDifficulty.map(({ tp, tn }) => [tp, tn])).toEqual([
    [5, 5],
    [5, 5],
  ]);
  expect(result.duration).toBeGreaterThan(0);
  expect(result.tp + result.fp + result.tn + result.fn).toBe(
    result.cases.length,
  );
  expect(result).toMatchObject({
    tp: 10,
    tn: 10,
    fp: 0,
    fn: 0,
    precision: 1,
    recall: 1,
    f1: 1,
  });
});
