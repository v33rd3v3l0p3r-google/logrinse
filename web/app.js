'use strict';
const $ = id => document.getElementById(id);
const paths = {
  feedback: 'M21 15a3 3 0 0 1-3 3H9l-6 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3zM8 9h8M8 13h5',
  shield: 'M12 3 4 6v6q0 6 8 10 8-4 8-10V6z M8.5 12l2.5 2.5 5-5',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.1',
  upload: 'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  copy: 'M9 9h12v12H9zM15 6V3H3v12h3',
  file: 'M5 3h9l5 5v13H5z M14 3v6h5M9 13h6m-6 4h4',
  spark: 'M10 4q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9z M19 2v6m-3-3h6',
  settings: 'M3 7h5m4 0h9M3 17h10m4 0h4M8 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  check: 'M4 12l5 5L20 6', plus: 'M12 4v16M4 12h16',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v5m0-9v.1',
  external: 'M14 3h7v7m0-7L10 14M10 5H4v15h15v-6',
  code: 'M7 6l-6 6 6 6m10-12 6 6-6 6M14 4l-4 16', x: 'M6 6l12 12m0-12L6 18'
};
function icon(name, size = 17) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [key, value] of Object.entries({
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true
  })) svg.setAttribute(key, value);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
document.querySelectorAll('[data-icon]').forEach(el => el.append(icon(el.dataset.icon)));

