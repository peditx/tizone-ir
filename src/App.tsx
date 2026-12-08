import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CameraFrameCache,
  HERO_PLATE_URL,
  MOUNDS_URL,
  S2_PLATE_URL,
  cleanMoundsAndApply,
} from './mediaEngine';
import { VIDEO_PROJECTS } from './videos';
import VideoSlider from './components/VideoSlider';
import ResumePage from './components/ResumePage';

const QOUT = 'cubic-bezier(.25,1,.5,1)';
const COUT = 'cubic-bezier(.33,1,.68,1)';
const CIN = 'cubic-bezier(.32,0,.67,0)';

const WORD_LETTERS = ['P', 'a', 'r', 't', 'i', 'z', 'o', 'n', 'e'] as const;
const LETTER_DELAY_OFFSETS = [0, 80, 170, 130, 210, 280, 240, 320, 390] as const;
const CAPTION_DELAYS = [730, 870, 970, 1000] as const;
const CAPTION_OUT_DELAYS = [0, 20, 40, 60] as const;

// فقط ۳ کارت برای Section 2 (مشابه طراحی اصلی)
const featuredVideo = (file: string) =>
  VIDEO_PROJECTS.find((v) => v.file === file) ?? VIDEO_PROJECTS[0];

const HALL_CARDS = [
  { id: 1, className: 's2-card-1', video: featuredVideo('Dubai.mp4') },
  { id: 2, className: 's2-card-2', video: featuredVideo('Anubis Gold(1).mp4') },
  { id: 3, className: 's2-card-3', video: featuredVideo('شب یلدا.mp4') },
] as const;

function buildS2Keyframes(forward: boolean, stageHeight?: number): Keyframe[] {
  const vh = stageHeight && stageHeight > 0 ? stageHeight : window.innerHeight;
  const keyframes: Keyframe[] = [];
  for (let k = 0; k <= 54; k++) {
    const offset = k / 54;
    const t = offset * 1.8;
    const f =
      k === 54
        ? 0
        : t < 0.47
        ? 1 - 1.506 * t
        : 0.293 * Math.exp(-(t - 0.47) / 0.232);
    const frac = forward ? f : 1 - f;
    keyframes.push({
      offset,
      transform: `translateY(${(frac * vh).toFixed(2)}px)`,
      opacity: 1,
    });
  }
  return keyframes;
}

