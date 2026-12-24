'use strict';
const vscode = require('vscode');
const { readFileSync } = require('node:fs');
const { randomUUID } = require('node:crypto');
const { createPreview, maskPhrase } = require('./preview.js');
const markdown = require('../markdown.js');
const { labels } = require('../redact.js');

function activate(context) {
  const { commands, workspace, window, ViewColumn } = vscode;
  const previews = new Map();
  const state = editor => editor && previews.get(editor.document.uri.toString());
  const highlight = window.createTextEditorDecorationType({
    backgroundColor: new vscode.ThemeColor('editor.findMatchHighlightBackground'),
    border: '1px solid',
    borderColor: new vscode.ThemeColor('editorInfo.foreground'),
    borderRadius: '3px'
  });
  const status = window.createStatusBarItem(vscode.StatusBarAlignment.Right, 120);
  status.command = 'logrinse.next';

  function update() {
    for (const editor of window.visibleTextEditors) {
      const preview = state(editor);
      if (preview) editor.setDecorations(highlight, preview.ranges.map(r =>
        new vscode.Range(editor.document.positionAt(r.start), editor.document.positionAt(r.end))));
    }
    const current = state(window.activeTextEditor);
    if (!current) return status.hide();
    const total = current.ranges.length;
    status.text = '$(eye-closed) ' + total + (total === 1 ? ' replacement' : ' replacements');
    status.tooltip = [...Object.entries(current.counts).map(([key, n]) => labels[key] + ': ' + n),
      'Review before sharing. Click to jump to the next replacement.'].join('\n');
    status.show();
  }

  context.subscriptions.push(highlight, status,
    workspace.registerTextDocumentContentProvider('logrinse', {
      provideTextDocumentContent: uri => previews.get(uri.toString())?.text
    }),
    workspace.onDidCloseTextDocument(doc => previews.delete(doc.uri.toString())),
    window.onDidChangeVisibleTextEditors(update),
    window.onDidChangeActiveTextEditor(update),
    { dispose: () => previews.clear() }
  );

  async function show(preview, column = ViewColumn.Beside) {
    const uri = vscode.Uri.from({ scheme: 'logrinse', path: '/' + randomUUID() + '/Redacted log.txt' });
    previews.set(uri.toString(), preview);
    try {
      const doc = await workspace.openTextDocument(uri);
      await window.showTextDocument(doc, { viewColumn: column, preview: false });
      update();
      window.setStatusBarMessage('Logrinse · Review the whole preview before sharing. Patterns can miss details.', 7000);
    } catch {
      previews.delete(uri.toString());
      window.showErrorMessage('Logrinse could not open the preview.');
    }
  }

  function scan(editor, selectionOnly) {
    if (!editor || editor.document.uri.scheme === 'logrinse') {
      window.showWarningMessage('Open the original log in a text editor first.');
      return;
    }
    if (selectionOnly && (editor.selections.length !== 1 || editor.selection.isEmpty)) {
      window.showWarningMessage('Select one block of log text first.');
      return;
    }
    const { document, selection } = editor;
    const last = document.lineAt(document.lineCount - 1).range.end;
    if (document.offsetAt(last) > 1024 * 1024) throw new RangeError('Open a log up to 1 MiB or use the Logrinse CLI.');
    const text = document.getText();
    return show(selectionOnly
      ? createPreview(text, document.offsetAt(selection.start), document.offsetAt(selection.end))
      : createPreview(text));
  }

  function register(command, action, previewOnly = false) {
    context.subscriptions.push(commands.registerCommand('logrinse.' + command, async () => {
      const editor = window.activeTextEditor;
      const preview = state(editor);
      if (previewOnly && !preview) {
        window.showWarningMessage('Open a Logrinse preview first.');
        return;
      }
      try {
        await action(editor, preview);
      } catch (error) {
        const message = error instanceof RangeError || error instanceof TypeError
          ? error.message : 'Logrinse could not complete that command.';
        window.showErrorMessage(message);
      }
    }));
  }
  register('redactSelection', editor => scan(editor, true));
  register('redactDocument', editor => scan(editor, false));
  register('trySample', () => show(createPreview(readFileSync(context.asAbsolutePath('sample.txt'), 'utf8')),
    ViewColumn.Active));
  register('next', (editor, preview) => {
    if (!preview.ranges.length) {
      window.setStatusBarMessage('Logrinse · No replacements. Check for missed private details.', 5000);
      return;
    }
    const cursor = editor.document.offsetAt(editor.selection.end);
    const next = preview.ranges.find(r => r.start >= cursor) || preview.ranges[0];
    editor.selection = new vscode.Selection(editor.document.positionAt(next.start), editor.document.positionAt(next.end));
    editor.revealRange(editor.selection);
  }, true);
  register('mask', (editor, preview) => {
    const { document, selection } = editor;
    if (editor.selections.length !== 1) {
      window.showWarningMessage('Select one phrase first.');
      return;
    }
    return show(maskPhrase(preview, document.offsetAt(selection.start), document.offsetAt(selection.end)),
      ViewColumn.Active);
  }, true);
  for (const cmd of ['copy', 'copyMarkdown']) {
    register(cmd, async (_editor, preview) => {
      await vscode.env.clipboard.writeText(cmd === 'copy' ? preview.text : markdown(preview.text));
      window.setStatusBarMessage('Logrinse · Copied the full preview.', 4000);
    }, true);
  }
}
module.exports = { activate };
