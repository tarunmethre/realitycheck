import { expect, test } from "@playwright/test";

test("runs an audit, inspects evidence and exercises the responsive workspace", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.getByText("Local engine connected")).toBeVisible();
  await page.getByRole("link", { name: "Skip to content" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "New audit" })
    .click();
  await page.getByRole("button", { name: "Broken React example" }).click();
  await page.getByRole("button", { name: "Run static audit" }).click();
  await expect(page.getByText("Scan complete")).toBeVisible();
  await expect(page.getByText("5 rule executions")).toBeVisible();
  if (process.env.UPDATE_DASHBOARD_IMAGES) {
    await page.screenshot({
      path: "docs/assets/dashboard-overview.png",
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "View all" }).click();
  await page
    .getByRole("searchbox", { name: "Search findings" })
    .fill("Navigation");
  await expect(
    page.getByRole("heading", { name: "Results (1)" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Placeholder navigation" }),
  ).toBeVisible();
  await expect(
    page.getByText("The resolved href", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Filter severity" })
    .selectOption("critical");
  await expect(page.getByText("No findings match")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Filter severity" })
    .selectOption("");
  await page.getByRole("searchbox", { name: "Search findings" }).clear();
  await page.getByRole("checkbox", { name: "Group by file" }).check();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("link", { name: "HTML report" }).click();
  expect((await downloaded).suggestedFilename()).toBe("realitycheck.html");

  await page.getByRole("button", { name: /Theme: system/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("heading", { name: "Findings", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(
    page.getByRole("button", { name: "Expand sidebar" }),
  ).toBeVisible();
  if (process.env.UPDATE_DASHBOARD_IMAGES) {
    await page.screenshot({
      path: "docs/assets/dashboard-mobile.png",
      fullPage: true,
    });
  }
  expect(errors).toEqual([]);
});

test("executes Vitest and renders actual cases, sorting, details and export", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Test results" })
    .click();
  await page.getByRole("button", { name: "Run all tests" }).click();
  await expect(page.getByText("Vitest passed", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByRole("heading", { name: /^Cases \([1-9]/ }),
  ).toBeVisible();
  if (process.env.UPDATE_DASHBOARD_IMAGES) {
    await page.screenshot({ path: "docs/assets/dashboard-tests.png" });
  }
  await page
    .getByRole("combobox", { name: "Filter test suite" })
    .selectOption("Unit");
  await page
    .getByRole("combobox", { name: "Sort tests" })
    .selectOption("duration");
  await page
    .getByRole("combobox", { name: "Group tests" })
    .selectOption("file");
  await page.getByRole("searchbox", { name: "Search tests" }).fill("RC001");
  await page.locator("summary").filter({ hasText: "RC001" }).first().click();
  await expect(
    page
      .locator("details[open]")
      .getByText("Recorded by Vitest", { exact: false }),
  ).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export results" }).click();
  expect((await downloaded).suggestedFilename()).toBe(
    "realitycheck-tests.json",
  );
});

test("runs RealityBench and rejects unsafe paths and malformed reports", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "RealityBench" })
    .click();
  await page.getByRole("button", { name: "Run benchmark" }).click();
  await expect(
    page.getByRole("heading", { name: "Confusion matrix" }),
  ).toBeVisible();
  await expect(
    page.getByText("20 labeled cases", { exact: false }),
  ).toBeVisible();
  expect(
    (
      await request.get("/api/state", {
        headers: { Origin: "https://example.com" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (await request.post("/api/tests", { data: { mode: "all" } })).status(),
  ).toBe(403);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "New audit" })
    .click();
  await page
    .getByRole("textbox", { name: "Path relative to authorized directory" })
    .fill("../");
  await page.getByRole("button", { name: "Run static audit" }).click();
  await expect(page.getByRole("alert")).toContainText("authorized directory");
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByRole("alert")).toContainText("schema version 1");
  const state = await (await request.get("/api/state")).json();
  const importTarget = "examples/working-react-app";
  expect(
    (
      await request.post("/api/audit", {
        headers: { "X-RealityCheck-Key": state.key },
        data: {
          path: importTarget,
          rules: ["RC001"],
          severity: "info",
          exclude: [],
        },
      })
    ).status(),
  ).toBe(202);
  await expect
    .poll(
      async () =>
        (await (await request.get("/api/state")).json()).audits[0]?.path,
    )
    .toBe(importTarget);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "New audit" })
    .click();
  await page.getByRole("button", { name: "Broken React example" }).click();
  await page.getByRole("button", { name: "Run static audit" }).click();
  await expect(page.getByText("Scan complete")).toBeVisible();
  await expect
    .poll(async () => {
      const response = await request.get("/api/state");
      return (await response.json()).audits[0]?.findings;
    })
    .toBe(5);
  const latest = await (await request.get("/api/state")).json();
  const audit = await (
    await request.get(`/api/audit/${latest.audits[0].id}`)
  ).json();
  audit.report.findings[0].title = "<img src=x onerror=alert(1)>";
  await page.locator("input[type=file]").setInputFiles({
    name: "import.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(audit.report)),
  });
  await expect(page.getByText("<img src=x onerror=alert(1)>")).toBeVisible();
  await expect(page.locator("img")).toHaveCount(0);
});

test("selects and cancels a real suite and compares saved audit results", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Test results" })
    .click();
  await page
    .getByRole("combobox", { name: "Suite to run" })
    .selectOption("integration");
  await page.getByRole("button", { name: "Run selected suite" }).click();
  await page.getByRole("button", { name: "Cancel tests" }).click();
  await expect(page.getByText("Execution cancelled")).toBeVisible();

  const state = await (await request.get("/api/state")).json();
  const ids: string[] = [];
  for (const severity of ["info", "high"]) {
    const expected = severity === "info" ? 5 : 2;
    expect(
      (
        await request.post("/api/audit", {
          headers: { "X-RealityCheck-Key": state.key },
          data: {
            path: "examples/broken-react-app",
            rules: ["RC001", "RC002", "RC005", "RC008", "RC010"],
            severity,
            exclude: [],
          },
        })
      ).status(),
    ).toBe(202);
    await expect
      .poll(async () => {
        const latest = await (await request.get("/api/state")).json();
        return (
          latest.job.status === "completed" &&
          latest.audits[0].findings === expected
        );
      })
      .toBe(true);
    const latest = await (await request.get("/api/state")).json();
    ids.push(latest.audits[0].id);
  }
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Scan history" })
    .click();
  await page.getByRole("combobox", { name: "Baseline" }).selectOption(ids[0]!);
  await page
    .getByRole("combobox", { name: "Comparison" })
    .selectOption(ids[1]!);
  await page.getByRole("button", { name: "Compare scans" }).click();
  await expect(page.getByText("Resolved (3)", { exact: true })).toBeVisible();
  await expect(page.getByText("Unchanged (2)", { exact: true })).toBeVisible();
});
