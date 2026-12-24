'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const LogrinseMarkdown = require('../markdown.js');

test('keeps the closing fence on its own line without adding blank lines', () => {
  assert.equal(LogrinseMarkdown(''), '```text\n```\n');
  assert.equal(LogrinseMarkdown('  ok  '), '```text\n  ok  \n```\n');
  assert.equal(LogrinseMarkdown('ok\n'), '```text\nok\n```\n');
  assert.equal(LogrinseMarkdown('ok\r\n\r\n'), '```text\nok\r\n\r\n```\n');
});

test('uses a fence longer than the longest backtick run in the log', () => {
  const text = '```js\n`````\n# heading\n``';
  assert.equal(LogrinseMarkdown(text), '``````text\n' + text + '\n``````\n');
});
