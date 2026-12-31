/**
 * Give an OPFS file a length, longer or shorter than it is.
 *
 * Longer is a byte written at the new end, not `truncate`: in an Incognito window Chromium keeps
 * OPFS files in memory, and once a file takes about 1 GiB of it, a `truncate` that makes the file
 * longer can take the whole browser down, every window with it (Chromium 2026-12, from an empty
 * page: 1100 MiB to 1200, or 64 MiB at a time from 1024). A write to the same place grows the file,
 * or throws `QuotaExceededError` when there is no room (about 2 GiB there). What lies between the
 * old end and the new one reads as zeros either way.
 */
export function setFileSize(handle: FileSystemSyncAccessHandle, size: number): void {
  const now = handle.getSize();
  if (size < now) {
    handle.truncate(size);
  } else if (size > now) {
    const written = handle.write(new Uint8Array(1), { at: size - 1 });
    if (written !== 1) throw new Error(`ENOSPC: the file did not grow from ${now} to ${size} bytes`);
  }
}
