import * as vscode from 'vscode';

const suppressedUntil = new Map<string, number>();

/**
 * Temporarily suppress auto-open for a document (used when the user clicks
 * "Open XML source" so the preview does not reclaim the tab right after).
 */
export function suppressAutoOpen(uri: vscode.Uri, ttlMs = 2000): void {
  suppressedUntil.set(uri.toString(), Date.now() + ttlMs);
}

export function isAutoOpenSuppressed(uri: vscode.Uri): boolean {
  const key = uri.toString();
  const until = suppressedUntil.get(key);
  if (until === undefined) {
    return false;
  }
  if (Date.now() > until) {
    suppressedUntil.delete(key);
    return false;
  }
  return true;
}
