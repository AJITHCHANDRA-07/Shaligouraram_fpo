import fs from 'node:fs';
import path from 'node:path';

const distSw = path.resolve(process.cwd(), 'dist/sw.js');
if (fs.existsSync(distSw)) {
  const version = `shaligouraram-fpo-${Date.now()}`;
  const raw = fs.readFileSync(distSw, 'utf8');
  fs.writeFileSync(distSw, raw.replace(/shaligouraram-fpo-[^']+/, version), 'utf8');
  console.log(`Stamped dist/sw.js with ${version}`);
}