export default function App() {
  const { t, i18n } = useTranslation();
  const [lang, setLang] = useState(i18n.language);
  const [dir, setDir] = useState(i18n.language === 'fa' ? 'rtl' : 'ltr');

  const stageRef = useRef<HTMLElement | null>(null);
  const plateH1Ref = useRef<HTMLImageElement | null>(null);
  const plateS2Ref = useRef<HTMLImageElement | null>(null);
  const camCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgRef = useRef<HTMLDivElement | null>(null);
  const wordRef = useRef<HTMLDivElement | null>(null);
  const moundLRef = useRef<HTMLImageElement | null>(null);
  const moundRRef = useRef<HTMLImageElement | null>(null);
  const h1TitleSpanRef = useRef<HTMLSpanElement | null>(null);
  const h1BodySpanRef = useRef<HTMLSpanElement | null>(null);
  const videoCardRef = useRef<HTMLButtonElement | null>(null);
  const playIconRef = useRef<SVGSVGElement | null>(null);
  const glyphsRef = useRef<HTMLDivElement | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const navLinkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const letterRefs = useRef<(HTMLElement | null)[]>([]);
  const capMiRefs = useRef<(HTMLDivElement | null)[]>([]);

  const s2TitleRef = useRef<HTMLHeadingElement | null>(null);
  const s2BodyRef = useRef<HTMLParagraphElement | null>(null);
  const s2ArrowRef = useRef<HTMLDivElement | null>(null);
  const s2CardRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  const stateRef = useRef<0 | 1>(0);
  const lockedRef = useRef<boolean>(true);
  const reducedMotionRef = useRef<boolean>(false);
  const animsRef = useRef<Animation[]>([]);
  const timersRef = useRef<number[]>([]);
  const camRafRef = useRef<number | null>(null);
  const cacheRef = useRef<CameraFrameCache | null>(null);
  const goRef = useRef<(target: 0 | 1) => void>(() => {});

  const [filmOpen, setFilmOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sliderStart, setSliderStart] = useState({ index: 0, play: false });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const modalOpenRef = useRef(false);
  modalOpenRef.current = filmOpen || menuOpen || drawerOpen || resumeOpen;

  const openSlider = (index = 0, play = false) => {
    setSliderStart({ index, play });
    setFilmOpen(true);
  };

  // Expose openSlider globally for native event listeners
  useEffect(() => {
    (window as any).__openSlider = openSlider;
    return () => { delete (window as any).__openSlider; };
  }, [openSlider]);

  // Add native click listener to video-card as fallback
  useEffect(() => {
    const btn = videoCardRef.current;
    if (!btn) return;
    const handler = (e: MouseEvent) => {
      if ((window as any).__openSlider) {
        e.preventDefault();
        (window as any).__openSlider();
      }
    };
    btn.addEventListener('click', handler, true); // capture phase
    return () => btn.removeEventListener('click', handler, true);
  }, [openSlider]);

  const changeLanguage = useCallback((lng: 'fa' | 'en') => {
    i18n.changeLanguage(lng);
    setLang(lng);
    setDir(lng === 'fa' ? 'rtl' : 'ltr');
    document.documentElement.dir = lng === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = lng;
  }, [i18n]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    // OperaGX detection for animation fallbacks
    const isOperaGX = navigator.userAgent.includes('OPR/') && navigator.userAgent.includes('GX');
    
    if (isOperaGX) {
      document.documentElement.classList.add('opera-gx');
    }

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onMqChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
      stage.classList.toggle('rm', e.matches);
    };
    mq.addEventListener('change', onMqChange);

    const cache = new CameraFrameCache();
    cacheRef.current = cache;
    let introRafRef: number | null = null;

    const clearPendingTimersAndRaf = () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      if (camRafRef.current !== null) {
        cancelAnimationFrame(camRafRef.current);
        camRafRef.current = null;
      }
      if (introRafRef !== null) {
        cancelAnimationFrame(introRafRef);
        introRafRef = null;
      }
    };

    const scheduleTimer = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timersRef.current.push(id);
      return id;
    };

    const trackAnim = (
      el: Element | null,
      keyframes: Keyframe[] | PropertyIndexedKeyframes,
      options: KeyframeAnimationOptions
    ) => {
      if (!el) return;
      if (getComputedStyle(el).display === 'none') return;
      const anim = el.animate(keyframes, { ...options, fill: 'both' });
      animsRef.current.push(anim);
    };

    const animateFromCurrent = (
      el: Element | null,
      toFrame: Keyframe,
      options: KeyframeAnimationOptions
    ) => {
      if (!el) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none') return;
      const fromFrame: Keyframe = {};
      if ('transform' in toFrame) {
        fromFrame.transform = cs.transform === 'none' ? 'none' : cs.transform;
      }
      if ('opacity' in toFrame) {
        fromFrame.opacity = cs.opacity;
      }
      const anim = el.animate([fromFrame, toFrame], { ...options, fill: 'both' });
      animsRef.current.push(anim);
    };

    const commitAndCancelAll = () => {
      for (const anim of animsRef.current) {
        try {
          anim.commitStyles();
        } catch {
          // Ignore unrendered elements
        }
        try {
          anim.cancel();
        } catch {
          // Ignore
        }
      }
      animsRef.current = [];
    };

    const playHeroEntrance = (baseOffset: number, includeChrome: boolean) => {
      if (includeChrome) {
        trackAnim(
          plateH1Ref.current,
          [{ transform: 'scale(1.3)' }, { transform: 'none' }],
          { duration: 1350, delay: baseOffset + 0, easing: QOUT }
        );
      }

      trackAnim(
        moundRRef.current,
        [{ transform: 'translateX(45%)' }, { transform: 'none' }],
        { duration: 1700, delay: baseOffset + 0, easing: QOUT }
      );

      trackAnim(
        moundLRef.current,
        [{ transform: 'translateX(-45%)' }, { transform: 'none' }],
        { duration: 1700, delay: baseOffset + 40, easing: QOUT }
      );

      if (includeChrome) {
        navLinkRefs.current.forEach((link, idx) => {
          trackAnim(
            link,
            [{ transform: 'translateY(-110%)' }, { transform: 'none' }],
            { duration: 300, delay: baseOffset + 100 + idx * 100, easing: COUT }
          );
        });

        trackAnim(
          menuBtnRef.current,
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 200, delay: baseOffset + 530, easing: 'linear' }
        );
      }

      trackAnim(
        h1TitleSpanRef.current,
        [{ transform: 'translateY(-100%)' }, { transform: 'none' }],
        { duration: 950, delay: baseOffset + 390, easing: COUT }
      );

      trackAnim(
        h1BodySpanRef.current,
        [{ transform: 'translateY(100%)' }, { transform: 'none' }],
        { duration: 900, delay: baseOffset + 450, easing: COUT }
      );

      trackAnim(
        videoCardRef.current,
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 260, delay: baseOffset + 570, easing: 'linear' }
      );

      if (includeChrome) {
        trackAnim(
          glyphsRef.current,
          [
            { opacity: 0, transform: 'translateX(10px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 400, delay: baseOffset + 600, easing: COUT }
        );
      }

      letterRefs.current.forEach((letter, idx) => {
        trackAnim(
          letter,
          [
            { opacity: 0, transform: 'translateY(.06em)' },
            { opacity: 1, transform: 'none' },
          ],
          {
            duration: 450,
            delay: baseOffset + 630 + LETTER_DELAY_OFFSETS[idx],
            easing: COUT,
          }
        );
      });

      trackAnim(
        playIconRef.current,
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 230, delay: baseOffset + 970, easing: 'linear' }
      );

      capMiRefs.current.forEach((row, idx) => {
        trackAnim(
          row,
          [{ transform: 'translateY(100%)' }, { transform: 'none' }],
          { duration: 220, delay: baseOffset + CAPTION_DELAYS[idx], easing: COUT }
        );
      });
    };

    const runCamera = (forward: boolean, delay: number, duration: number) => {
      const plateS1 = plateH1Ref.current;
      const plateS2 = plateS2Ref.current;
      const camCanvas = camCanvasRef.current;

      // Camera runs in every browser, including OperaGX; only reduced motion or
      // a missing canvas falls back to the plate cross-fade.
      if (reducedMotionRef.current || !camCanvas) {
        if (plateS1 && plateS2) {
          // No camera frames available (e.g. OperaGX GX Control): dolly the plates
          // while cross-fading so the move still reads as camera movement, not a fade.
          trackAnim(
            plateS1,
            [
              { opacity: forward ? 1 : 0, transform: forward ? 'scale(1)' : 'scale(1.09) translateY(2%)' },
              { opacity: forward ? 0 : 1, transform: forward ? 'scale(1.09) translateY(-2%)' : 'scale(1)' },
            ],
            { duration, delay, easing: COUT }
          );
          trackAnim(
            plateS2,
            [
              { opacity: forward ? 0 : 1, transform: forward ? 'scale(1.09) translateY(2%)' : 'scale(1)' },
              { opacity: forward ? 1 : 0, transform: forward ? 'scale(1)' : 'scale(1.09) translateY(-2%)' },
            ],
            { duration, delay, easing: COUT }
          );
        }
        return;
      }

      scheduleTimer(() => {
        const ctx = camCanvas.getContext('2d');
        if (!ctx || (!cache.ready && !cache.hasLiveVideo)) {
          if (plateS2) {
            trackAnim(
              plateS2,
              [
                { opacity: forward ? 0 : 1, transform: forward ? 'scale(1.09) translateY(2%)' : 'scale(1)' },
                { opacity: forward ? 1 : 0, transform: forward ? 'scale(1)' : 'scale(1.09) translateY(2%)' },
              ],
              { duration, delay: 0, easing: COUT }
            );
          }
          return;
        }

        const useLiveVideo = !cache.ready;
        if (useLiveVideo) {
          cache.startLivePlayback(forward, duration);
        }

        const drawProgress = (p: number, dir: 1 | -1) => {
          if (cache.ready) {
            cache.drawAtProgress(ctx, p, dir);
          } else {
            cache.drawLiveVideoAtProgress(ctx, p);
          }
        };

        stage.classList.add('cam-on');
        if (!forward && plateS2) {
          plateS2.style.opacity = '0';
        }
        const dir: 1 | -1 = forward ? 1 : -1;
        drawProgress(forward ? 0 : 1, dir);

        const startTime = performance.now();
        const tick = (now: number) => {
          const x = Math.max(0, Math.min(1, (now - startTime) / duration));
          const eased = 1 - Math.pow(1 - x, 3);
          const p = forward ? eased : 1 - eased;
          drawProgress(p, dir);

          if (x < 1) {
            camRafRef.current = requestAnimationFrame(tick);
          } else {
            camRafRef.current = null;
            if (useLiveVideo) {
              cache.stopLivePlayback();
            }
            if (plateS2) {
              plateS2.style.opacity = forward ? '1' : '0';
            }
            if (!forward) {
              stage.classList.remove('cam-on');
            }
          }
        };
        camRafRef.current = requestAnimationFrame(tick);
      }, delay);
    };

    const go = (target: 0 | 1) => {
      if (lockedRef.current || stateRef.current === target) return;

      if (reducedMotionRef.current) {
        commitAndCancelAll();
        clearPendingTimersAndRaf();
        stage.classList.remove('cam-on');
        if (plateS2Ref.current) {
          plateS2Ref.current.style.opacity = '';
          plateS2Ref.current.style.transform = '';
        }
        if (plateH1Ref.current) plateH1Ref.current.style.transform = '';
        stateRef.current = target;
        stage.classList.toggle('is-s2', target === 1);
        return;
      }

      lockedRef.current = true;
      clearPendingTimersAndRaf();
      commitAndCancelAll();

      const stageH = stage.clientHeight || window.innerHeight;

      if (target === 1) {
        stateRef.current = 1;

        animateFromCurrent(
          h1TitleSpanRef.current,
          { transform: 'translateY(-100%)' },
          { duration: 280, delay: 0, easing: CIN }
        );

        animateFromCurrent(
          h1BodySpanRef.current,
          { transform: 'translateY(100%)' },
          { duration: 250, delay: 50, easing: CIN }
        );

        capMiRefs.current.forEach((row, idx) => {
          animateFromCurrent(
            row,
            { transform: 'translateY(100%)' },
            { duration: 260, delay: CAPTION_OUT_DELAYS[idx], easing: CIN }
          );
        });

        animateFromCurrent(
          videoCardRef.current,
          { opacity: 0 },
          { duration: 130, delay: 350, easing: 'linear' }
        );

        const fgRect = fgRef.current?.getBoundingClientRect();
        const wordRect = wordRef.current?.getBoundingClientRect();
        const dropD =
          fgRect && wordRect ? Math.ceil(fgRect.bottom - wordRect.top + 8) : 400;

        letterRefs.current.forEach((letter, idx) => {
          animateFromCurrent(
            letter,
            { transform: `translateY(${dropD}px)` },
            { duration: 450, delay: idx * 65, easing: CIN }
          );
        });

        animateFromCurrent(
          moundLRef.current,
          { transform: 'translateX(-51%)' },
          { duration: 560, delay: 20, easing: CIN }
        );

        animateFromCurrent(
          moundRRef.current,
          { transform: 'translateX(51%)' },
          { duration: 450, delay: 150, easing: CIN }
        );

        const s2InFrames = buildS2Keyframes(true, stageH);
        const s2Items: { el: Element | null; lag: number }[] = [
          { el: s2TitleRef.current, lag: 0 },
          { el: s2BodyRef.current, lag: 100 },
          { el: s2ArrowRef.current, lag: 100 },
          { el: s2CardRefs.current[0], lag: 0 },
          { el: s2CardRefs.current[1], lag: 150 },
          { el: s2CardRefs.current[2], lag: 300 },
        ];
        for (const item of s2Items) {
          trackAnim(item.el, s2InFrames, {
            duration: 1800,
            delay: 180 + item.lag,
            easing: 'linear',
          });
        }

        runCamera(true, 550, 1700);

        scheduleTimer(() => {
          stage.classList.add('is-s2');
          lockedRef.current = false;
        }, 600);
      } else {
        stateRef.current = 0;
        stage.classList.remove('is-s2');

        const s2OutFrames = buildS2Keyframes(false, stageH);
        const s2OutItems: { el: Element | null; lag: number }[] = [
          { el: s2TitleRef.current, lag: 100 },
          { el: s2BodyRef.current, lag: 0 },
          { el: s2ArrowRef.current, lag: 0 },
          { el: s2CardRefs.current[0], lag: 300 },
          { el: s2CardRefs.current[1], lag: 150 },
          { el: s2CardRefs.current[2], lag: 0 },
        ];
        for (const item of s2OutItems) {
          trackAnim(item.el, s2OutFrames, {
            duration: 1800,
            delay: item.lag,
            easing: 'linear',
          });
        }

        runCamera(false, 200, 1700);

        playHeroEntrance(800, false);

        scheduleTimer(() => {
          stage.classList.remove('cam-on');
          if (plateS2Ref.current) {
            plateS2Ref.current.style.opacity = '';
            plateS2Ref.current.style.transform = '';
          }
          if (plateH1Ref.current) plateH1Ref.current.style.transform = '';
          lockedRef.current = false;
        }, 2300);
      }
    };

    goRef.current = go;

    // Mobile: let the intro finish before the heavy frame decode starts.
    const lightDevice = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;
    const cacheTimer = window.setTimeout(() => {
      cache.load();
    }, lightDevice ? 4000 : 1200);

    let introStarted = false;
    let blobUrlToRevoke: string | null = null;

    const triggerIntro = () => {
      if (introStarted) return;
      introStarted = true;

      if (reducedMotionRef.current) {
        stage.classList.add('rm');
        stage.classList.remove('pre');
        lockedRef.current = false;
        return;
      }

      const runIntro = () => {
        if (introRafRef !== null) {
          cancelAnimationFrame(introRafRef);
          introRafRef = null;
        }
        if (!stage.classList.contains('pre')) return;
        stage.classList.remove('pre');
        playHeroEntrance(0, true);
        scheduleTimer(() => {
          lockedRef.current = false;
        }, 1450);
      };

      introRafRef = requestAnimationFrame(() => {
        introRafRef = requestAnimationFrame(runIntro);
      });

      scheduleTimer(() => {
        if (stage.classList.contains('pre')) runIntro();
      }, 500);
    };

    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    const heroPlateReady = plateH1Ref.current
      ? plateH1Ref.current.decode().catch(() => undefined)
      : Promise.resolve();
    // The per-pixel green pass blocks the intro on phones; keep the original
    // plate there instead — the camera work is decorative, not content.
    const moundsReady = lightDevice
      ? Promise.resolve()
      : cleanMoundsAndApply(moundLRef.current, moundRRef.current).then((url) => {
          blobUrlToRevoke = url;
        });

    const failsafeTimer = window.setTimeout(triggerIntro, 2500);
    Promise.all([fontsReady, heroPlateReady, moundsReady]).then(() => {
      window.clearTimeout(failsafeTimer);
      triggerIntro();
    });

    let touchStartY = 0;
    let touchHandled = false;

    const onWheel = (e: WheelEvent) => {
      // While an overlay (menu / gallery / hall / drawer) is open the wheel must
      // scroll that overlay natively — swallowing it here froze every panel.
      if (modalOpenRef.current) return;
      e.preventDefault();
      cache.unlockOnGesture();
      if (lockedRef.current) return;
      if (Math.abs(e.deltaY) <= 4) return;
      if (e.deltaY > 4 && stateRef.current === 0) go(1);
      else if (e.deltaY < -4 && stateRef.current === 1) go(0);
    };

    const onTouchStart = (e: TouchEvent) => {
      cache.unlockOnGesture();
      if (e.touches.length > 0) {
        touchStartY = e.touches[0].clientY;
        touchHandled = false;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!modalOpenRef.current) {
        e.preventDefault();
      }
      if (touchHandled || lockedRef.current || modalOpenRef.current || e.touches.length === 0) {
        return;
      }
      const dy = touchStartY - e.touches[0].clientY;
      if (dy > 30 && stateRef.current === 0) {
        touchHandled = true;
        go(1);
      } else if (dy < -30 && stateRef.current === 1) {
        touchHandled = true;
        go(0);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (touchHandled || lockedRef.current || modalOpenRef.current || e.changedTouches.length === 0) {
        return;
      }
      const dy = touchStartY - e.changedTouches[0].clientY;
      if (dy > 30 && stateRef.current === 0) go(1);
      else if (dy < -30 && stateRef.current === 1) go(0);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      cache.unlockOnGesture();
      if (e.key === 'Escape' && modalOpenRef.current) {
        setFilmOpen(false);
        setMenuOpen(false);
        setDrawerOpen(false);
        setResumeOpen(false);
        return;
      }
      if (lockedRef.current || modalOpenRef.current) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('button, a, input, textarea, select')
      ) {
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        if (stateRef.current === 0) {
          e.preventDefault();
          go(1);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        if (stateRef.current === 1) {
          e.preventDefault();
          go(0);
        }
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      mq.removeEventListener('change', onMqChange);
      window.clearTimeout(cacheTimer);
      window.clearTimeout(failsafeTimer);
      clearPendingTimersAndRaf();
      commitAndCancelAll();
      cache.dispose();
      if (blobUrlToRevoke) URL.revokeObjectURL(blobUrlToRevoke);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleNavClick = (itemKey: string, e: React.MouseEvent) => {
    if (itemKey === 'intro' || itemKey === 'projects') {
      e.preventDefault();
      goRef.current(itemKey === 'intro' ? 0 : 1);
    } else if (itemKey === 'resume') {
      e.preventDefault();
      setResumeOpen(true);
    }
  };

  const navItems = [
    { key: 'intro', label: t('nav.intro'), href: '#intro', external: false },
    { key: 'projects', label: t('nav.projects'), href: '#projects', external: false },
    { key: 'resume', label: t('nav.resume'), href: '/resume.pdf', external: false },
    { key: 'telegram', label: t('nav.telegram'), href: 'https://t.me/partizone', external: true },
    { key: 'instagram', label: t('nav.instagram'), href: 'https://instagram.com/thepartizone', external: true },
  ];

  const captions = t('hero.captions', { returnObjects: true }) as Array<{ num: string; line1: string; line2: string }>;

  const hallCards = HALL_CARDS.map((card) => ({
    ...card,
    title: t(`section2.cards.${card.id - 1}.title`),
    description: t(`section2.cards.${card.id - 1}.description`),
    label: t(`section2.cards.${card.id - 1}.label`),
  }));

  return (
    <>
      <main ref={stageRef} className="stage pre" dir={dir} lang={lang}>
        {/* 1. Hero plate */}
        <img
          ref={plateH1Ref}
          className="plate plate-h1"
          src={HERO_PLATE_URL}
          alt={t('hero.videoCard.ariaLabel')}
          fetchPriority="high"
          decoding="async"
        />

        {/* 2. Section 2 plate */}
        <img
          ref={plateS2Ref}
          className="plate plate-s2"
          src={S2_PLATE_URL}
          alt={t('hero.plateAriaLabel')}
          decoding="async"
        />

        {/* 3. Camera canvas */}
        <canvas ref={camCanvasRef} className="cam" width={1280} height={720} />

        {/* 4. Shade */}
        <div className="shade" />

        {/* 5. Foreground box */}
        <div ref={fgRef} className="fg">
          <div ref={wordRef} className="word" aria-hidden="true">
            <span>
              {WORD_LETTERS.map((ch, idx) => (
                <i
                  key={idx}
                  ref={(el) => {
                    letterRefs.current[idx] = el;
                  }}
                >
                  {ch}
                </i>
              ))}
            </span>
          </div>
          <img
            ref={moundLRef}
            className="mounds mound-l"
            src={MOUNDS_URL}
            crossOrigin="anonymous"
            alt=""
          />
          <img
            ref={moundRRef}
            className="mounds mound-r"
            src={MOUNDS_URL}
            crossOrigin="anonymous"
            alt=""
          />
        </div>

        {/* 6. Nav */}
        <header className="nav">
          <a
            className="logo"
            href="#top"
            aria-label={t('logo.ariaLabel')}
            onClick={(e) => {
              e.preventDefault();
              goRef.current(0);
            }}
          >
            <svg viewBox="0 0 56 56" fill="none" aria-hidden="true">
              <circle cx="28" cy="28" r="26" stroke="var(--light)" strokeWidth="1.6" />
              <circle
                cx="28"
                cy="28"
                r="21"
                stroke="var(--light)"
                strokeWidth="0.8"
                strokeDasharray="1.5 3"
              />
              <path
                d="M28 13C30.4 17.8 34.5 21.1 34.5 26.6C34.5 31.1 31.6 34.8 28 36.2C24.4 34.8 21.5 31.1 21.5 26.6C21.5 23.6 23.1 21 24.8 18.8C25.1 21.1 26.4 22.3 27.2 22.7C26.5 19.6 26.9 16.2 28 13Z"
                fill="var(--light)"
              />
              <line
                x1="17"
                y1="41"
                x2="39"
                y2="41"
                stroke="var(--light)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <line
                x1="20"
                y1="45"
                x2="36"
                y2="45"
                stroke="var(--light)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </a>

          <ul className="nav-links">
            {navItems.map((item, idx) => (
              <li key={item.key}>
                <a
                  ref={(el) => {
                    navLinkRefs.current[idx] = el;
                  }}
                  href={item.href}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noreferrer' : undefined}
                  onClick={(e) => handleNavClick(item.key, e)}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button
              type="button"
              className="lang-switcher"
              aria-label={lang === 'fa' ? t('language.switchToEn') : t('language.switchToFa')}
              onClick={() => changeLanguage(lang === 'fa' ? 'en' : 'fa')}
            >
              {lang === 'fa' ? 'EN' : 'FA'}
            </button>

            <button
              ref={menuBtnRef}
              type="button"
              className="menu-btn"
              aria-label={t('menu.ariaLabel')}
              onClick={() => setMenuOpen(true)}
            >
              <span />
              <span />
            </button>
          </div>
        </header>

        {/* 7. Glyph column */}
        <div ref={glyphsRef} className="glyphs" aria-hidden="true">
          {/* 1. Dagger cross */}
          <svg viewBox="0 0 16 16" fill="none">
            <line x1="8" y1="1.5" x2="8" y2="14.5" stroke="currentColor" strokeWidth="1.3" />
            <line x1="4.5" y1="5" x2="11.5" y2="5" stroke="currentColor" strokeWidth="1.3" />
          </svg>
          {/* 2. Diamond outline */}
          <svg viewBox="0 0 16 16" fill="none">
            <polygon points="8,2 14,8 8,14 2,8" stroke="currentColor" strokeWidth="1.3" />
          </svg>
          {/* 3. Plus */}
          <svg viewBox="0 0 16 16" fill="none">
            <line x1="8" y1="2.5" x2="8" y2="13.5" stroke="currentColor" strokeWidth="1.3" />
            <line x1="2.5" y1="8" x2="13.5" y2="8" stroke="currentColor" strokeWidth="1.3" />
          </svg>
          {/* 4. Four dots around a centre dot */}
          <svg viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="1.2" fill="currentColor" />
            <circle cx="8" cy="3.5" r="1.2" fill="currentColor" />
            <circle cx="8" cy="12.5" r="1.2" fill="currentColor" />
            <circle cx="3.5" cy="8" r="1.2" fill="currentColor" />
            <circle cx="12.5" cy="8" r="1.2" fill="currentColor" />
          </svg>
          {/* 5. Eight-spoke asterisk */}
          <svg viewBox="0 0 16 16" fill="none">
            <line x1="8" y1="2" x2="8" y2="14" stroke="currentColor" strokeWidth="1.2" />
            <line x1="2" y1="8" x2="14" y2="8" stroke="currentColor" strokeWidth="1.2" />
            <line x1="3.75" y1="3.75" x2="12.25" y2="12.25" stroke="currentColor" strokeWidth="1.2" />
            <line x1="12.25" y1="3.75" x2="3.75" y2="12.25" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          {/* 6. Filled four-point star */}
          <svg viewBox="0 0 16 16" fill="none">
            <path
              d="M8 1.5L9.7 6.3L14.5 8L9.7 9.7L8 14.5L6.3 9.7L1.5 8L6.3 6.3Z"
              fill="currentColor"
            />
          </svg>
          {/* 7. Triangle with a bar inside */}
          <svg viewBox="0 0 16 16" fill="none">
            <polygon
              points="8,2.5 14,13.5 2,13.5"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <line x1="5.2" y1="10" x2="10.8" y2="10" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </div>

        {/* 8. Hero section */}
        <section className="h1" aria-label={t('hero.videoCard.ariaLabel')}>
          <h1 className="h1-title">
            <span ref={h1TitleSpanRef}>{t('hero.title')}</span>
          </h1>

          <p className="h1-body">
            <span ref={h1BodySpanRef}>{t('hero.body')}</span>
          </p>

          <button
            ref={videoCardRef}
            className="video-card"
            aria-label={t('hero.videoCard.ariaLabel')}
            onClick={() => {
              openSlider();
            }}
            // Native event listener as fallback
            onMouseDown={(e) => {
              if ((window as any).__openSlider) {
                e.preventDefault();
                (window as any).__openSlider();
              }
            }}
          >
            <svg ref={playIconRef} id="play" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M7 4L19 12L7 20Z"
                stroke="#EDE3DA"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <div className="captions">
            {captions.map((cap, idx) => (
              <div key={cap.num} className={`cap cap-${idx + 1}`}>
                <div
                  ref={(el) => {
                    capMiRefs.current[idx] = el;
                  }}
                  className="mi"
                >
                  <span className="cap-num">{cap.num}</span>
                  <span className="cap-txt">
                    {cap.line1}
                    <br />
                    {cap.line2}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 9. Section 2 */}
        <section className="s2" aria-label={t('section2.arrow.ariaLabel')}>
          <h2 ref={s2TitleRef} className="s2-title s2-el">
            {t('section2.title').split('\n').map((line, i) => (
              <span key={i} style={{ display: 'block' }}>
                {line}
              </span>
            ))}
          </h2>

          <p ref={s2BodyRef} className="s2-body s2-el">
            {t('section2.body')}
          </p>

          <div ref={s2ArrowRef} className="s2-more s2-el">
            <button
              type="button"
              className="s2-arrow"
              aria-label={t('section2.expandAria')}
              onClick={() => openSlider()}
            >
              <svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
                <line x1="3" y1="23" x2="23" y2="3" stroke="var(--light)" strokeWidth="1.5" />
                <polyline points="8,3 23,3 23,18" stroke="var(--light)" strokeWidth="1.5" />
              </svg>
            </button>
            <a
              className="s2-more-text"
              href="#film"
              onClick={(e) => {
                e.preventDefault();
                openSlider();
              }}
            >
              {t('section2.moreLabel')}
            </a>
          </div>

          <div className="s2-cards">
            {hallCards.map((card, idx) => (
              <a
                key={card.id}
                ref={(el) => {
                  s2CardRefs.current[idx] = el;
                }}
                className={`s2-card ${card.className} s2-el`}
                href={`#film-${card.video.id}`}
                aria-label={`${card.label} ${card.title}`}
                onClick={(e) => {
                  e.preventDefault();
                  openSlider(
                    Math.max(0, VIDEO_PROJECTS.findIndex((v) => v.id === card.video.id)),
                    true,
                  );
                }}
              >
                <div
                  className="s2-card-img"
                  style={{ backgroundImage: `url("${card.video.thumb}")` }}
                />
                <div className="s2-card-grad" />
                <span className="s2-card-label">{card.label}</span>
              </a>
            ))}
          </div>
        </section>

        {/* Expandable drawer for all videos */}
        <div
          className={`ef-drawer ${drawerOpen ? 'open' : ''}`}
          role="region"
          aria-label={t('drawer.title')}
        >
          <div className="ef-drawer-backdrop" onClick={() => setDrawerOpen(false)} />
          <div className="ef-drawer-panel">
            <div className="ef-drawer-header">
              <h3>{t('drawer.title')}</h3>
              <button
                className="ef-drawer-close"
                aria-label={t('drawer.close')}
                onClick={() => setDrawerOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="ef-drawer-grid">
              {VIDEO_PROJECTS.map((video) => (
                <a
                  key={video.id}
                  className="ef-drawer-item"
                  href={video.src}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div
                    className="ef-drawer-item-thumb"
                    style={{ backgroundImage: `url("${video.thumb}")` }}
                  />
                  <div className="ef-drawer-item-info">
                    <span className="ef-drawer-item-num">{String(video.id).padStart(2, '0')}</span>
                    <span className="ef-drawer-item-title">{video.title}</span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Film lightbox — design-matched video slider */}
      {filmOpen && (
        <VideoSlider
          onClose={() => setFilmOpen(false)}
          initialIndex={sliderStart.index}
          playOnOpen={sliderStart.play}
        />
      )}
      {resumeOpen && <ResumePage onClose={() => setResumeOpen(false)} />}

      {/* Navigation menu drawer */}
      {menuOpen && (
        <div
          className="ef-menu-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={t('menu.ariaLabel')}
          dir={dir}
        >
          <div className="menu-drawer-header">
            <span className="menu-drawer-title">{t('menu.title')}</span>
            <button
              type="button"
              className="ef-close-btn"
              aria-label={t('menu.close')}
              onClick={() => setMenuOpen(false)}
            >
              ×
            </button>
          </div>

          <nav aria-label={t('menu.sections')}>
            <ul className="menu-drawer-nav">
              {navItems.map((item, idx) => (
                <li key={item.key}>
                  <a
                    href={item.href}
                    className="menu-drawer-link"
                    target={item.external ? '_blank' : undefined}
                    rel={item.external ? 'noreferrer' : undefined}
                    onClick={(e) => {
                      handleNavClick(item.key, e);
                      setMenuOpen(false);
                    }}
                  >
                    <span className="menu-drawer-num">0{idx + 1}</span>
                    <span>{item.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="menu-contact">
            <a href="mailto:parsa.alem@gmail.com">{t('menu.email')}</a>
            <a href="tel:+989120191474">
              <bdi dir="ltr">{t('menu.phone')}</bdi>
            </a>
            <a href="https://instagram.com/thepartizone" target="_blank" rel="noreferrer">
              {t('menu.instagram')}
            </a>
            <a href="https://t.me/partizone" target="_blank" rel="noreferrer">
              {t('menu.telegram')}
            </a>
            <a
              href="/resume.pdf"
              onClick={(e) => {
                e.preventDefault();
                setMenuOpen(false);
                setResumeOpen(true);
              }}
            >
              {t('menu.resume')}
            </a>
          </div>

          <div className="menu-skills">{t('menu.skills')}</div>

          <div className="menu-drawer-footer">
            <span className="menu-drawer-credit">
              <span>{t('menu.footer')}</span>
              <a
                className="menu-design-credit"
                href="https://peditx.ir"
                target="_blank"
                rel="noreferrer"
              >
                Design by PeDitX
              </a>
            </span>
            <button
              type="button"
              className="menu-drawer-film-btn"
              onClick={() => {
                setMenuOpen(false);
                openSlider();
              }}
            >
              {t('menu.playFilm')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}