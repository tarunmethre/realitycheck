import { access, readFile, readdir } from "node:fs/promises";
import { dirname, extname, resolve } from "node:path";

const ignored = new Set([
  ".git",
  "node_modules",
  "dist",
  ".realitycheck",
  "test-results",
  "playwright-report",
]);
const failures = [];
let checks = 0;
async function walk(root) {
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const path = resolve(root, entry.name);
    if (entry.isDirectory() && !ignored.has(entry.name)) await walk(path);
    if (!entry.isFile() || extname(path) !== ".md") continue;
    const text = await readFile(path, "utf8");
    for (const match of text.matchAll(/\]\(([^\s)]+)\)|\bsrc="([^"]+)"/g)) {
      const link = match[1] ?? match[2];
      if (/^(?:[a-z]+:|\/|#)/i.test(link)) continue;
      checks++;
      try {
        await access(
          resolve(dirname(path), decodeURIComponent(link.split("#")[0])),
        );
      } catch {
        failures.push(`${path}: ${link}`);
      }
    }
  }
}
await walk(process.cwd());
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else console.log(`Verified ${checks} local documentation links and assets.`);
