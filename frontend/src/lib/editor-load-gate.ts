export const EDITOR_LOAD_TIMEOUT_MS = 25_000;

export type EditorLoadSignals = {
  mounted: boolean;
  rejected: boolean;
  elapsedMs: number;
  timeoutMs?: number;
};

export type EditorLoadPhase = 'ready' | 'loading' | 'failed';

export function editorLoadPhase(signals: EditorLoadSignals): EditorLoadPhase {
  if (signals.mounted) return 'ready';
  if (signals.rejected) return 'failed';

  const timeoutMs =
    Number.isFinite(signals.timeoutMs) && (signals.timeoutMs as number) > 0
      ? (signals.timeoutMs as number)
      : EDITOR_LOAD_TIMEOUT_MS;

  if (!Number.isFinite(signals.elapsedMs) || signals.elapsedMs < 0) return 'loading';

  return signals.elapsedMs >= timeoutMs ? 'failed' : 'loading';
}
