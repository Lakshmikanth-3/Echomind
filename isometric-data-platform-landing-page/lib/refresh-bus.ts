'use client';

import { useEffect } from 'react';

// Studio, MemoryGraphSection, StatsSection, and AssetGallerySection are
// sibling sections on one page, not parent/child — a plain window event is
// the simplest way to let "I just approved something" in Studio refresh the
// independent sections below it without lifting state into page.tsx.
const EVENT_NAME = 'echomind:refresh';

export function notifyRefresh() {
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function useRefreshListener(callback: () => void) {
  useEffect(() => {
    window.addEventListener(EVENT_NAME, callback);
    return () => window.removeEventListener(EVENT_NAME, callback);
  }, [callback]);
}
