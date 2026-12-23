import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const skipDirs = new Set(['.git', 'node_modules', 'coverage']);

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.name !== '.assistant' && entry.name !== '.github') continue;
    if (skipDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, results);
    else if (entry.isFile() && entry.name.endsWith('.md')) results.push(full);
  }
  return results;
}

function stripCode(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/~~~[\s\S]*?~~~/g, '')
    .replace(/`[^`\n]*`/g, '');
}

const linkPattern = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const files = walk(root);
const broken = [];

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');
  const text = stripCode(raw);
  let match;
  while ((match = linkPattern.exec(text)) !== null) {
    let target = match[1].trim().replace(/^<|>$/g, '');
    if (!target) continue;
    if (/^(https?:|mailto:|tel:|data:)/i.test(target)) continue;
    if (target.startsWith('#')) continue;
    if (target.startsWith('/')) continue;
    target = target.split('#')[0].split('?')[0];
    if (!target) continue;
    try {
      target = decodeURIComponent(target);
    } catch {
      // Keep raw target when decoding fails.
    }
    const resolved = path.resolve(path.dirname(file), target);
    if (!fs.existsSync(resolved)) {
      broken.push({
        source: path.relative(root, file),
        target: match[1]
      });
    }
  }
}

if (broken.length > 0) {
  console.error(`Broken documentation links: ${broken.length}`);
  for (const item of broken) {
    console.error(`- ${item.source} -> ${item.target}`);
  }
}

const assetPairs = [
  ['docs/assets/logo.webp', 'docs/design/assets/logo.webp'],
  ['docs/assets/banner.webp', 'docs/design/assets/banner.webp']
];
const assetErrors = [];
for (const [legacy, canonical] of assetPairs) {
  const legacyPath = path.join(root, legacy);
  const canonicalPath = path.join(root, canonical);
  if (!fs.existsSync(legacyPath)) {
    assetErrors.push(`missing legacy asset: ${legacy}`);
    continue;
  }
  if (!fs.existsSync(canonicalPath)) {
    assetErrors.push(`missing canonical asset: ${canonical}`);
    continue;
  }
  if (!fs.readFileSync(legacyPath).equals(fs.readFileSync(canonicalPath))) {
    assetErrors.push(`legacy asset differs from canonical: ${legacy} != ${canonical}`);
  }
}
if (assetErrors.length > 0) {
  console.error(`Legacy README asset check failed: ${assetErrors.length}`);
  for (const message of assetErrors) console.error(`- ${message}`);
}

if (broken.length > 0 || assetErrors.length > 0) {
  process.exit(1);
}

console.log(`Documentation links OK (${files.length} Markdown files checked).`);
console.log(`Legacy README asset copies OK (${assetPairs.length} pairs byte-identical).`);
