/**
 * The longest a file is made with `truncate`; past it, with a write at the new end.
 *
 * In an Incognito window Chromium keeps OPFS files in memory, and growing one there with `truncate`
 * asks for twice the room it had. Past 2 GiB that takes the whole browser down, every window with
 * it (Chromium 2026-12, from an empty page: 1100 MiB to 1200, or 64 MiB at a time from 1024). A
 * file of at most this length never had more than this, so twice it is still allowed.
 *
 * A write to the same place grows the file too, or throws `QuotaExceededError` when there is no
 * room (about 2 GiB there). It is not used below the limit because Firefox's next `flush` after it
 * takes some 35 ms longer.
 */
export const growth = { truncateUpTo: 960 * 1024 * 1024 };

/**
 * Give an OPFS file a length, longer or shorter than it is. What a longer one gains reads as zeros.
 */
export function setFileSize(handle: FileSystemSyncAccessHandle, size: number): void {
  if (size <= growth.truncateUpTo) return handle.truncate(size);
  const now = handle.getSize();
  if (size < now) {
    handle.truncate(size);
  } else if (size > now) {
    const written = handle.write(new Uint8Array(1), { at: size - 1 });
    if (written !== 1) throw new Error(`ENOSPC: the file did not grow from ${now} to ${size} bytes`);
  }
}
