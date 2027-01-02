'use client';

import { useEffect } from 'react';

import { withAssetVersion } from '@/lib/assetVersion';

const BRIDGE = '/static/js/pe-bridge.js';

function loadOrdered(srcs: string[]): void {
  const pending: Promise<void>[] = [];
  for (const rawSrc of srcs) {
    const src = withAssetVersion(rawSrc);
    if (document.querySelector(`script[data-pe-legacy="${src}"]`)) continue;
    pending.push(new Promise<void>((resolve) => {
      const el = document.createElement('script');
      el.src = src;
      el.async = false;
      el.dataset.peLegacy = src;
      el.onload = () => resolve();
      el.onerror = () => {
        console.error('[LegacyScripts] không nạp được', src);
        resolve();
      };
      document.body.appendChild(el);
    }));
  }
  Promise.all(pending).then(() => document.dispatchEvent(new Event('pe:legacy-ready')));
}

export default function LegacyScripts({
  srcs,
  globals,
  prepare,
}: {
  srcs: string[];
  globals?: Record<string, unknown>;
  prepare?: () => void;
}) {
  useEffect(() => {
    if (globals) Object.assign(window, globals);
    if (prepare) prepare();
    loadOrdered([BRIDGE, ...srcs]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
