'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { redact, labels } = require('./redact.js');

// Only these fixed messages may appear in a public workflow log. System errors
// can include paths and input fragments, even when the scan never starts.
class ActionError extends Error {}

function readInput(workspace, name, relative, limit) {
  const parts = relative.split(/[\\/]/);
  if (!relative || path.isAbsolute(relative) || /[:\x00-\x1f]/.test(relative) ||
      parts.includes('..')) {
    throw new ActionError(name + ' must be a relative path inside the workspace.');
  }
  try {
    let file = workspace;
    let stat;
    for (const part of parts) {
      if (!part || part === '.') continue;
      file = path.join(file, part);
      stat = fs.lstatSync(file);
      if (stat.isSymbolicLink()) throw new ActionError(name + ' cannot use symbolic links.');
    }
    if (!stat?.isFile()) throw new ActionError(name + ' must be a regular file.');
    if (stat.size > limit) throw new ActionError(name + ' exceeds the size limit.');

    // Keep the read bounded even if a producer is still appending to the file.
    const bytes = Buffer.alloc(stat.size + 1);
    const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    try {
      let size = 0;
      while (size < bytes.length) {
        const n = fs.readSync(fd, bytes, size, bytes.length - size);
        if (!n) break;
        size += n;
      }
      if (size !== stat.size) throw new ActionError(name + ' changed size while being read.');
    } finally {
      fs.closeSync(fd);
    }
    const data = bytes.subarray(0, stat.size);
    if (data.includes(0)) throw new ActionError(name + ' contains binary data.');
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch (error) {
    if (error instanceof ActionError) throw error;
    throw new ActionError('Cannot read ' + name + '. Check the path, permissions and UTF-8 encoding.');
  }
}

function summary(total, counts) {
  const rows = Object.entries(labels).map(([key, label]) =>
    '| ' + label + ' | ' + (counts[key] || 0) + ' |');
  return [
    '### Logrinse', '',
    '| Category | Replacements |', '| :--- | ---: |',
    ...rows, '| **Total** | **' + total + '** |', '',
    'Review the redacted file before sharing. Pattern matching can miss sensitive data.', ''
  ].join('\n');
}

function run(env) {
  const { GITHUB_WORKSPACE: workspace, RUNNER_TEMP: temp, GITHUB_OUTPUT: output } = env;
  if (!workspace || !temp || !output || /[\r\n]/.test(temp) ||
      !path.isAbsolute(workspace) || !path.isAbsolute(temp)) {
    throw new ActionError('Missing or invalid GitHub Actions runner environment.');
  }
  const policy = env['INPUT_FAIL-ON'] || 'never';
  if (!['never', 'secret', 'any'].includes(policy)) {
    throw new ActionError('Use never, secret or any for fail-on.');
  }
  const text = readInput(workspace, 'file', env.INPUT_FILE || '', 5 * 1024 * 1024);
  const termsFile = env['INPUT_TERMS-FILE'];
  const terms = termsFile
    ? [...new Set(readInput(workspace, 'terms-file', termsFile, 65536).split(/\r\n?|\n/).filter(Boolean))]
    : [];
  if (terms.length > 100) throw new ActionError('Use at most 100 distinct custom terms.');

  let result;
  try {
    result = redact(text, { terms });
  } catch (error) {
    if (error instanceof RangeError) throw new ActionError('Too many matches. Split the log and retry.');
    throw error;
  }
  const count = result.spans.length;
  const hasSecrets = Boolean(result.counts.SECRET);
  const dir = fs.mkdtempSync(path.join(temp, 'logrinse-'));
  const file = path.join(dir, 'redacted.log');
  fs.writeFileSync(file, result.text, { flag: 'wx', mode: 0o600 });

  if (env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(env.GITHUB_STEP_SUMMARY, summary(count, result.counts));
  }
  fs.appendFileSync(output, [
    'path=' + file,
    'count=' + count,
    'counts=' + JSON.stringify(result.counts),
    'has-secrets=' + hasSecrets, ''
  ].join('\n'));

  if ((policy === 'secret' && hasSecrets) || (policy === 'any' && count > 0)) {
    throw new ActionError('The log matched the fail-on policy. Review the counts in the job summary.');
  }
}

try {
  run(process.env);
} catch (error) {
  console.error('Logrinse:', error instanceof ActionError ? error.message : 'Could not process the log or save the results.');
  process.exitCode = 1;
}
