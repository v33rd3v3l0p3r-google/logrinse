'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { redact } = require('../redact.js');

const cases = [
  ['masks passphrases', 'passphrase=demo', 'passphrase=[SECRET_1]'],
  ['keeps passphrase hints', 'passphrase_hint=demo', 'passphrase_hint=demo'],
  ['covers a quoted passphrase flag', '--passphrase "test only"', '--passphrase "[SECRET_1]"'],
  ['keeps the authentication scheme', 'Authorization: Bearer demo_only', 'Authorization: Bearer [SECRET_1]'],
  ['handles basic auth', 'Authorization: Basic ZXhhbXBsZQ==', 'Authorization: Basic [SECRET_1]'],
  ['covers nested JSON with spaces', '{"clientSecret": "testing value"}', '{"clientSecret": "[SECRET_1]"}'],
  ['masks escaped quotes', String.raw`{"password":"fake\"word"}`, '{"password":"[SECRET_1]"}'],
  ['keeps the host', 'postgres://user:demo@localhost:5432/db', 'postgres://[SECRET_1]@localhost:5432/db'],
  ['hides a cookie line', 'Cookie: abc=x; def=y\r\nnext', 'Cookie: [SECRET_1]\r\nnext'],
  ['masks cookies in structured request headers', '{"cookie":"sid=demo; lang=en","ok":true}', '{"cookie":"[SECRET_1]","ok":true}'],
  ['masks quoted set-cookie without hiding sibling fields', '{"Set-Cookie":"id=a, b\\"c; Secure","status":200}', '{"Set-Cookie":"[SECRET_1]","status":200}'],
  ['masks single quoted cookies', "{'Cookie': 'a=b; x=y'}", "{'Cookie': '[SECRET_1]'}"],
  ['preserves unrelated cookie fields', '{"cookie_count":3,"cookie":""}', '{"cookie_count":3,"cookie":""}'],
  ['keeps cookies on request', '{"cookie":"sample"}', '{"cookie":"sample"}', { skip: ['SECRET'] }],
  ['masks token parameters conservatively', '?token=demo&x=2', '?token=[SECRET_1]'],
  ['covers config keys', 'DB_PASSWORD=abc#123\napiKey: demo', 'DB_PASSWORD=[SECRET_1]\napiKey: [SECRET_2]'],
  ['covers CLI flags', '--token demo --password="test only"', '--token [SECRET_1] --password="[SECRET_2]"'],
  ['recognizes prefix patterns', 'ghp_' + 'X'.repeat(30), '[SECRET_1]'],
  ['recognizes JWT-shaped strings', 'eyJ0ZXN0.eA.fake', '[SECRET_1]'],
  ['covers a PEM block', '-----BEGIN RSA PRIVATE KEY-----\ndummy\n-----END RSA PRIVATE KEY-----\nok', '[SECRET_1]\nok'],
  ['hides truncated PEM', '-----BEGIN PRIVATE KEY-----\ndummy', '[SECRET_1]'],
  ['reuses aliases', 'email=one+shop@example.net two@example.org one+shop@example.net', 'email=[EMAIL_1] [EMAIL_2] [EMAIL_1]'],
  ['keeps paths usable', 'C:\\Users\\A B\\file.js /Users/Åsa/app /home/mira/.config', 'C:\\Users\\[USER_1]\\file.js /Users/[USER_2]/app /home/[USER_3]/.config'],
  ['preserves IPv4 ports', '192.0.2.3:8080 / 192.0.2.3', '[IP_1]:8080 / [IP_1]'],
  ['leaves ordinary traces untouched', 'at f (lib.js:5:3)\n1.2.3 999.2.3.4', 'at f (lib.js:5:3)\n1.2.3 999.2.3.4'],
  ['handles empty input', '', ''],
  ['keeps requested categories', '192.0.2.5 a@example.net', '192.0.2.5 [EMAIL_1]', { skip: ['IP'] }],
  ['matches literal custom terms', 'foo.* fooABC', '[CUSTOM_1] fooABC', { terms: ['foo.*'] }],
  ['merges overlapping terms', 'aaaa', '[CUSTOM_1]', { terms: ['aaa'] }],
  ['prefers secrets for nested matches', 'password="one@example.com 192.0.2.1"', 'password="[SECRET_1]"']
];
for (const [name, input, expected, options] of cases) {
  test(name, () => assert.equal(redact(input, options).text, expected));
}

test('reports offsets without returning the original value in metadata', () => {
  const { counts, spans } = redact('😀 a@example.org');
  assert.deepEqual(counts, { EMAIL: 1 });
  assert.deepEqual(spans, [{ type: 'EMAIL', start: 3, end: 16, alias: '[EMAIL_1]' }]);
});

test('resets aliases on each call', () => {
  redact('one@example.org');
  assert.equal(redact('two@example.org').text, '[EMAIL_1]');
});

test('fails instead of silently truncating matches', () => {
  assert.throws(() => redact('x'.repeat(50001), { terms: ['x'] }), /Too many/);
});
