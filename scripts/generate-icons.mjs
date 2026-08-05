// One-off icon rasterizer: turns the hand-authored Main-Logo.svg into the
// PNG sizes browsers/OSes actually require (SVG favicons/app icons aren't
// universally supported yet — PWA manifests and iOS home-screen icons in
// particular need real PNGs). Run with `node scripts/generate-icons.mjs`
// whenever Main-Logo.svg changes; the outputs are checked in, not built.
import sharp from "sharp";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";

const root = path.dirname(fileURLToPath(import.meta.url)) + "/..";
const svg = readFileSync(path.join(root, "Main-Logo.svg"));

const targets = [
  { out: "src/app/apple-icon.png", size: 180 },
  { out: "public/icons/icon-192.png", size: 192 },
  { out: "public/icons/icon-512.png", size: 512 },
  { out: "public/icons/maskable-512.png", size: 512 },
];

for (const { out, size } of targets) {
  await sharp(svg, { density: 384 })
    .resize(size, size)
    .png()
    .toFile(path.join(root, out));
  console.log(`wrote ${out} (${size}x${size})`);
}
