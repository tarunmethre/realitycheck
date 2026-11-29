import { stat } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { chromium, errors } from "playwright";
import type { Browser, Page } from "playwright";
import { parse as parseYaml } from "yaml";
import { z } from "zod";

const selector = z.string().min(1).max(500);
const text = z.string().max(1000);
const stepSchema = z.union([
  z.strictObject({
    action: z.literal("navigate"),
    path: z.string().min(1).max(1000),
  }),
  z.strictObject({ action: z.enum(["click", "check"]), selector }),
  z.strictObject({ action: z.enum(["fill", "select"]), selector, value: text }),
  z.strictObject({ action: z.literal("wait"), ms: z.int().min(0).max(5000) }),
  z.strictObject({ action: z.literal("reload") }),
  z.strictObject({
    action: z.literal("download"),
    selector,
    extension: z
      .string()
      .regex(/^\.[a-zA-Z\d]{1,12}$/)
      .optional(),
  }),
  z.strictObject({ assert: z.literal("visible"), selector }),
  z.strictObject({
    assert: z.enum(["text", "inputValue", "persistence"]),
    selector,
    equals: text,
  }),
  z.strictObject({
    assert: z.literal("count"),
    selector,
    equals: z.int().min(0).max(100_000),
  }),
  z.strictObject({ assert: z.literal("url"), equals: text }),
  z.strictObject({
    assert: z.literal("httpStatus"),
    equals: z.int().min(100).max(599),
  }),
  z.strictObject({
    assert: z.literal("storage"),
    area: z.enum(["local", "session"]),
    key: text,
    equals: text,
  }),
  z.strictObject({
    assert: z.literal("network"),
    method: z.enum(["GET", "HEAD", "OPTIONS"]),
    path: text,
    status: z.int().min(100).max(599),
  }),
  z.strictObject({ assert: z.literal("downloadExists") }),
]);

export const contractSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  url: z.string().min(1).max(1000),
  steps: z.array(stepSchema).min(1).max(20),
});

export type Contract = z.infer<typeof contractSchema>;
type Step = Contract["steps"][number];
export type RuntimeStatus = "verified" | "failed" | "unverified";
export interface StepResult {
  index: number;
  kind: "action" | "assertion";
  operation: string;
  status: "passed" | "failed" | "skipped" | "timed-out" | "unverified";
  duration: number;
  expected: string;
  observation: string;
}
export interface RuntimeResult {
  category: "application";
  mode: "passive" | "contract";
  name: string;
  origin: string;
  status: RuntimeStatus;
  timestamp: string;
  duration: number;
  steps: StepResult[];
  network: {
    responses: number;
    failed: number;
    httpErrors: number;
    blocked: number;
  };
  pageErrors: number;
  interactiveElements: number | null;
}

export function parseContract(source: string): Contract {
  if (source.length > 25_000)
    throw new Error("Contracts must be under 25,000 characters.");
  try {
    return contractSchema.parse(parseYaml(source, { maxAliasCount: 0 }));
  } catch {
    throw new Error(
      "Expected a valid YAML or JSON functionality contract. Check the step names and fields.",
    );
  }
}

function loopback(input: string) {
  const url = new URL(input);
  if (
    url.protocol !== "http:" ||
    url.hostname !== "127.0.0.1" ||
    url.username ||
    url.password
  ) {
    throw new Error(
      "Runtime verification requires an HTTP URL on 127.0.0.1 without credentials.",
    );
  }
  return url;
}

function sameOrigin(input: string, base: URL) {
  const url = new URL(input, base);
  if (url.origin !== base.origin || url.username || url.password) {
    throw new Error("Runtime navigation must stay on the authorized origin.");
  }
  return url.href;
}

const interactions = new Set(["click", "check", "fill", "select", "download"]);
const outcome = new Set([
  "visible",
  "text",
  "inputValue",
  "count",
  "url",
  "storage",
  "persistence",
  "downloadExists",
]);

async function withBrowser<T>(
  run: (browser: Browser) => Promise<T>,
): Promise<T> {
  let browser;
  try {
    browser = await chromium.launch();
  } catch {
    throw new Error(
      "Chromium could not start. Install it with pnpm exec playwright install chromium and verify its system dependencies.",
    );
  }
  try {
    return await run(browser);
  } finally {
    await browser.close();
  }
}

