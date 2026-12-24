'use strict';

// Keep embedded backticks inside the code block, even on a line of their own.
function LogrinseMarkdown(text) {
  let width = 3;
  for (const match of text.matchAll(/`+/g)) width = Math.max(width, match[0].length + 1);
  const fence = '`'.repeat(width);
  const newline = !text || /[\r\n]$/.test(text) ? '' : '\n';
  return fence + 'text\n' + text + newline + fence + '\n';
}

if (typeof module !== 'undefined') module.exports = LogrinseMarkdown;
