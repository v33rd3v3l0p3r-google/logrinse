'use strict';

// One engine for the browser and Node. No state survives a scan.
const Logrinse = (() => {
  const labels = {
    SECRET: 'Secrets', EMAIL: 'Emails', USER: 'Usernames',
    IP: 'IP addresses', CUSTOM: 'Custom text'
  };

  // A capture group limits replacement to the sensitive part of a match.
  const rules = [
    ['SECRET', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----|$)/g],
    ['SECRET', /\b(?:authorization|proxy-authorization)["']?[ \t]*[:=][ \t]*["']?(?:bearer|basic|token)[ \t]+([^\s"',;]+)/gi],
    ['SECRET', /\bBearer[ \t]+([^\s"',;]+)/gi],
    ['SECRET', /\b(?:set-cookie|cookie)[ \t]*:[ \t]*([^\r\n]+)/gi],
    // Quoted cookie fields in structured logs can contain commas, semicolons and escaped quotes.
    ['SECRET', /["'](?:set-cookie|cookie)["'][ \t]*:[ \t]*(?:"((?:\\.|[^"\\\r\n])*)"|'((?:\\.|[^'\\\r\n])*)')/gi],
    ['SECRET', /\b[a-z][\w+.-]{0,24}:\/\/([^/\s?#@]+)@/gi],
    ['SECRET', /(?<![\w-])(?:--)?(?:[\w-]+[_-])?(?:api[_-]?(?:key|token|secret)|(?:access|refresh|id)[_-]?token|access[_-]?key(?:[_-]?id)?|password|passwd|pwd|passphrase|secret|token|auth|signature|session[_-]?id|(?:client|private|secret)[_-]?(?:key|secret)|authorization(?!["']?[ \t]*[:=][ \t]*["']?(?:bearer|basic|token)[ \t]))["']?[ \t]*[:=][ \t]*(?:"((?:\\.|[^"\\\r\n])*)"|'((?:\\.|[^'\\\r\n])*)'|([^\s,;"'}\]]+))/gi],
    ['SECRET', /--(?:password|passphrase|api-key|token|client-secret)[ \t]+(?:"([^"\r\n]+)"|'([^'\r\n]+)'|(\S+))/gi],
    ['SECRET', /\b(?:(?:gh[pousr]_|github_pat_|sk-(?:proj-|svcacct-)?|(?:sk|rk)_(?:live|test)_|xox[baprs]-)[\w-]{12,}|(?:AKIA|ASIA)[A-Z0-9]{16}|eyJ[\w-]{5,}\.[\w-]+\.[\w-]+)/g],
    ['EMAIL', /(?<![\w.!#$%*+^_{}|~-])[\w.!#$%*+^_{}|~-]+@(?:[\w-]{1,63}\.)+[a-zA-Z]{2,63}\b/g],
    ['USER', /(?:[a-z]:[\\/]+(?:Users|Documents and Settings)[\\/]+|\/(?:home|Users)\/)([^\\/\r\n"':<>|]+)/gi],
    ['IP', /(?<![\w.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?!\w|\.\d)/g],
    // Allow a label like "src:" but never start partway through a hex sequence.
    ['IP', /(?<![\w.]|[:.]:|\b[\da-f]+:)(?:[\da-f]{0,4}:){2,8}[\da-f]{0,4}(?:\.\d{1,3}){0,3}(?![\w:]|\.\d)(?:%[\w~-]+(?:\.[\w~-]+)*)?/gi, isIPv6]
  ];

  function isIPv6(value) {
    let address = value.split('%', 1)[0];
    if (address.includes('.')) {
      // A dotted IPv4 tail takes the place of two 16-bit groups.
      const start = address.lastIndexOf(':') + 1;
      const bytes = address.slice(start).split('.');
      if (bytes.length !== 4 || bytes.some(b => !/^(?:0|[1-9]\d{0,2})$/.test(b) || +b > 255)) return false;
      address = address.slice(0, start) + '0:0';
    }
    const halves = address.split('::');
    if (halves.length > 2) return false;
    const groups = halves.flatMap(half => half ? half.split(':') : []);
    if (groups.includes('')) return false;
    // A single :: must stand for at least one omitted group.
    return halves.length === 2 ? groups.length < 8 : groups.length === 8;
  }

  function redact(input, { skip = [], terms = [] } = {}) {
    if (typeof input !== 'string') throw new TypeError('Expected text input');
    const matches = [];
    function add(type, start, length) {
      if (!length) return;
      if (matches.length >= 50000) throw new RangeError('Too many matches. Split this log into smaller parts.');
      matches.push({ type, start, end: start + length });
    }
    for (const [type, pattern, validate] of rules) {
      if (skip.includes(type)) continue;
      for (const match of input.matchAll(pattern)) {
        const value = match.slice(1).find(v => v !== undefined) ?? match[0];
        if (validate && !validate(value)) continue;
        add(type, match.index + match[0].lastIndexOf(value), value.length);
      }
    }
    for (const term of new Set(terms)) {
      if (!term) continue;
      let i = 0;
      while ((i = input.indexOf(term, i)) !== -1) {
        add('CUSTOM', i, term.length);
        i += 1; // Include overlaps, e.g. "aaa" in "aaaa".
      }
    }

    // Merge overlapping spans before replacement so no partial secret survives.
    matches.sort((a, b) => a.start - b.start || b.end - a.end);
    const spans = [];
    for (const hit of matches) {
      const last = spans.at(-1);
      if (last && hit.start < last.end) {
        last.end = Math.max(last.end, hit.end);
        if (hit.type === 'SECRET') last.type = 'SECRET';
      } else spans.push(hit);
    }
    const ids = new Map();
    const counts = {};
    let cursor = 0;
    let text = '';
    for (const hit of spans) {
      const { type, start, end } = hit;
      const value = input.slice(start, end);
      if (!ids.has(type)) ids.set(type, new Map());
      const group = ids.get(type);
      if (!group.has(value)) group.set(value, group.size + 1);
      counts[type] = (counts[type] || 0) + 1;
      hit.alias = '[' + type + '_' + group.get(value) + ']';
      text += input.slice(cursor, start) + hit.alias;
      cursor = end;
    }
    return { text: text + input.slice(cursor), counts, spans };
  }
  return { labels, redact };
})();

if (typeof module !== 'undefined') module.exports = Logrinse;
