export const ASSET_VERSION = '2026-12-23-bang-ghim';

export function withAssetVersion(url: string): string {
  if (/^[a-z]+:\/\//i.test(url) || url.includes('?')) return url;
  return `${url}?v=${ASSET_VERSION}`;
}
