import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distHtmlPath = path.join(rootDir, 'dist', 'index.html');
const assetsDir = path.join(rootDir, 'public', 'assets');
const outHtmlPath = path.join(rootDir, 'City-GIS-Flyover-Standalone.html');

const ACTIVE_ASSETS = [
  { key: '/assets/suv.glb',     file: 'suv.glb',     mime: 'model/gltf-binary' },
  { key: '/assets/sedan.glb',   file: 'sedan.glb',   mime: 'model/gltf-binary' },
  { key: '/assets/tree.glb',    file: 'tree.glb',    mime: 'model/gltf-binary' },
  { key: '/assets/hdr.hdr',     file: 'hdr.hdr',     mime: 'application/octet-stream' },
  { key: '/assets/sky.hdr',     file: 'sky.hdr',     mime: 'application/octet-stream' },
  { key: '/assets/asphalt.jpg', file: 'asphalt.jpg', mime: 'image/jpeg' },
  { key: '/assets/pave.jpg',    file: 'pave.jpg',    mime: 'image/jpeg' },
  { key: '/assets/norm.jpg',    file: 'norm.jpg',    mime: 'image/jpeg' },
  { key: '/assets/leaf.png',    file: 'leaf.png',    mime: 'image/png' },
];

let html = fs.readFileSync(distHtmlPath, 'utf8');
html = html.replace(/<script type="module" crossorigin>/g, '<script type="module">');

const entries = [];
let rawTotal = 0;
for (const a of ACTIVE_ASSETS) {
  const buf = fs.readFileSync(path.join(assetsDir, a.file));
  rawTotal += buf.length;
  entries.push(`${JSON.stringify(a.key)}:{mime:${JSON.stringify(a.mime)},b64:${JSON.stringify(buf.toString('base64'))}}`);
}

const embeddedScript = `<script>window.__EMBEDDED_ASSETS__={${entries.join(',')}};</script>\n`;
const marker = '<script type="module">';
const idx = html.lastIndexOf(marker);
const standaloneHtml = html.slice(0, idx) + embeddedScript + html.slice(idx);
fs.writeFileSync(outHtmlPath, standaloneHtml, 'utf8');

console.log(`Packed standalone GIS flyover: ${outHtmlPath}`);
console.log(`Embedded ${ACTIVE_ASSETS.length} binary assets (${(rawTotal/1048576).toFixed(2)} MB raw) -> ${(fs.statSync(outHtmlPath).size/1048576).toFixed(2)} MB total HTML.`);
