'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const action = path.join(__dirname, '..', 'action.js');
const read = file => fs.readFileSync(file, 'utf8');

// Model separate GitHub steps sharing one workspace and runner temp directory.
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'logrinse-action-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const workspace = path.join(root, 'workspace');
  const temp = path.join(root, 'runner temp');
  const file = path.join(workspace, 'build log.txt');
  const output = path.join(root, 'output');
  const summary = path.join(root, 'summary');
  fs.mkdirSync(workspace);
  fs.mkdirSync(temp);

  function run(inputs = {}) {
    fs.writeFileSync(output, '');
    fs.writeFileSync(summary, '');
    const env = {
      GITHUB_WORKSPACE: workspace, RUNNER_TEMP: temp,
      GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary,
      INPUT_FILE: path.basename(file), ...inputs
    };
    const r = spawnSync(process.execPath, [action], { cwd: workspace, env, encoding: 'utf8' });
    if (r.error) throw r.error;
    assert.equal(r.signal, null);
    const metadata = read(output);
    const lines = metadata.split(/\r?\n/).filter(Boolean);
    const values = Object.fromEntries(lines.map(line => line.match(/^([^=]+)=(.*)$/).slice(1)));
    const report = read(summary);
    const visible = [r.stdout, r.stderr, metadata, report].join('\n');
    return { status: r.status, values, visible, summary: report };
  }

  function expectError(inputs) {
    const { status, values, visible } = run(inputs);
    assert.notEqual(status, 0, JSON.stringify(inputs));
    assert.deepEqual(values, {});
    assert.doesNotMatch(visible, /trace-marker|phrase-/);
  }
  return { workspace, temp, file, run, expectError };
}

test('action puts redacted text in a private file and reports only counts and metadata', t => {
  const { workspace, file, temp, run } = fixture(t);
  const raw = 'trace-marker parent.42\r\npassword=fictional-value\r\ndemo@example.org demo@example.org';
  fs.writeFileSync(file, raw);
  fs.writeFileSync(path.join(workspace, 'mask.txt'), 'parent.42\r\nunused-phrase\r\n');
  const { status, values, visible, summary } = run({ 'INPUT_TERMS-FILE': 'mask.txt' });
  assert.equal(status, 0, visible);
  assert.equal(values.count, '4');
  assert.equal(values['has-secrets'], 'true');
  assert.deepEqual(JSON.parse(values.counts), { CUSTOM: 1, SECRET: 1, EMAIL: 2 });
  assert.match(summary, /Emails[^\n]*\b2\b/);
  assert.match(summary, /Total[^\n]*\b4\b/);
  assert.doesNotMatch(visible, /trace-marker|parent\.42|unused-phrase|fictional-value|demo@example|\[EMAIL_1\]/);
  assert.ok(path.isAbsolute(values.path));
  const relative = path.relative(temp, values.path);
  assert.ok(!path.isAbsolute(relative) && !relative.startsWith('..'));
  if (process.platform !== 'win32') assert.equal(fs.statSync(values.path).mode & 0o077, 0);
  assert.equal(read(values.path), 'trace-marker [CUSTOM_1]\r\npassword=[SECRET_1]\r\n[EMAIL_1] [EMAIL_1]');
  assert.equal(read(file), raw);
});

test('action preserves earlier results and can run without a summary', t => {
  const { file, run } = fixture(t);
  fs.writeFileSync(file, 'done');
  const first = run({ GITHUB_STEP_SUMMARY: undefined, 'INPUT_FAIL-ON': 'any' });
  assert.equal(first.status, 0, first.visible);
  assert.equal(first.values.count, '0');
  assert.equal(first.values['has-secrets'], 'false');
  assert.deepEqual(JSON.parse(first.values.counts), {});
  fs.writeFileSync(file, '192.0.2.1');
  const next = run({ 'INPUT_FAIL-ON': 'secret' });
  assert.equal(next.status, 0, next.visible);
  assert.notEqual(first.values.path, next.values.path);
  assert.equal(read(first.values.path), 'done');
  assert.equal(read(next.values.path), '[IP_1]');
});

test('action can fail a step on findings while keeping the redacted output available', t => {
  const { file, run } = fixture(t);
  for (const [policy, input, expected] of [
    ['any', 'demo@example.org', '[EMAIL_1]'],
    ['secret', 'token=fictional-value', 'token=[SECRET_1]']
  ]) {
    fs.writeFileSync(file, 'trace-marker ' + input);
    const { status, values, visible } = run({ 'INPUT_FAIL-ON': policy });
    assert.notEqual(status, 0);
    assert.equal(values.count, '1');
    assert.equal(read(values.path), 'trace-marker ' + expected);
    assert.doesNotMatch(visible, /trace-marker|demo@example|fictional-value/);
  }
});

test('action rejects invalid settings, missing files and out-of-workspace paths', t => {
  const { file, workspace, temp, expectError } = fixture(t);
  fs.writeFileSync(file, 'trace-marker');
  const outside = path.join(temp, 'outside.log');
  fs.writeFileSync(outside, 'trace-marker');
  fs.symlinkSync(temp, path.join(workspace, 'linked'), 'junction');
  for (const inputs of [
    { INPUT_FILE: '' }, { INPUT_FILE: 'trace-marker.log' }, { INPUT_FILE: '.' },
    { INPUT_FILE: file }, { INPUT_FILE: path.relative(workspace, outside) },
    { INPUT_FILE: 'linked/outside.log' }, { 'INPUT_TERMS-FILE': 'linked/outside.log' },
    { 'INPUT_TERMS-FILE': 'missing.txt' },
    { 'INPUT_FAIL-ON': 'sometimes' }
  ]) expectError(inputs);
});

test('action rejects binary, malformed UTF-8 and oversized inputs without partial output', t => {
  const { file, workspace, expectError } = fixture(t);
  for (const data of ['trace-marker\0', Buffer.from([0xc3, 0x28]), Buffer.alloc(5 * 1024 * 1024 + 1, 32)]) {
    fs.writeFileSync(file, data);
    expectError();
  }
  fs.writeFileSync(file, 'trace-marker');
  for (const data of ['x'.repeat(65537), Array.from({ length: 101 }, (_, i) => 'phrase-' + i).join('\n')]) {
    fs.writeFileSync(path.join(workspace, 'terms.txt'), data);
    expectError({ 'INPUT_TERMS-FILE': 'terms.txt' });
  }
});

test('action stops at the engine match limit without returning a partial file', t => {
  const { workspace, file, temp, expectError } = fixture(t);
  fs.writeFileSync(file, 'trace-marker ' + 'x'.repeat(50001));
  fs.writeFileSync(path.join(workspace, 'terms.txt'), 'x');
  expectError({ 'INPUT_TERMS-FILE': 'terms.txt' });
  assert.deepEqual(fs.readdirSync(temp), []);
});
