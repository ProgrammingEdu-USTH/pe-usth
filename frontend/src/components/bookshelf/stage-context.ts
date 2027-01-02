'use client';

import { createContext, useContext } from 'react';

import type { Box } from './book-motion';
import type { BookshelfCourse, BookshelfSlug } from './bookshelf-catalog';

export type Stage = {
  christmas: boolean;
  flying: { slug: BookshelfSlug; mode: 'pull' | 'return' } | null;
  pull: (course: BookshelfCourse, doneStages: number[], cabinet: HTMLElement, navigate: () => void) => boolean;
  putBack: (course: BookshelfCourse, doneStages: number[], navigate: () => void) => boolean;
  coverReady: (el: HTMLElement) => void;
  shelfReady: (cabinet: HTMLElement) => void;
  setReading: (on: boolean) => void;
  puff: (box: Box, count: number) => void;
};

const noop = () => undefined;
const EMPTY: Stage = {
  christmas: false,
  flying: null,
  pull: () => false,
  putBack: () => false,
  coverReady: noop,
  shelfReady: noop,
  setReading: noop,
  puff: noop,
};

export const StageContext = createContext<Stage>(EMPTY);
export const useBookStage = () => useContext(StageContext);

