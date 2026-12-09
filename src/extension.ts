import * as vscode from 'vscode';
import { LandXmlEditorProvider, VIEW_TYPE, VIEW_TYPE_XML } from './preview/LandXmlEditorProvider';
import { isAutoOpenSuppressed } from './autoOpenState';

/** `.xml` uses its own viewType (declared with priority "option"); `.landxml` is the default. */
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
    // Same provider, separate viewType for *.xml so we do not take over the
    // default action for every XML file; files containing LandXML open automatically.
    vscode.window.registerCustomEditorProvider(VIEW_TYPE_XML, provider, registration),
  );

  const resolveTarget = (uri?: vscode.Uri): vscode.Uri | undefined =>
    uri && uri instanceof vscode.Uri ? uri : vscode.window.activeTextEditor?.document.uri;

  context.subscriptions.push(
    vscode.commands.registerCommand('landxml.preview.open', async (uri?: vscode.Uri) => {
      const target = resolveTarget(uri);
      if (!target) {
        void vscode.window.showWarningMessage('No LandXML file is currently open.');
        return;
      }
      await vscode.commands.executeCommand('vscode.openWith', target, viewTypeFor(target));
    }),

    vscode.commands.registerCommand('landxml.preview.openToSide', async (uri?: vscode.Uri) => {
      const target = resolveTarget(uri);
      if (!target) {
        void vscode.window.showWarningMessage('No LandXML file is currently open.');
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

  // --- Auto-open preview for *.xml files that contain LandXML --------------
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
      // If it cannot be opened (e.g. a special read-only mode), ignore it.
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
