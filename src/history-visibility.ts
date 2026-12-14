// A resizing conversation column otherwise lays out every table and paragraph
// for every intermediate width. Only lend Chromium already measured rows.
// Keep the live transcript, sticky groups and floating controls in host layout.
const rowSelector = '[data-conversation-region="chat"] [data-chat-turn][data-chat-node-key]:not([hidden], [data-turn-process-member], [data-chat-motion])';

export function trackHistoryVisibility() {
  const tracked = new Set<HTMLElement>();
  const managed = new Map<HTMLElement, string>();
  function release(row: HTMLElement) {
    const size = managed.get(row);
    if (!size) return;
    managed.delete(row);
    if (row.style.containIntrinsicBlockSize === size) row.style.removeProperty('contain-intrinsic-block-size');
    if (row.style.contentVisibility === 'auto') row.style.removeProperty('content-visibility');
  }
  const margins = {rootMargin: '800px 0px', scrollMargin: '800px 0px'};
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const row = entry.target as HTMLElement;
      if (!tracked.has(row)) continue;
      const height = entry.boundingClientRect.height;
      if (entry.isIntersecting || !height) {
        release(row);
      } else if (!row.style.contentVisibility && !row.style.containIntrinsicBlockSize) {
        row.style.containIntrinsicBlockSize = `auto ${height}px`;
        row.style.contentVisibility = 'auto';
        managed.set(row, row.style.containIntrinsicBlockSize);
      }
    }
  }, margins);
  return {
    sync() {
      const rows = new Set(document.querySelectorAll<HTMLElement>(rowSelector));
      for (const row of tracked) {
        if (rows.has(row)) continue;
        observer.unobserve(row);
        tracked.delete(row);
        release(row);
      }
      for (const row of rows) {
        if (tracked.has(row)) continue;
        tracked.add(row);
        observer.observe(row);
      }
    },
    dispose() {
      observer.disconnect();
      tracked.clear();
      for (const row of managed.keys()) release(row);
    },
  };
}
