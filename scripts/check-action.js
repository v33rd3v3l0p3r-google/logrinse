'use strict';
const { readFileSync } = require('node:fs');
const { isDeepStrictEqual } = require('node:util');
const { redact } = require('../redact.js');

// Exercise the runner's input/output wiring without logging either file on failure.
const { CLEAN_FILE, TOTAL, COUNTS, HAS_SECRETS } = process.env;
const sample = readFileSync('examples/demo.log', 'utf8');
const expected = redact(sample);
let counts;
try {
  counts = JSON.parse(COUNTS);
} catch {
  throw Error('Expected the counts output to be JSON');
}
if (TOTAL !== String(expected.spans.length) || HAS_SECRETS !== 'true' ||
    !isDeepStrictEqual(counts, expected.counts)) {
  throw Error('Unexpected Logrinse action counts for the sample');
}
if (readFileSync(CLEAN_FILE, 'utf8') !== expected.text || expected.text === sample) {
  throw Error('Logrinse action file differs from the expected redaction');
}
