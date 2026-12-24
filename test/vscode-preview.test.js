'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { redact } = require('../redact.js');
const { createPreview, maskPhrase } = require('../vscode/preview.js');

test('a selection entirely inside an assignment value still receives one complete mask', () => {
  const source = 'hidden prefix\npassword=fictional-value\nhidden suffix';
  const start = source.indexOf('tional');
  assert.deepEqual(createPreview(source, start, start + 6), {
    text: '[SECRET_1]', counts: { SECRET: 1 }, ranges: [{ start: 0, end: 10, type: 'SECRET' }]
  });
});

test('half-open boundaries exclude adjacent masks and retain both partial intersections', () => {
  const source = 'outside a@example.org and b@example.org outside';
  const mid = source.indexOf(' and ');
  assert.deepEqual(createPreview(source, mid, mid + 5), { text: ' and ', counts: {}, ranges: [] });
  assert.equal(createPreview(source, mid - 1, mid + 6).text, '[EMAIL_1] and [EMAIL_2]');
});

test('only the excerpt determines alias numbering, repetition and counts', () => {
  const source = '192.0.2.1 outside\n192.0.2.2 192.0.2.1 192.0.2.2\noutside 192.0.2.3';
  const result = createPreview(source, source.indexOf('\n') + 1, source.lastIndexOf('\n'));
  assert.equal(result.text, '[IP_1] [IP_2] [IP_1]');
  assert.deepEqual(result.counts, { IP: 3 });
  assert.deepEqual(result.ranges.map(r => result.text.slice(r.start, r.end)), ['[IP_1]', '[IP_2]', '[IP_1]']);
});

test('decoration offsets account for Unicode, CRLF, custom terms and changed lengths', () => {
  const source = 'before\r\n🌍 acme.*\r\n/home/mira/app\r\nafter';
  const result = createPreview(source, source.indexOf('🌍'), source.lastIndexOf('\r'), ['acme.*']);
  assert.deepEqual(result, {
    text: '🌍 [CUSTOM_1]\r\n/home/[USER_1]/app',
    counts: { CUSTOM: 1, USER: 1 },
    ranges: [{ start: 3, end: 13, type: 'CUSTOM' }, { start: 21, end: 29, type: 'USER' }]
  });
});

test('whole-document preview agrees with the shared engine on the demo log', () => {
  const source = readFileSync(join(__dirname, '..', 'examples', 'demo.log'), 'utf8');
  const result = createPreview(source);
  const expected = redact(source);
  assert.equal(result.text, expected.text);
  assert.deepEqual(result.counts, expected.counts);
  assert.deepEqual(result.ranges.map(r => result.text.slice(r.start, r.end)), expected.spans.map(s => s.alias));
});

test('the 1 MiB limit applies to the entire UTF-8 source, including unselected lines', () => {
  const limit = '🌍'.repeat(1024 * 256);
  assert.equal(createPreview(limit, 0, 2).text, '🌍');
  assert.throws(() => createPreview(limit + 'x', 0, 2), /1 MiB/);
});

test('invalid inputs and empty ranges raise errors with no log text', () => {
  for (const args of [[null], [''], ['demo\0'], ['demo', -1, 2], ['demo', 1, 1], ['demo', 0, 5],
    ['demo', 2, 1], ['demo', 0, 1.5], ['demo', NaN], ['demo', 0, 1, [42]]]) {
    assert.throws(() => createPreview(...args), error => {
      assert.doesNotMatch(error.message, /demo/);
      return error instanceof TypeError || error instanceof RangeError;
    });
  }
});

test('masking twice preserves earlier aliases, counts and positions', () => {
  const original = createPreview('shop 192.0.2.1 shop box');
  const one = maskPhrase(original, 0, 4);
  const two = maskPhrase(one, one.text.length - 3, one.text.length);
  assert.equal(original.text, 'shop [IP_1] shop box');
  assert.equal(two.text, '[CUSTOM_1] [IP_1] [CUSTOM_1] [CUSTOM_2]');
  assert.deepEqual(two.counts, { IP: 1, CUSTOM: 3 });
  assert.deepEqual(two.ranges.map(r => two.text.slice(r.start, r.end)),
    ['[CUSTOM_1]', '[IP_1]', '[CUSTOM_1]', '[CUSTOM_2]']);
});

test('masks overlapping literals and leaves generated labels intact', () => {
  const first = maskPhrase(createPreview('aaaa IP 192.0.2.1'), 1, 4);
  const index = first.text.indexOf('IP');
  assert.equal(maskPhrase(first, index, index + 2).text, '[CUSTOM_1] [CUSTOM_2] [IP_1]');
  for (const [start, end] of [[0, 1], [0, 0], [10, 11]]) {
    assert.throws(() => maskPhrase(first, start, end), /Select/);
  }
  assert.throws(() => maskPhrase(createPreview('one\ntwo'), 0, 7), /Select/);
});
