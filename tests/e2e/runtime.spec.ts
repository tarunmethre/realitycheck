import { expect, test } from "@playwright/test";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import {
  auditUrl,
  parseContract,
  verifyContract,
} from "../../packages/runtime/dist/index.js";

const app = `<!doctype html><html lang="en"><title>Runtime fixture</title>
<h1>Order workspace</h1><label>Display name <input id="name"></label>
<button id="save">Save locally</button><button id="post">Write request</button>
<a id="export" download="orders.csv" href="data:text/csv,id%0A1">Export data</a>
<a id="external" href="/redirect">External redirect</a>
<script>
document.querySelector("#name").value = localStorage.getItem("name") || "";
document.querySelector("#save").onclick = () => localStorage.setItem("name", document.querySelector("#name").value);
document.querySelector("#post").onclick = () => { fetch("/write", {method: "POST"}).catch(() => {}); };
</script></html>`;

async function serve(handler: RequestListener) {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
}

test("executes a browser persistence and download contract and blocks write requests", async () => {
  let writes = 0;
  let redirects = 0;
  const other = await serve((_req, res) => {
    redirects++;
    res.end("outside");
  });
  const local = await serve((req, res) => {
    if (req.method === "POST") writes++;
    if (req.url === "/redirect") {
      res.writeHead(302, { Location: other.url });
      res.end();
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(app);
  });
  try {
    const contract = parseContract(`name: Save and export locally
url: ${local.url}
steps:
  - action: fill
    selector: "#name"
    value: Tester
  - action: click
    selector: "#save"
  - action: reload
  - assert: persistence
    selector: "#name"
    equals: Tester
  - action: download
    selector: "#export"
    extension: ".csv"
  - assert: downloadExists
  - action: click
    selector: "#post"
  - action: wait
    ms: 150
`);
    expect(() => verifyContract(contract)).toThrow(/authorize/);
    const result = await verifyContract(contract, { allowInteractions: true });
    expect(result.status, JSON.stringify(result)).toBe("verified");
    expect(result.steps).toHaveLength(8);
    expect(result.network.blocked).toBeGreaterThan(0);
    expect(writes).toBe(0);

    const redirect = await auditUrl(local.url + "/redirect");
    expect(redirect.network.blocked).toBeGreaterThan(0);
    expect(redirects).toBe(0);
    expect(redirect.status).toBe("unverified");
    const statusOnly = await verifyContract({
      name: "Status only",
      url: local.url,
      steps: [{ assert: "httpStatus", equals: 200 }],
    });
    expect(statusOnly.steps[0]?.status).toBe("passed");
    expect(statusOnly.status).toBe("unverified");
    const failure = await verifyContract({
      name: "Incorrect number of buttons",
      url: local.url,
      steps: [{ assert: "count", selector: "button", equals: 100 }],
    });
    expect(failure.status).toBe("failed");
    expect(failure.steps[0]?.status).toBe("failed");
  } finally {
    await Promise.all([local.close(), other.close()]);
  }
});

test("shows actual runtime contract evidence in the dashboard", async ({
  page,
}) => {
  const local = await serve((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(app);
  });
  try {
    await page.goto("/");
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Runtime verification" })
      .click();
    await page
      .getByRole("combobox", { name: "Run type" })
      .selectOption("contract");
    await page.getByRole("textbox", { name: "Contract YAML or JSON" })
      .fill(`name: Local heading contract
url: ${local.url}
steps:
  - assert: text
    selector: h1
    equals: Order workspace`);
    await page.getByRole("button", { name: "Run contract" }).click();
    await expect(
      page.getByRole("heading", { name: "Local heading contract" }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Verified", { exact: true })).toBeVisible();
    await page.locator("summary").filter({ hasText: "1. Text" }).click();
    await expect(
      page.getByText("The observed outcome matched.", { exact: false }),
    ).toBeVisible();
    if (process.env.UPDATE_DASHBOARD_IMAGES) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.screenshot({
        path: "docs/assets/dashboard-runtime.png",
        fullPage: true,
      });
    }
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Test results" })
      .click();
    await page
      .getByRole("combobox", { name: "Results category" })
      .selectOption("contracts");
    await expect(
      page.getByRole("heading", { name: "Local heading contract" }),
    ).toBeVisible();
  } finally {
    await local.close();
  }
});

test("waits for delayed DOM evidence and separates missing elements from action timeouts", async () => {
  const local = await serve((_req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<main></main><script>setTimeout(() => { document.querySelector("main").innerHTML = "<h1>Ready</h1>"; }, 1200);</script>',
    );
  });
  try {
    const delayed = await verifyContract({
      url: local.url,
      name: "Delayed heading",
      steps: [{ assert: "text", selector: "h1", equals: "Ready" }],
    });
    expect(delayed.status).toBe("verified");
    const absent = await verifyContract({
      url: local.url,
      name: "Missing receipt",
      steps: [{ assert: "text", selector: "#receipt", equals: "Paid" }],
    });
    expect(absent.status).toBe("failed");
    expect(absent.steps[0]?.status).toBe("failed");
  } finally {
    await local.close();
  }
});

test("confirms bad download output as a failed contract", async () => {
  const local = await serve((_req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<a id="empty" download="empty.csv" href="data:text/csv,">Empty</a><a id="wrong" download="report.txt" href="data:text/plain,content">Wrong suffix</a>',
    );
  });
  try {
    for (const selector of ["#empty", "#wrong"]) {
      const result = await verifyContract(
        {
          url: local.url,
          name: "CSV download",
          steps: [
            { action: "download", selector, extension: ".csv" },
            { assert: "downloadExists" },
          ],
        },
        { allowInteractions: true },
      );
      expect(result.status).toBe("failed");
      expect(result.steps.map(({ status }) => status)).toEqual([
        "failed",
        "skipped",
      ]);
    }
  } finally {
    await local.close();
  }
});

test("a reload on one page cannot verify persistence on another page", async () => {
  const local = await serve((_req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end('<input id="profile" value="Example">');
  });
  try {
    const result = await verifyContract({
      url: local.url,
      name: "Persistence on different document",
      steps: [
        { action: "reload" },
        { action: "navigate", path: "/other" },
        { assert: "persistence", selector: "#profile", equals: "Example" },
      ],
    });
    expect(result.status).toBe("failed");
  } finally {
    await local.close();
  }
});
