import * as assert from 'assert';
import * as path from 'path';
import * as vscode from 'vscode';

const EXTENSION_ID = 'oderwat.indent-rainbow';

suite('indent-rainbow', () => {
  test('extension is present and activates', async () => {
    const ext = vscode.extensions.getExtension(EXTENSION_ID);
    assert.ok(ext, `${EXTENSION_ID} should be installed in the test instance`);
    await ext.activate();
    assert.strictEqual(ext.isActive, true);
  });

  test('opening an indented file does not throw', async () => {
    const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    assert.ok(root, 'tests/ should be opened as workspace folder');
    const doc = await vscode.workspace.openTextDocument(path.join(root, '4_space_indent.txt'));
    const editor = await vscode.window.showTextDocument(doc);
    // wait for updateDelay
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert.strictEqual(vscode.window.activeTextEditor, editor);
  });
});
