'use strict';
// Stage a small, explicit file set. The CLI, browser and editor share one engine.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const target = path.join(root, 'dist', 'vscode');
const files = {
  'vscode/package.json': 'package.json',
  'vscode/README.md': 'README.md',
  'vscode/icon.png': 'icon.png',
  'vscode/extension.js': 'vscode/extension.js',
  'vscode/preview.js': 'vscode/preview.js',
  'examples/demo.log': 'sample.txt',
  'redact.js': 'redact.js',
  'markdown.js': 'markdown.js',
  'LICENSE': 'LICENSE'
};
fs.mkdirSync(path.join(target, 'vscode'), { recursive: true });
for (const [src, dest] of Object.entries(files)) {
  fs.copyFileSync(path.join(root, src), path.join(target, dest));
}
// vsce only packages the listed files, even if another build left extra files behind.
const manifest = require(path.join(root, 'vscode/package.json'));
manifest.files = Object.values(files).filter(name => name !== 'package.json');
fs.writeFileSync(path.join(target, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
