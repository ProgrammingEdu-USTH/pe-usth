'use client';

import { createContext, useContext } from 'react';

import type { Box } from './book-motion';
import type { BookshelfCourse, BookshelfSlug } from './bookshelf-catalog';

/** Những gì BookStage cho các trang của Tủ sách dùng. Đứng riêng để ảnh bìa và cảnh nền đọc được mà không nhập vòng. */
export type Stage = {
  /** Đang mùa Giáng Sinh: cảnh có cành thông, sách có tuyết đọng. Tuyết rơi thì theo `lib/snow`. */
  christmas: boolean;
  /** Cuốn đang bay; ô thật của nó ở hai trang phải ẩn đi tới khi nó đáp xuống. */
  flying: { slug: BookshelfSlug; mode: 'pull' | 'return' } | null;
  /** Bấm một cuốn trên kệ. Trả false khi người học tắt chuyển động: người gọi để liên kết đi như thường. */
  pull: (course: BookshelfCourse, doneStages: number[], cabinet: HTMLElement, navigate: () => void) => boolean;
  putBack: (course: BookshelfCourse, doneStages: number[], navigate: () => void) => boolean;
  /** Trang vừa dựng báo có mặt: màn bìa sau khi rút sách, kệ sau khi cất sách. */
  coverReady: (el: HTMLElement) => void;
  shelfReady: (cabinet: HTMLElement) => void;
  /** Đang đọc trong sách: tuyết tan để không rơi lên chữ. */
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

