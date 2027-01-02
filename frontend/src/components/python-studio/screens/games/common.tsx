'use client';

import type { GameState, PlayGame } from '@/lib/studio-lesson';

import c from '../../studio-chrome.module.css';
import type { LessonScreenProps } from '../props';

export type GameOf<K extends PlayGame['type']> = Extract<PlayGame, { type: K }>;

export type GameProps<K extends PlayGame['type']> = Pick<
  LessonScreenProps,
  'scr' | 'metaLabel' | 'verdict' | 'checked' | 'flash' | 'setFlash' | 'updateGame'
> & {
  game: GameOf<K>;
  state: GameState;
};

export function FlashNote({ flash }: { flash: string }) {
  if (!flash) return null;
  return (
    <div className={`${c.note} ${c.noteWarn}`} role="status">
      {flash}
    </div>
  );
}
