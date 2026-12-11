import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = fileURLToPath(new URL("../../src/", import.meta.url));
const domain = join(root, "domain");
async function walk(dir) {
  const files = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      files.map((entry) => {
        const path = join(dir, entry.name);
        return entry.isDirectory() ? walk(path) : path;
      }),
    )
  ).flat();
}

test("领域层不引用浏览器全局对象、不向界面或平台层反向依赖", async () => {
  for (const file of await walk(domain)) {
    const code = await readFile(file, "utf8");
    assert.doesNotMatch(
      code,
      /\b(?:document|window|navigator|localStorage|requestAnimationFrame)\b/,
      file,
    );
    for (const match of code.matchAll(/\bfrom\s+["'](\.[^"']+)["']/g)) {
      assert.ok(resolve(file, "..", match[1]).startsWith(domain + sep), file);
    }
  }
});
