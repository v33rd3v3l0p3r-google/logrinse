'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { redact } = require('../redact.js');

test('recognizes full, compressed and mixed IPv6 addresses', () => {
  for (const address of [
    '2001:0DB8:0000:0000:0000:0000:0000:ABCD',
    '2001:db8:0:1:2:3:4:5', '::1', '::', '2001:db8::',
    '::1:2:3:4:5:6:7', '1:2:3:4:5:6:7::', '1:2:3::4:5:6:7',
    '::ffff:192.0.2.12', '::192.0.2.1', '2001:db8:1:2:3:4:192.0.2.5'
  ]) {
    assert.equal(redact('peer=' + address + '.').text, 'peer=[IP_1].', address);
  }
});

test('preserves IPv6 delimiters, ports and prefixes and reuses exact aliases', () => {
  const input = 'https://[2001:db8::1]:8443/path 192.0.2.5:80 (2001:db8::1) 2001:db8::/32';
  const { text, counts } = redact(input);
  assert.equal(text, 'https://[[IP_1]]:8443/path [IP_2]:80 ([IP_1]) [IP_3]/32');
  assert.deepEqual(counts, { IP: 4 });
});

test('keeps adjacent field labels without matching the tail of a malformed address', () => {
  assert.equal(redact('src:2001:db8::1 ipv6:::1 12345:db8::1').text,
    'src:[IP_1] ipv6:[IP_2] 12345:db8::1');
});

test('includes interface scopes in the address span', () => {
  const input = '🔗 [fe80::1%eth0.12]:80 fe80::1%2 [fe80::1%25en-1]';
  const { text, spans } = redact(input);
  assert.equal(text, '🔗 [[IP_1]]:80 [IP_2] [[IP_3]]');
  assert.deepEqual(spans.map(({ start, end }) => input.slice(start, end)),
    ['fe80::1%eth0.12', 'fe80::1%2', 'fe80::1%25en-1']);
});

test('reports one span for IPv4-mapped IPv6 and keeps nested secret precedence', () => {
  const { text, spans, counts } = redact('🔗 [::ffff:192.0.2.1]:443 token="2001:db8::1"');
  assert.equal(text, '🔗 [[IP_1]]:443 token="[SECRET_1]"');
  assert.deepEqual(counts, { IP: 1, SECRET: 1 });
  assert.deepEqual(spans[0], { type: 'IP', start: 4, end: 20, alias: '[IP_1]' });
});

test('skipping IP keeps both address families including mixed addresses', () => {
  const input = '::1 [::ffff:192.0.2.1]:80 192.0.2.5 fe80::2%en0';
  assert.deepEqual(redact(input, { skip: ['IP'] }), { text: input, spans: [], counts: {} });
});

test('ignores times, traces, identifiers, MAC addresses and malformed IPv6', () => {
  const input = [
    '2025-06-01T12:34:56.789Z 09:51:02 at f (lib.js:12:34) std::bad_alloc',
    'aa:bb:cc:dd:ee:ff 1:2:3:4:5:6:7 1:2:3:4:5:6:7:8:9 1:2::3::4',
    '1:2:3:4:5:6:7::8 12345::1 ::12345 :::1 2001:db8::: 2001:db8::zz',
    ':1:2:3:4:5:6:7 1:2:3:4:5:6:7: ::ffff:999.0.2.1 ::ffff:192.0.2'
  ].join('\n');
  assert.equal(redact(input).text, input);
});

test('rejects long invalid colon runs without masking a suffix', () => {
  const noise = ':'.repeat(100000) + ' ' + 'abcd:'.repeat(20000);
  assert.deepEqual(redact(noise + ' ::1').spans, [
    { type: 'IP', start: noise.length + 1, end: noise.length + 4, alias: '[IP_1]' }
  ]);
});
