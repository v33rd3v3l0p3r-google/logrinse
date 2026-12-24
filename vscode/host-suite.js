'use strict';

// Run through VS Code's --extensionTestsPath in a disposable profile.
exports.run = async function () {
  const assert = require('node:assert/strict');
  const vscode = require('vscode');
  const { commands, window, workspace } = vscode;
  const input = 'password=fictional-value retry 192.0.2.1 failed 192.0.2.1';
  const source = await workspace.openTextDocument({ language: 'plaintext', content: input });
  const editor = await window.showTextDocument(source);
  assert.equal(window.activeTextEditor?.document, source);
  const column = editor.viewColumn;
  const seen = new Set();

  async function preview(command) {
    console.log('LOGRINSE_HOST command', command);
    let timer;
    try {
      await Promise.race([
        commands.executeCommand('logrinse.' + command),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('Timeout during ' + command)), 20000);
        })
      ]);
    } finally {
      clearTimeout(timer);
    }
    const opened = window.visibleTextEditors.find(({ document }) =>
      document.uri.scheme === 'logrinse' && !seen.has(document.uri.toString()));
    assert.ok(opened, command + ' should open an independent preview');
    const { document } = opened;
    const uri = document.uri.toString(true);
    assert.ok(!uri.includes(source.uri.path));
    assert.doesNotMatch(uri, /untitled:|fictional|192\.0\.2|demo_token|mira/i);
    assert.notEqual(workspace.fs.isWritableFileSystem(document.uri.scheme), true);
    assert.equal(document.isDirty, false);
    assert.equal(source.getText(), input);
    seen.add(document.uri.toString());
    return document;
  }

  const start = input.indexOf('iction');
  await vscode.extensions.getExtension('v33rd3v3l0p3r-google.logrinse').activate();
  editor.selection = new vscode.Selection(0, start, 0, start + 6);
  assert.equal(editor.document.getText(editor.selection), 'iction');
  const excerpt = await preview('redactSelection');
  assert.equal(excerpt.getText(), '[SECRET_1]');
  assert.ok(window.visibleTextEditors.some(e => e.document === source));

  await window.showTextDocument(source, column);
  const full = await preview('redactDocument');
  assert.equal(full.getText(), 'password=[SECRET_1] retry [IP_1] failed [IP_1]');

  const sample = await preview('trySample');
  assert.match(sample.getText(), /Authorization: Bearer \[SECRET_1\]/);
  assert.equal(sample.getText().split('[EMAIL_1]').length - 1, 2);
  assert.doesNotMatch(sample.getText(), /mira|demo_token|192\.0\.2/i);
  await commands.executeCommand('logrinse.next');
  const sampleEditor = window.activeTextEditor;
  assert.equal(sample.getText(sampleEditor.selection), '[IP_1]');
  const shop = sample.getText().indexOf('shop');
  assert.ok(shop >= 0);
  sampleEditor.selection = new vscode.Selection(sample.positionAt(shop), sample.positionAt(shop + 4));
  const masked = await preview('mask');
  assert.equal(masked.getText().split('[CUSTOM_1]').length - 1, 2);
  assert.doesNotMatch(masked.getText(), /shop/);
  assert.ok(sample.getText().includes('shop'));
  assert.equal(excerpt.getText(), '[SECRET_1]');
  assert.equal(full.getText(), 'password=[SECRET_1] retry [IP_1] failed [IP_1]');
  console.log('LOGRINSE_HOST_OK selection document sample navigate mask');
};
