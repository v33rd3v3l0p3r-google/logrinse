'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const run = (args, input = '') => spawnSync(process.execPath, ['cli.js', ...args], {
  cwd: path.join(__dirname, '..'), input, encoding: 'utf8'
});

test('reads a file', () => {
  const r = run(['examples/demo.log']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Bearer \[SECRET_1\]/);
  assert.doesNotMatch(r.stdout, /mira|192\.0\.2|demo_token/i);
});
test('stdin and keep filter', () => {
  const r = run(['--keep', 'ip', '-'], '10.0.0.1 token=demo');
  assert.equal(r.stdout, '10.0.0.1 token=[SECRET_1]');
});
test('check emits counts only and fails on findings', () => {
  const r = run(['--check'], 'demo@example.net');
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.deepEqual(JSON.parse(r.stderr), { EMAIL: 1 });
});
test('checks clean inputs', () => assert.equal(run(['--check'], 'ok').status, 0));
test('returns JSON without the original email', () => {
  const r = run(['--json'], 'demo@example.net');
  assert.deepEqual(JSON.parse(r.stdout), { text: '[EMAIL_1]', counts: { EMAIL: 1 } });
});
test('errors do not echo the input', () => {
  for (const args of [['--unknown'], ['--json', '--check'], ['--terms'], ['absent.log']]) {
    const r = run(args, 'untrusted');
    assert.equal(r.status, 2);
    assert.equal(r.stdout, '');
    assert.doesNotMatch(r.stderr, /untrusted/);
  }
});