const raw = $('raw');
const clean = $('clean');
const skip = new Set();
const limit = 1024 * 1024;
let result = '';
let timer;
function notify(message) {
  clearTimeout(timer);
  $('notice').textContent = message;
  $('notice').hidden = false;
  timer = setTimeout(() => $('notice').hidden = true, 3600);
}
const buttons = {};
for (const [type, label] of Object.entries(Logrinse.labels)) {
  const btn = buttons[type] = document.createElement('button');
  btn.id = type.toLowerCase();
  btn.setAttribute('aria-label', label);
  btn.onclick = () => {
    if (type === 'CUSTOM') {
      $('customBox').hidden = !$('customBox').hidden;
      if (!$('customBox').hidden) $('terms').focus();
    } else if (skip.has(type)) skip.delete(type);
    else skip.add(type);
    render();
  };
  $('rules').append(btn);
}
function sync() {
  $('overlay').scrollTop = $('inlines').scrollTop = raw.scrollTop;
  $('overlay').scrollLeft = raw.scrollLeft;
  $('outlines').scrollTop = clean.scrollTop;
}
function populateLines(id, text) {
  const count = (text.match(/\n/g) || []).length + 1;
  $(id).textContent = Array.from({ length: Math.min(count, 9999) }, (_, i) => i + 1).join('\n');
}
function highlight(node, text) {
  const mark = document.createElement('mark');
  mark.textContent = text;
  node.append(mark);
}
function selection() {
  return raw.value.slice(raw.selectionStart, raw.selectionEnd);
}
function updateMask() {
  const word = selection();
  $('mask').disabled = !result || !word.trim() || /[\r\n]/.test(word);
}
raw.addEventListener('select', updateMask);
document.addEventListener('selectionchange', updateMask);
$('mask').onclick = () => {
  const word = selection();
  if (!word.trim() || /[\r\n]/.test(word) || !result) return;
  const terms = $('terms').value.split('\n').filter(Boolean);
  if (terms.includes(word)) return notify('Already in Custom text.');
  if (terms.length >= 100) return notify('Use up to 100 custom terms.');
  $('terms').value = [...terms, word].join('\n');
  raw.setSelectionRange(raw.selectionEnd, raw.selectionEnd);
  render();
  notify(result ? 'All exact matches masked. Edit Custom text to undo.' : 'Review Custom text to fix the scan error.');
};
function render() {
  let input = raw.value;
  let counts = {}, spans = [];
  let error;
  result = '';
  $('demo').hidden = input !== sample;
  $('clear').textContent = input ? 'Clear' : 'Load sample';
  try {
    if (new Blob([input]).size > limit) throw Error('Over 1 MiB. Paste a smaller section.');
    const terms = $('terms').value.split('\n').filter(Boolean);
    if (terms.length > 100) throw Error('Use up to 100 custom terms.');
    ({ text: result, counts, spans } = Logrinse.redact(input, { skip: [...skip], terms }));
  } catch (err) {
    error = err.message;
  }
  const before = document.createDocumentFragment();
  const after = document.createDocumentFragment();
  let cursor = 0;
  for (const hit of spans) {
    const gap = input.slice(cursor, hit.start);
    before.append(gap);
    after.append(gap);
    highlight(before, input.slice(hit.start, hit.end));
    highlight(after, hit.alias);
    cursor = hit.end;
  }
  before.append(input.slice(cursor) + '\n');
  if (!error) after.append(input.slice(cursor));
  $('overlay').replaceChildren(before);
  clean.replaceChildren(after);
  populateLines('inlines', input);
  populateLines('outlines', result);
  $('total').textContent = error || spans.length + ' redacted';
  $('total').style.background = error ? '#ffe5d6' : '';
  for (const id of ['copy', 'save', 'markdown']) $(id).disabled = !result;
  updateMask();
  for (const [type, btn] of Object.entries(buttons)) {
    const custom = type === 'CUSTOM';
    if (custom) btn.setAttribute('aria-expanded', !$('customBox').hidden);
    else btn.setAttribute('aria-pressed', !skip.has(type));
    const count = document.createElement('span');
    count.textContent = counts[type] || 0;
    btn.replaceChildren(icon(custom || skip.has(type) ? 'plus' : 'check', 15), Logrinse.labels[type]);
    if (!custom || counts[type]) btn.append(count);
  }
  sync();
}
raw.onscroll = clean.onscroll = sync;
raw.oninput = $('terms').oninput = render;
$('reset').onclick = () => {
  skip.clear();
  $('terms').value = '';
  $('customBox').hidden = true;
  render();
};
$('clear').onclick = () => {
  if (raw.value) {
    $('terms').value = '';
    $('customBox').hidden = true;
  }
  raw.value = raw.value ? '' : sample;
  clean.scrollTop = clean.scrollLeft = 0;
  render();
  raw.focus();
};
// Selecting the whole sample on focus swallows the first double-click on a word.
raw.onpaste = () => {
  if (raw.value === sample && raw.selectionStart === raw.selectionEnd) raw.select();
};
$('upload').onclick = () => $('file').click();
async function load(file) {
  if (!file) return;
  if (file.size > limit) return notify('Choose a file up to 1 MiB.');
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    if (text.includes('\0')) throw Error();
    raw.value = text;
    clean.scrollTop = clean.scrollLeft = 0;
    render();
  } catch { notify('Choose a readable UTF-8 text file.'); }
}
$('file').onchange = e => { load(e.target.files[0]); e.target.value = ''; };
document.ondragover = e => e.preventDefault();
document.ondrop = e => { e.preventDefault(); load(e.dataTransfer.files[0]); };
$('help').onclick = () => $('guide').showModal();
$('close').onclick = () => $('guide').close();
$('feedback').onclick = () => $('contribute').showModal();
$('dismiss').onclick = () => $('contribute').close();
const support = $('support-dialog');
if (location.protocol === 'file:') {
  const button = document.createElement('button');
  button.id = 'support';
  button.className = 'plain';
  button.textContent = $('support').textContent;
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', support.id);
  button.onclick = () => support.showModal();
  $('support').replaceWith(button);
}
$('support').prepend(support.querySelector(':scope > svg').cloneNode(true));
$('support-close').onclick = () => support.close();
function followSupportLink() {
  if (location.hash === '#support' && !support.open) support.showModal();
}
window.addEventListener('hashchange', followSupportLink);
followSupportLink();
async function copy(markdown) {
  if (!result) return;
  const text = markdown ? LogrinseMarkdown(result) : result;
  try {
    await navigator.clipboard.writeText(text);
    notify(markdown ? 'Markdown copied' : 'Clean log copied');
  } catch { notify('Clipboard unavailable. Select the clean text and copy it manually.'); }
}
$('copy').onclick = () => copy(false);
$('markdown').onclick = () => copy(true);
$('save').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([result], { type: 'text/plain' }));
  link.download = 'clean.log';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
raw.value = sample;
render();
