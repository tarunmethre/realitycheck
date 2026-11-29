import { resolve } from "node:path";
import { expect, test } from "vitest";

test("runner exit and assertion failures override an optimistic Vitest summary", async () => {
  const entry = new URL(
    "../../apps/dashboard/server/results.mjs",
    import.meta.url,
  );
  const { normalizeResults } = await import(entry.href);
  const root = process.cwd();
  const report = {
    success: true,
    testResults: [
      {
        name: resolve("tests/unit/fixture.test.ts"),
        assertionResults: [{ status: "passed", fullName: "passes" }],
      },
    ],
  };
  const metadata = {
    timestamp: new Date().toISOString(),
    duration: 1,
    mode: "unit",
    log: "",
  };
  expect(normalizeResults(report, root, metadata, 0)).toMatchObject({
    success: true,
  });
  expect(normalizeResults(report, root, metadata, 1)).toMatchObject({
    success: false,
  });
  expect(
    normalizeResults(
      {
        ...report,
        testResults: [
          {
            ...report.testResults[0],
            assertionResults: [{ status: "failed", fullName: "fails" }],
          },
        ],
      },
      root,
      metadata,
      0,
    ),
  ).toMatchObject({ success: false });
});
