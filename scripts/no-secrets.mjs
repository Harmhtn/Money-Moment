import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const forbidden = [/service_role/i, /sb_secret_[A-Za-z0-9_-]{8,}/];

function walk(dir, files) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else if (path.endsWith(".js")) files.push(path);
  }
}

const root = join(process.cwd(), ".next", "static");
if (!existsSync(root)) {
  console.error("Geen build gevonden. Draai eerst npm run build.");
  process.exit(1);
}

const files = [];
walk(root, files);
const hits = [];
for (const file of files) {
  const text = readFileSync(file, "utf8");
  for (const pattern of forbidden) {
    if (pattern.test(text)) hits.push(`${file} bevat ${pattern}`);
  }
}

if (hits.length > 0) {
  console.error(hits.join("\n"));
  process.exit(1);
}
console.log(`Geen geheime sleutel in ${files.length} gebouwde scripts.`);
