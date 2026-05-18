import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const outDir = join(root, "dist", "extension");
const entries = [
  "manifest.json",
  "popup.html",
  "icons",
  "lib",
  "src",
];

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

for (const entry of entries) {
  await cp(join(root, entry), join(outDir, entry), { recursive: true });
}

console.log(`Built Chrome extension at ${outDir}`);
