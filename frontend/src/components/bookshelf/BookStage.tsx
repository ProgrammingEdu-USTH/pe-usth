'use client';

import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useSnow } from '@/components/snow/use-snow';
import { startSnow, type Snow } from '@/lib/snow/engine';
import { snowTired } from '@/lib/snow/state';
import { mangYeu } from '@/lib/tai-python';

import { BookCoverArt, BookShadow, COVER_SIZES, warmCover } from './BookCoverArt';
import { type Box, boxOf, COVERED_MS, playFlight, PULL_MS, RETURN_MS, reducedMotion, whenDone, whenPainted } from './book-motion';
import type { BookshelfCourse } from './bookshelf-catalog';
import { SceneImage } from './SceneImage';
import { coverVars } from './scene-place';
import { StageContext, type Stage } from './stage-context';
import styles from './book-stage.module.css';

type Flight = {
  mode: 'pull' | 'return';
  course: BookshelfCourse;
  doneStages: number[];
  /** Rút sách: ô của cuốn sách trên kệ lúc bấm. Cất sách: chưa biết cho tới khi kệ dựng xong. */
  slot: Box | null;
};

const noop = () => undefined;
/** Ô của mặt bìa khi sách đứng yên: đo phần tử bao ngoài, vì chính bìa đang nhấc lên dưới con trỏ. */
const slotBox = (cover: Element): Box => boxOf(cover.parentElement ?? cover);
/** Tuyết dạt nhẹ ra theo lớp kệ, không theo cỡ cuốn sách. */
const SNOW_ZOOM = 1.2;

/**
 * Sân khấu chung của Tủ sách, nằm ở layout nên SỐNG QUA lúc đổi trang: kệ và màn bìa là hai trang khác nhau, còn cuốn sách
 * đang bay, cảnh nền đang chuyển và tuyết đang rơi thì chỉ có một. Trước đây mỗi trang tự lo nửa của mình và giữa hai nửa
 * là một nhịp màn tối đen.
 */
