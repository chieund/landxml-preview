import * as vscode from 'vscode';
import { LandXmlEditorProvider, VIEW_TYPE, VIEW_TYPE_XML } from './preview/LandXmlEditorProvider';
import { isAutoOpenSuppressed } from './autoOpenState';

/** `.xml` dùng viewType riêng (khai báo với priority "option"), còn `.landxml` là mặc định. */
function viewTypeFor(uri: vscode.Uri): string {
  return /\.xml$/i.test(uri.path) ? VIEW_TYPE_XML : VIEW_TYPE;
}

function looksLikeLandXml(head: string): boolean {
  return /<LandXML[\s>]/.test(head);
}

export function activate(context: vscode.ExtensionContext): void {
  const provider = new LandXmlEditorProvider(context);

  const registration = {
    webviewOptions: { retainContextWhenHidden: true },
    supportsMultipleEditorsPerDocument: false,
  };

  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, provider, registration),
    // Cùng provider, viewType riêng cho *.xml để không chiếm quyền mở mặc định
    // của mọi tệp XML; tệp nào có nội dung LandXML sẽ được tự mở bằng preview.
    vscode.window.registerCustomEditorProvider(VIEW_TYPE_XML, provider, registration),
  );

  const resolveTarget = (uri?: vscode.Uri): vscode.Uri | undefined =>
    uri && uri instanceof vscode.Uri ? uri : vscode.window.activeTextEditor?.document.uri;

  context.subscriptions.push(
    vscode.commands.registerCommand('landxml.preview.open', async (uri?: vscode.Uri) => {
      const target = resolveTarget(uri);
      if (!target) {
        void vscode.window.showWarningMessage('Không có tệp LandXML nào đang mở.');
        return;
      }
      await vscode.commands.executeCommand('vscode.openWith', target, viewTypeFor(target));
    }),

    vscode.commands.registerCommand('landxml.preview.openToSide', async (uri?: vscode.Uri) => {
      const target = resolveTarget(uri);
      if (!target) {
        void vscode.window.showWarningMessage('Không có tệp LandXML nào đang mở.');
        return;
      }
      await vscode.commands.executeCommand(
        'vscode.openWith',
        target,
        viewTypeFor(target),
        vscode.ViewColumn.Beside,
      );
    }),
  );

  // --- Tự mở preview cho tệp *.xml có nội dung LandXML ---------------------
  const handled = new Set<string>();

  const maybeAutoOpen = async (document: vscode.TextDocument): Promise<void> => {
    if (!/\.xml$/i.test(document.uri.path)) {
      return;
    }
    if (!vscode.workspace.getConfiguration('landxml').get<boolean>('preview.autoOpen', true)) {
      return;
    }
    if (isAutoOpenSuppressed(document.uri)) {
      handled.add(document.uri.toString());
      return;
    }

    const key = document.uri.toString();
    if (handled.has(key)) {
      return;
    }

    const lastLine = Math.min(document.lineCount - 1, 50);
    if (lastLine < 0) {
      return;
    }
    const head = document.getText(new vscode.Range(0, 0, lastLine, 0));
    if (!looksLikeLandXml(head)) {
      return;
    }

    handled.add(key);
    try {
      await vscode.commands.executeCommand('vscode.openWith', document.uri, VIEW_TYPE_XML);
    } catch {
      // Nếu không mở được (ví dụ đang ở chế độ readonly đặc biệt), bỏ qua.
      handled.delete(key);
    }
  };

  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((document) => {
      void maybeAutoOpen(document);
    }),
    vscode.workspace.onDidCloseTextDocument((document) => {
      handled.delete(document.uri.toString());
    }),
  );

  for (const document of vscode.workspace.textDocuments) {
    void maybeAutoOpen(document);
  }
}

export function deactivate(): void {
  // nothing to clean up
}
