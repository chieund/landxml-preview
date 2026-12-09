import * as vscode from 'vscode';

const suppressedUntil = new Map<string, number>();

/**
 * Tạm chặn auto-open cho một tài liệu (dùng khi người dùng bấm "Mở XML nguồn",
 * để preview không giành lại tab ngay sau đó).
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