export function BookStage({ christmas, children }: { christmas: boolean; children: ReactNode }) {
  const [flight, setFlight] = useState<Flight | null>(null);
  const [reading, setReading] = useState(false);
  const [sceneWanted, setSceneWanted] = useState(false);
  const snowOn = useSnow() === 'roi';

  const sceneRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const liftRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snowRef = useRef<Snow | null>(null);
  const meltRef = useRef<() => void>(noop);
  const cabinetRef = useRef<HTMLElement | null>(null);
  const navigateRef = useRef<() => void>(noop);
  const flightRef = useRef<Flight | null>(null);
  /** Chuyến cất sách đã chạy: kệ có thể báo sẵn sàng hai lần, lần sau đo phải cuốn sách đang bay. */
  const landingRef = useRef<Flight | null>(null);
  const landedRef = useRef<Promise<void>>(Promise.resolve());
  const playedRef = useRef<Animation[]>([]);

  // Cảnh màn bìa có mặt sẵn ở lớp phủ (trong suốt) sau khi trang đã xong việc gấp: tới lúc bấm mới dựng thì trình duyệt còn
  // giải mã hai tấm ảnh lớn, và lớp mới "bật" ra giữa chuyến bay thay vì tan vào.
  // Mạng yếu thì thôi: cú bấm giật vài khung hình còn hơn trừ dung lượng của người có thể không bấm.
  useEffect(() => {
    if (mangYeu()) return;
    const t = window.setTimeout(() => setSceneWanted(true), 1200);
    return () => window.clearTimeout(t);
  }, []);

  // Hết chuyến: trả mọi lớp về chỗ cũ trong cùng lượt vẽ với lúc gỡ cuốn sách bay.
  useLayoutEffect(() => {
    if (flight) return;
    playedRef.current.forEach((a) => a.cancel());
    playedRef.current = [];
    if (sceneRef.current) sceneRef.current.style.visibility = '';
  }, [flight]);

  const warmingRef = useRef(false);
  const begin = useCallback((next: Flight) => {
    flightRef.current = next;
    setFlight(next);
  }, []);
  const finish = useCallback((of: Flight) => {
    if (flightRef.current !== of) return;
    flightRef.current = null;
    setFlight(null);
  }, []);

  const puff = useCallback((box: Box, count: number) => {
    snowRef.current?.burst(box.left, box.top, box.width, count);
  }, []);

  const run = useCallback(
    (mode: 'pull' | 'return', cabinet: HTMLElement, slot: Box, held?: Element) => {
      if (!sceneRef.current || !flyRef.current || !liftRef.current || !shadowRef.current) return null;
      const seat = boxOf(flyRef.current);
      const list = playFlight(
        mode,
        {
          cabinet,
          scene: sceneRef.current,
          fly: flyRef.current,
          lift: liftRef.current,
          shadow: shadowRef.current,
          held,
        },
        slot,
        seat,
      );
      const back = mode === 'return';
      const ms = back ? RETURN_MS : PULL_MS;
      snowRef.current?.zoom(slot.left + slot.width / 2, slot.top + slot.height, back ? 1 / SNOW_ZOOM : SNOW_ZOOM, ms);
      playedRef.current = list;
      return { list, ms };
    },
    [],
  );

  // Rút sách: lớp phủ vừa có mặt trong DOM thì chạy ngay, trước lượt vẽ đầu tiên của nó.
  useLayoutEffect(() => {
    if (!flight || flight.mode !== 'pull' || !flight.slot || !cabinetRef.current) return;
    const cover = cabinetRef.current.querySelector(`[data-course="${flight.course.slug}"] [data-bia]`);
    const played = run('pull', cabinetRef.current, flight.slot, cover ?? undefined);
    if (!played) return;
    landedRef.current = whenDone(played.list, played.ms);
    puff({ ...flight.slot, height: 0 }, 30);
    // Đổi trang khi cảnh màn bìa đã phủ kín: React dựng trang mới ở dưới, còn hoạt ảnh vẫn chạy ở luồng ghép hình.
    const go = window.setTimeout(() => navigateRef.current(), COVERED_MS);
    const giveUp = window.setTimeout(() => finish(flight), 6000);
    return () => {
      window.clearTimeout(go);
      window.clearTimeout(giveUp);
    };
  }, [flight, finish, puff, run]);

  // Cất sách: phủ cảnh màn bìa lên trang cũ, rồi mới gọi trang kệ.
  useLayoutEffect(() => {
    if (!flight || flight.mode !== 'return') return;
    sceneRef.current?.animate({ opacity: [0, 1] }, { duration: 130, easing: 'ease-out' });
    const go = window.setTimeout(() => navigateRef.current(), 130);
    const giveUp = window.setTimeout(() => finish(flight), 4000);
    return () => {
      window.clearTimeout(go);
      window.clearTimeout(giveUp);
    };
  }, [flight, finish]);

  // Bấm Quay lại của trình duyệt giữa chuyến bay: trang đã đổi dưới lớp phủ, gỡ lớp phủ ngay.
  useEffect(() => {
    const drop = () => {
      if (flightRef.current) finish(flightRef.current);
    };
    window.addEventListener('popstate', drop);
    return () => window.removeEventListener('popstate', drop);
  }, [finish]);

  const pull = useCallback<Stage['pull']>(
    (course, doneStages, cabinet, navigate) => {
      if (flightRef.current) return true;
      const cover = cabinet.querySelector(`[data-course="${course.slug}"] [data-bia]`);
      if (reducedMotion() || !cover) return false;
      if (warmingRef.current) return true;
      warmingRef.current = true;
      cabinetRef.current = cabinet;
      navigateRef.current = navigate;
      // Thường đã sẵn (kệ gọi warmCover từ trước); mạng chậm thì bay luôn sau 120 ms chứ không để cú bấm bị treo.
      void Promise.race([warmCover(course.slug), new Promise((r) => window.setTimeout(r, 120))]).then(() => {
        warmingRef.current = false;
        if (cover.isConnected) begin({ mode: 'pull', course, doneStages, slot: slotBox(cover) });
      });
      return true;
    },
    [begin],
  );

  const putBack = useCallback<Stage['putBack']>(
    (course, doneStages, navigate) => {
      if (flightRef.current) return true;
      if (reducedMotion()) return false;
      navigateRef.current = navigate;
      begin({ mode: 'return', course, doneStages, slot: null });
      return true;
    },
    [begin],
  );

  const coverReady = useCallback(
    (el: HTMLElement) => {
      const now = flightRef.current;
      if (now?.mode !== 'pull') return;
      void whenPainted(el).then(async () => {
        // Cảnh thật đã ở dưới: bỏ cảnh của lớp phủ để chữ hiện ra trong lúc cuốn sách còn đang đáp xuống.
        if (sceneRef.current) sceneRef.current.style.visibility = 'hidden';
        el.dataset.hien = '';
        await landedRef.current;
        finish(now);
      });
    },
    [finish],
  );

  const shelfReady = useCallback(
    (cabinet: HTMLElement) => {
      const now = flightRef.current;
      if (now?.mode !== 'return' || landingRef.current === now) return;
      landingRef.current = now;
      void whenPainted(cabinet, 500).then(async () => {
        const cover = cabinet.querySelector(`[data-course="${now.course.slug}"] [data-bia]`);
        if (flightRef.current !== now || !cover) return finish(now);
        const slot = slotBox(cover);
        const played = run('return', cabinet, slot);
        if (!played) return finish(now);
        await whenDone(played.list, played.ms);
        finish(now);
        puff({ ...slot, height: 0 }, 12);
      });
    },
    [finish, puff, run],
  );

  // ── tuyết ──
  const falling = snowOn && !reading;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!falling || !canvas) return;
    meltRef.current();
    const snow = startSnow(canvas, snowTired);
    snowRef.current = snow;
    const look = () => {
      const books = [...document.querySelectorAll('[data-sach] [data-bia], [data-sach-mo] [data-bia]')].map((e) =>
        e.getBoundingClientRect(),
      );
      snow.hideBehind(books);
      snow.keepOff(
        [...document.querySelectorAll('[data-yen] > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0),
      );
      if (books.length > 0) snow.settleAt(Math.max(...books.map((b) => b.bottom)) + 24);
    };
    look();
    const timer = window.setInterval(look, 500);
    return () => {
      window.clearInterval(timer);
      snowRef.current = null;
      // Canvas mờ dần bằng CSS trong 0,6 giây rồi máy tuyết mới nghỉ; bật lại sớm hơn thì nghỉ ngay để không có hai máy.
      const t = window.setTimeout(snow.stop, 650);
      meltRef.current = () => {
        window.clearTimeout(t);
        snow.stop();
        meltRef.current = noop;
      };
    };
  }, [falling]);

  const stage = useMemo<Stage>(
    () => ({
      christmas,
      flying: flight && { slug: flight.course.slug, mode: flight.mode },
      pull,
      putBack,
      coverReady,
      shelfReady,
      setReading,
      puff,
    }),
    [christmas, flight, pull, putBack, coverReady, shelfReady, puff],
  );

  return (
    <StageContext.Provider value={stage}>
      <div className={styles.page} data-bay={flight?.mode}>
        {children}
      </div>
      <div className={styles.layer} data-course={flight?.course.slug} data-bay={flight?.mode} style={coverVars} aria-hidden="true">
        <div ref={sceneRef} className={styles.scene}>{(flight || (sceneWanted && !reading)) && <SceneImage name="bia" />}</div>
        {flight && (
          <div ref={flyRef} className={styles.fly} style={{ '--cover': '100%' } as CSSProperties}>
            <span ref={shadowRef} className={styles.shadow}>
              <BookShadow />
            </span>
            <div ref={liftRef} className={styles.part}>
              <BookCoverArt
                slug={flight.course.slug}
                title={flight.course.title}
                lessonCount={flight.course.lessonCount}
                stageCount={flight.course.stageCount}
                doneStages={flight.doneStages}
                sizes={COVER_SIZES}
              />
            </div>
          </div>
        )}
      </div>
      <canvas ref={canvasRef} className={styles.snow} data-roi={falling ? '' : undefined} aria-hidden="true" />
    </StageContext.Provider>
  );
}
