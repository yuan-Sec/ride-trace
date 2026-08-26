const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const roots = ['miniprogram', 'cloudfunctions'];
let checked = 0;

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
      continue;
    }
    const source = fs.readFileSync(fullPath, 'utf8');
    if (entry.name.endsWith('.json')) {
      JSON.parse(source);
      checked += 1;
    } else if (entry.name.endsWith('.js')) {
      new Function(source);
      checked += 1;
    } else if (entry.name.endsWith('.wxml')) {
      if (/\{\{[^}]*\.(?:toFixed|padStart)\s*\(/.test(source) || /\{\{[^}]*\b(?:Math|String)\s*\./.test(source)) {
        throw new Error(`Unsupported WXML expression in ${fullPath}`);
      }
      checked += 1;
    }
  }
}

for (const directory of roots) walk(path.join(root, directory));

const appConfig = JSON.parse(fs.readFileSync(path.join(root, 'miniprogram', 'app.json'), 'utf8'));
for (const page of appConfig.pages) {
  for (const extension of ['js', 'json', 'wxml', 'wxss']) {
    const pageFile = path.join(root, 'miniprogram', `${page}.${extension}`);
    if (!fs.existsSync(pageFile)) throw new Error(`Missing page file: ${pageFile}`);
  }
}

console.log(`Static check passed (${checked} JS/JSON/WXML files).`);
