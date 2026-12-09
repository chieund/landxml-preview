import * as vscode from 'vscode';
import { suppressAutoOpen } from '../autoOpenState';

export const VIEW_TYPE = 'landxml.preview';
export const VIEW_TYPE_XML = 'landxml.preview.xml';

function nonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < 32; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

export class LandXmlEditorProvider implements vscode.CustomTextEditorProvider {
  public static readonly viewType = VIEW_TYPE;

  public constructor(private readonly context: vscode.ExtensionContext) {}

  public async resolveCustomTextEditor(
    document: vscode.TextDocument,
    panel: vscode.WebviewPanel,
    _token: vscode.CancellationToken,
  ): Promise<void> {
    const { webview } = panel;
    const distDir = vscode.Uri.joinPath(this.context.extensionUri, 'dist');
    const mediaDir = vscode.Uri.joinPath(this.context.extensionUri, 'media');

    webview.options = {
      enableScripts: true,
      localResourceRoots: [distDir, mediaDir],
    };

    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(distDir, 'webview.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(mediaDir, 'preview.css'));
    const cspNonce = nonce();

    webview.html = this.buildHtml(webview, scriptUri, styleUri, cspNonce);

    const pushDocument = () => {
      void webview.postMessage({
        type: 'update',
        fileName: document.uri.path.split('/').pop() ?? document.fileName,
        text: document.getText(),
      });
    };

    let pushTimer: ReturnType<typeof setTimeout> | undefined;
    const schedulePush = () => {
      if (pushTimer) {
        clearTimeout(pushTimer);
      }
      pushTimer = setTimeout(pushDocument, 150);
    };

    const messageSub = webview.onDidReceiveMessage((message: unknown) => {
      if (typeof message !== 'object' || message === null) {
        return;
      }
      const msg = message as { type?: string };
      if (msg.type === 'ready') {
        pushDocument();
      }
      if (msg.type === 'reveal') {
        // Bring the underlying text document back into focus (used by the "Open XML" button).
        suppressAutoOpen(document.uri);
        void vscode.window.showTextDocument(document, { preview: false, viewColumn: panel.viewColumn });
      }
    });

    const changeSub = vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.document.uri.toString() === document.uri.toString()) {
        schedulePush();
      }
    });

    panel.onDidDispose(() => {
      if (pushTimer) {
        clearTimeout(pushTimer);
      }
      messageSub.dispose();
      changeSub.dispose();
    });
  }

  private buildHtml(
    webview: vscode.Webview,
    scriptUri: vscode.Uri,
    styleUri: vscode.Uri,
    cspNonce: string,
  ): string {
    const csp = [
      "default-src 'none'",
      `img-src ${webview.cspSource} data: blob:`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `font-src ${webview.cspSource}`,
      `script-src 'nonce-${cspNonce}'`,
      `connect-src ${webview.cspSource}`,
    ].join('; ');

    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="${styleUri}" />
  <title>LandXML Preview</title>
</head>
<body>
  <div id="app"></div>
  <script nonce="${cspNonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}
