import { expect, test } from "vitest";
import { runBenchmark } from "../../packages/core/dist/index.js";

test("RealityBench executes one positive and negative case per rule", () => {
  const result = runBenchmark();
  expect(result.cases).toHaveLength(10);
  expect(result.duration).toBeGreaterThan(0);
  expect(result.tp + result.fp + result.tn + result.fn).toBe(
    result.cases.length,
  );
  expect(result).toMatchObject({
    tp: 5,
    tn: 5,
    fp: 0,
    fn: 0,
    precision: 1,
    recall: 1,
    f1: 1,
  });
});
