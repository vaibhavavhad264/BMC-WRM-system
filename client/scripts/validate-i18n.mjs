import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, '../src/locales');
const langs = ['en', 'hi', 'mr'];

function flattenKeys(obj, prefix = '') {
  const keys = {};
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(keys, flattenKeys(v, full));
    } else {
      keys[full] = v;
    }
  }
  return keys;
}

const maps = {};
for (const lang of langs) {
  const filePath = path.join(localesDir, lang, 'translation.json');
  const raw = fs.readFileSync(filePath, 'utf8');
  maps[lang] = flattenKeys(JSON.parse(raw));
}

const enKeys = Object.keys(maps.en);
let hasError = false;

for (const lang of langs) {
  const keys = Object.keys(maps[lang]);
  const missing = enKeys.filter((k) => !(k in maps[lang]));
  const extra = keys.filter((k) => !(k in maps.en));
  const empty = keys.filter((k) => String(maps[lang][k] ?? '').trim() === '');

  if (missing.length || extra.length || empty.length) {
    hasError = true;
    console.error(`[${lang}] missing=${missing.length}, extra=${extra.length}, empty=${empty.length}`);
    if (missing.length) console.error('  Missing:', missing);
    if (extra.length) console.error('  Extra:', extra);
    if (empty.length) console.error('  Empty:', empty);
  } else {
    console.log(`[${lang}] PASS: ${keys.length} keys verified, 0 missing, 0 empty.`);
  }
}

if (hasError) process.exit(1);
