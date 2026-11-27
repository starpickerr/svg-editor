import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

// tsc emits JavaScript but not the plugin manifests used by either assembly path.
for (const directory of readdirSync('plugins')) {
  const path = `plugins/${directory}/package.json`;
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  manifest.main = manifest.main.replace(/\.ts$/, '.js');
  writeFileSync(`dist/${path}`, JSON.stringify(manifest, null, 2) + '\n');
}
if (existsSync('plugins.config.json')) writeFileSync('dist/plugins.config.json', readFileSync('plugins.config.json'));
