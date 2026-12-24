'use strict';
const { redact } = require('../redact.js');

// Source and preview offsets use UTF-16 code units, like VS Code's offsetAt.
function createPreview(source, start = 0, end = source?.length, terms = []) {
  if (typeof source !== 'string' || !source.length) throw new TypeError('Open a non-empty text document.');
  if (Buffer.byteLength(source, 'utf8') > 1024 * 1024) {
    throw new RangeError('The document exceeds 1 MiB. Open a smaller log or use the Logrinse CLI.');
  }
  if (source.includes('\0')) throw new TypeError('Open a text document without NUL characters.');
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= end || end > source.length) {
    throw new RangeError('Select a non-empty range within the document.');
  }
  if (!Array.isArray(terms) || terms.some(term => typeof term !== 'string')) {
    throw new TypeError('Custom terms must be a list of strings.');
  }

  // A selection can start inside a value, leaving its identifying key outside.
  // Scan in context, then include only the requested text and intersecting masks.
  const { spans } = redact(source, { terms });
  const aliases = new Map();
  const counts = {};
  const ranges = [];
  let text = '';
  let cursor = start;
  for (const hit of spans) {
    if (hit.end <= start) continue;
    if (hit.start >= end) break;
    const { type, alias } = hit;
    // Number only the values visible here, without keeping their original strings.
    if (!aliases.has(type)) aliases.set(type, new Map());
    const group = aliases.get(type);
    if (!group.has(alias)) group.set(alias, '[' + type + '_' + (group.size + 1) + ']');
    text += source.slice(cursor, hit.start);
    const offset = text.length;
    text += group.get(alias);
    ranges.push({ start: offset, end: text.length, type });
    counts[type] = (counts[type] || 0) + 1;
    cursor = hit.end;
  }
  return { text: text + source.slice(cursor, end), counts, ranges };
}

// Mask a literal in an existing preview without re-scanning its generated labels
// or keeping the source around. Ranges already protected are copied verbatim.
function maskPhrase(preview, start, end) {
  const { text, ranges, counts } = preview;
  const term = text.slice(start, end);
  if (!term.trim() || /[\r\n]/.test(term) || ranges.some(r => r.start < end && r.end > start)) {
    throw new TypeError('Select one visible phrase on a single line, outside existing labels.');
  }
  const updated = [];
  const previous = new Set(ranges.filter(r => r.type === 'CUSTOM').map(r => text.slice(r.start, r.end)));
  const id = previous.size + 1;
  const alias = '[CUSTOM_' + id + ']';
  let value = '', cursor = 0, added = 0;
  function replaceUntil(limit) {
    const chunk = text.slice(cursor, limit);
    let i = 0, pos = chunk.indexOf(term);
    while (pos !== -1) {
      if (ranges.length + ++added > 50000) throw new RangeError('Too many matches. Select a longer phrase.');
      value += chunk.slice(i, pos);
      updated.push({ start: value.length, end: value.length + alias.length, type: 'CUSTOM' });
      value += alias;
      // Coalesce overlapping occurrences, e.g. "aaa" in "aaaa".
      i = pos + term.length;
      pos = chunk.indexOf(term, pos + 1);
      while (pos !== -1 && pos < i) {
        i = pos + term.length;
        pos = chunk.indexOf(term, pos + 1);
      }
    }
    value += chunk.slice(i);
  }
  for (const range of ranges) {
    replaceUntil(range.start);
    const offset = value.length;
    value += text.slice(range.start, range.end);
    updated.push({ start: offset, end: value.length, type: range.type });
    cursor = range.end;
  }
  replaceUntil(text.length);
  return { text: value, ranges: updated, counts: { ...counts, CUSTOM: (counts.CUSTOM || 0) + added } };
}

module.exports = { createPreview, maskPhrase };
