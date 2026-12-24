'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8').replace(/\r\n/g, '\n');
const scripts = [
  read('redact.js'),
  read('markdown.js'),
  'const sample = ' + JSON.stringify(read('examples/demo.log').trimEnd()) + ';',
  read('web/app.js')
].join('\n');
const page = read('web/index.html')
  .replace('<!--VERSION-->', require('./package.json').version)
  .replace('/*STYLE*/', () => read('web/style.css'))
  .replace('<!--CHAI-->', () => read('web/chai.svg').trim())
  .replace('/*SCRIPT*/', () => scripts.replace(/<\/script/gi, '<\\/script'));
fs.writeFileSync(path.join(__dirname, 'logrinse.html'), page);
// Serve the same self-contained file on GitHub Pages.
fs.mkdirSync(path.join(__dirname, 'docs'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'docs', 'index.html'), page);