async function run(url: URL, contract?: Contract): Promise<RuntimeResult> {
  const started = performance.now();
  const result: RuntimeResult = {
    category: "application",
    mode: contract ? "contract" : "passive",
    name: contract?.name ?? "Passive browser audit",
    origin: url.origin,
    status: "unverified",
    timestamp: new Date().toISOString(),
    duration: 0,
    steps: [],
    network: { responses: 0, failed: 0, httpErrors: 0, blocked: 0 },
    pageErrors: 0,
    interactiveElements: null,
  };

  const visit = async (page: Page, target: string) =>
    (
      await page.goto(sameOrigin(target, url), {
        waitUntil: "domcontentloaded",
      })
    )?.status() ?? null;
  await withBrowser(async (browser) => {
    const context = await browser.newContext({
      serviceWorkers: "block",
      acceptDownloads: Boolean(contract),
    });
    const responseKeys = new Set<string>();
    let latestStatus: number | null = null;
    let downloaded = false;
    let reloaded = false;

    await context.route("**/*", async (route) => {
      const request = route.request();
      if (
        new URL(request.url()).origin === url.origin &&
        ["GET", "HEAD", "OPTIONS"].includes(request.method())
      ) {
        try {
          const response = await route.fetch({
            maxRedirects: 0,
            timeout: 5000,
          });
          try {
            if (
              response.status() < 300 ||
              response.status() >= 400 ||
              !response.headers().location
            ) {
              await route.fulfill({ response });
              return;
            }
          } finally {
            await response.dispose();
          }
        } catch {
          await route.abort("failed").catch(() => {});
          return;
        }
      }
      result.network.blocked++;
      await route.abort("blockedbyclient").catch(() => {});
    });
    await context.routeWebSocket("**/*", (socket) => {
      result.network.blocked++;
      return socket.close();
    });
    context.on("response", (response) => {
      if (new URL(response.url()).origin !== url.origin) return;
      result.network.responses++;
      if (response.status() >= 400) result.network.httpErrors++;
      if (responseKeys.size < 1000)
        responseKeys.add(
          `${response.request().method()} ${new URL(response.url()).pathname} ${response.status()}`,
        );
    });
    context.on("requestfailed", () => {
      result.network.failed++;
    });
    const page = await context.newPage();
    page.setDefaultTimeout(3200);
    page.setDefaultNavigationTimeout(5000);
    page.on("pageerror", () => {
      result.pageErrors++;
    });
    page.on("dialog", (dialog) => void dialog.dismiss().catch(() => {}));
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) reloaded = false;
    });

    const check = async (assertion: Extract<Step, { assert: string }>) => {
      switch (assertion.assert) {
        case "visible":
          return await page.locator(assertion.selector).isVisible();
        case "text":
          return (
            (
              await page
                .locator(assertion.selector)
                .textContent({ timeout: 800 })
            )?.trim() === assertion.equals
          );
        case "inputValue":
          return (
            (await page
              .locator(assertion.selector)
              .inputValue({ timeout: 800 })) === assertion.equals
          );
        case "persistence":
          return (
            reloaded &&
            (await page
              .locator(assertion.selector)
              .inputValue({ timeout: 800 })) === assertion.equals
          );
        case "count":
          return (
            (await page.locator(assertion.selector).count()) ===
            assertion.equals
          );
        case "url":
          return page.url() === sameOrigin(assertion.equals, url);
        case "httpStatus":
          return latestStatus === assertion.equals;
        case "network":
          return responseKeys.has(
            `${assertion.method} ${assertion.path} ${assertion.status}`,
          );
        case "storage":
          return (
            (await page.evaluate(
              ({ area, key }) =>
                (area === "local" ? localStorage : sessionStorage).getItem(key),
              { area: assertion.area, key: assertion.key },
            )) === assertion.equals
          );
        case "downloadExists":
          return downloaded;
      }
    };

    async function action(step: Extract<Step, { action: string }>) {
      switch (step.action) {
        case "navigate":
          latestStatus = await visit(page, step.path);
          break;
        case "click":
          await page.locator(step.selector).click();
          break;
        case "check":
          await page.locator(step.selector).check();
          break;
        case "fill":
          await page.locator(step.selector).fill(step.value);
          break;
        case "select":
          await page.locator(step.selector).selectOption(step.value);
          break;
        case "wait":
          await delay(step.ms);
          break;
        case "reload":
          latestStatus =
            (await page.reload({ waitUntil: "domcontentloaded" }))?.status() ??
            null;
          reloaded = true;
          break;
        case "download": {
          const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.locator(step.selector).click(),
          ]);
          const path = await download.path();
          downloaded =
            path !== null &&
            (await stat(path)).size > 0 &&
            (!step.extension ||
              download
                .suggestedFilename()
                .toLowerCase()
                .endsWith(step.extension.toLowerCase()));
          if (!downloaded)
            return "The download was empty or its extension did not match.";
          break;
        }
      }
      return undefined;
    }

    try {
      latestStatus = await visit(page, url.href);
      result.interactiveElements = await page
        .locator("button, a[href], input, select, textarea, [role=button]")
        .count();
    } catch {
      result.steps.push({
        index: 0,
        kind: "action",
        operation: "navigate",
        status: "unverified",
        duration: 0,
        expected: "Load target",
        observation: "The authorized page did not load.",
      });
      return;
    }
    if (!contract) return;
    for (const [index, step] of contract.steps.entries()) {
      const assertion = "assert" in step;
      const operation = assertion ? step.assert : step.action;
      const startedStep = performance.now();
      const evidence: StepResult = {
        index: index + 1,
        kind: assertion ? "assertion" : "action",
        operation,
        status: "skipped",
        duration: 0,
        expected: assertion
          ? "Match the configured assertion"
          : "Complete the configured action",
        observation: "A previous step did not complete.",
      };
      if (result.steps.every(({ status }) => status === "passed")) {
        try {
          if (assertion) {
            const deadline = performance.now() + 3000;
            let matched = false;
            do {
              try {
                matched = await check(step);
              } catch (error) {
                if (!(error instanceof errors.TimeoutError)) throw error;
              }
              if (matched || performance.now() >= deadline) break;
              await delay(75);
            } while (performance.now() < deadline);
            evidence.status = matched ? "passed" : "failed";
            evidence.observation = matched
              ? "The observed outcome matched."
              : "The expected outcome was not observed within the assertion window.";
          } else {
            const mismatch = await action(step);
            evidence.status = mismatch ? "failed" : "passed";
            evidence.observation =
              mismatch ?? "The browser completed the action.";
          }
        } catch (error) {
          evidence.status =
            error instanceof errors.TimeoutError ? "timed-out" : "unverified";
          evidence.observation =
            evidence.status === "timed-out"
              ? "The browser operation timed out."
              : "The browser operation did not complete.";
        }
      }
      evidence.duration = Math.round(performance.now() - startedStep);
      result.steps.push(evidence);
    }
    if (result.steps.some(({ status }) => status === "failed"))
      result.status = "failed";
    else if (
      result.steps.every(({ status }) => status === "passed") &&
      result.steps.some(
        ({ kind, operation }) => kind === "assertion" && outcome.has(operation),
      )
    ) {
      result.status = "verified";
    }
  });
  result.duration = Math.round(performance.now() - started);
  return result;
}

export function auditUrl(input: string) {
  return run(loopback(input));
}

export function verifyContract(
  value: Contract,
  options: { allowInteractions?: boolean } = {},
) {
  const contract = contractSchema.parse(value);
  if (
    !options.allowInteractions &&
    contract.steps.some(
      (step) => "action" in step && interactions.has(step.action),
    )
  ) {
    throw new Error(
      "Explicitly authorize browser interactions to run this contract.",
    );
  }
  const target = loopback(contract.url);
  for (const step of contract.steps) {
    if ("action" in step && step.action === "navigate")
      sameOrigin(step.path, target);
    if ("assert" in step && step.assert === "url")
      sameOrigin(step.equals, target);
  }
  return run(target, contract);
}
