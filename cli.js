#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { redact, labels } = require('./redact.js');
const LogrinseMarkdown = require('./markdown.js');

const usage = [
  'Usage: logrinse [--check | --json | --markdown] [--terms FILE] [--keep TYPE] [FILE|-]',
  'Reads UTF-8 text from FILE or stdin. Writes cleaned text to stdout.',
  '  --check       Only report counts on stderr. Exit 1 for findings.',
  '  --json        Emit cleaned text and counts as JSON.',
  '  --markdown    Wrap cleaned text in a fenced Markdown code block.',
  '  --terms FILE  Also replace literal strings listed one per line.',
  '  --keep TYPE   Leave one category unchanged (EMAIL, IP, USER or SECRET).',
  '  --help        Show help. Use -- before file names starting with a dash.'
].join('\n');

function main(args) {
  const skip = [];
  const terms = [];
  let file, mode;
  while (args.length) {
    const arg = args.shift();
    if (arg === '--help' || arg === '-h') return console.log(usage);
    if (arg === '--check' || arg === '--json' || arg === '--markdown') {
      if (mode) throw Error('Choose one output mode.');
      mode = arg;
    } else if (arg === '--keep') {
      const type = args.shift()?.toUpperCase();
      if (!Object.hasOwn(labels, type) || type === 'CUSTOM') throw Error('Invalid category.');
      skip.push(type);
    } else if (arg === '--terms') {
      if (!args.length) throw Error('Expected a terms file.');
      terms.push(...fs.readFileSync(args.shift(), 'utf8').split(/\r?\n/).filter(Boolean));
    } else {
      if (file !== undefined) throw Error('Expected one input file.');
      if (arg === '--' && args.length) file = args.shift();
      else if (arg.startsWith('-') && arg !== '-') throw Error('Unknown option. Try --help.');
      else file = arg;
    }
  }
  if (file === undefined && process.stdin.isTTY) return console.log(usage);
  const input = fs.readFileSync(!file || file === '-' ? 0 : file, 'utf8');
  const { text, counts, spans } = redact(input, { skip, terms });
  if (mode === '--check') {
    console.error(JSON.stringify(counts));
    process.exitCode = spans.length ? 1 : 0;
  } else if (mode === '--json') console.log(JSON.stringify({ text, counts }));
  else process.stdout.write(mode === '--markdown' ? LogrinseMarkdown(text) : text);
}

try {
  main(process.argv.slice(2));
} catch (err) {
  console.error('logrinse:', err.code || err.message);
  process.exitCode = 2;
}
