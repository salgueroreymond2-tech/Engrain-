const fs = require('fs');
const path = require('path');
function stripConflicts(file) {
  const data = fs.readFileSync(file, 'utf8');
  if (!data.includes('<<<<<<<') && !data.includes('>>>>>>>')) return;
  const lines = data.split(/\r?\n/);
  const filtered = [];
  let skip = false;
  for (const line of lines) {
    if (line.startsWith('<<<<<<<')) { skip = true; continue; }
    if (line.startsWith('>>>>>>>')) { skip = false; continue; }
    if (line.startsWith('=======')) { continue; }
    if (!skip) filtered.push(line);
  }
  fs.writeFileSync(file, filtered.join('\n'), 'utf8');
}
function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', '.git'].includes(entry.name)) continue;
      walk(full);
    } else {
      if (full.match(/\.(tsx?|js|json|ts|css|md)$/)) {
        stripConflicts(full);
      }
    }
  }
}
walk(process.cwd());
console.log('Conflict markers stripped');