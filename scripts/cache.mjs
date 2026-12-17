import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = [
  "/",
  "/manifest.webmanifest",
  "/icon192.png",
  "/icon512.png",
  "/logo.svg",
  "/sky.webp",
  "/lagoon.webp",
  "/faces.webp",
  "/modes.webp",
  ...readdirSync("out/_next/static", { recursive: true })
    .filter((v) => /\.(css|js|woff2)$/.test(v))
    .map((v) => "/_next/static/" + v.replaceAll("\\", "/")),
];
const source = readFileSync("scripts/worker.js", "utf8");
const version = createHash("sha256").update(JSON.stringify(files) + source);
for (const file of files)
  version.update(readFileSync("out" + (file === "/" ? "/index.html" : file)));
const fingerprint = version.digest("hex").slice(0, 16);
writeFileSync(
  "out/sw.js",
  'const VERSION="skies-' +
    fingerprint +
    '", FILES=' +
    JSON.stringify(files) +
    ";\n" +
    source,
);
