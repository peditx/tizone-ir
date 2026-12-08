import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { VIDEO_PROJECTS } from '../videos';
import './VideoSlider.css';

type Props = {
  onClose: () => void;
  initialIndex?: number;
  playOnOpen?: boolean;
};

export default function VideoSlider({ onClose, initialIndex = 0, playOnOpen = false }: Props) {
  const { t, i18n } = useTranslation();
  const dir = i18n.language === 'fa' ? 'rtl' : 'ltr';
  const [index, setIndex] = useState(initialIndex);
  const [playerOpen, setPlayerOpen] = useState(playOnOpen);
  const [closing, setClosing] = useState(false);
  const lastNavRef = useRef(0);
  const dragStartRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const total = VIDEO_PROJECTS.length;
  const current = VIDEO_PROJECTS[index];

  const requestClose = React.useCallback(() => {
    if (closeTimerRef.current !== null) return;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, 420) as unknown as number;
  }, [onClose]);

  const cardHeight = Math.min(window.innerHeight * 0.64, 520);
  const cardWidth = cardHeight * 9 / 16;
  const gap = Math.min(window.innerWidth * 0.02, 24);

  React.useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const go = React.useCallback(
    (delta: number) => {
      const now = performance.now();
      if (now - lastNavRef.current < 180) return;
      lastNavRef.current = now;
      setIndex((i) => (i + delta + total) % total);
    },
    [total],
  );

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (playerOpen) setPlayerOpen(false);
        else requestClose();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        go(e.key === 'ArrowRight' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const onWheel = (e: React.WheelEvent) => {
    if (playerOpen) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(d) > 4) go(d > 0 ? 1 : -1);
  };

  const sliderClassName = 'ef-slider ' + (closing ? 'closing' : '');

  return (
    <div className={'ef-slider ' + (closing ? 'closing' : '')} role="dialog" aria-modal="true" aria-label={t('gallery.title')} dir={dir}>
      <div className="ef-slider-glow" aria-hidden="true" />
      <header className="ef-slider-head">
        <div className="ef-slider-heading">
          <span className="ef-slider-kicker">Partizone</span>
          <h3>{t('gallery.title')}</h3>
          <p>{t('gallery.subtitle')}</p>
        </div>
        <div className="ef-slider-head-right">
          <span className="ef-slider-more-label">{t('slider.moreLabel')}</span>
          <span className="ef-slider-count">
            {String(index + 1).padStart(2, '0')}
            <span className="ef-slider-count-sep">/</span>
            {String(total).padStart(2, '0')}
          </span>
          <button
            type="button"
            className="ef-slider-close"
            onClick={() => {
              if (closeTimerRef.current !== null) return;
              setClosing(true);
              closeTimerRef.current = window.setTimeout(onClose, 420) as unknown as number;
            }}
            aria-label={t('slider.close')}
          >
            {'\u00D7'}
          </button>
        </div>
      </header>

      <div
        className="ef-slider-stage"
        onWheel={onWheel}
        onPointerDown={(e) => {
          dragStartRef.current = e.clientX;
          isDraggingRef.current = false;
        }}
        onPointerMove={(e) => {
          if (dragStartRef.current !== null && Math.abs(e.clientX - dragStartRef.current) > 10) {
            isDraggingRef.current = true;
          }
        }}
        onPointerUp={(e) => {
          if (dragStartRef.current === null) return;
          const dx = e.clientX - dragStartRef.current;
          dragStartRef.current = null;
          if (!isDraggingRef.current && Math.abs(dx) < 10) return;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          isDraggingRef.current = false;
        }}
        style={{
          '--slider-card-h': `${Math.min(window.innerHeight * 0.64, 520)}px`,
          '--slider-card-w': `${Math.min(window.innerHeight * 0.64, 520) * 9 / 16}px`,
          '--slider-gap': `${Math.min(window.innerWidth * 0.02, 24)}px`,
        } as React.CSSProperties}
      >
        <div className="ef-slider-track" style={{ ['--slider-i' as string]: index }} dir="ltr">
          {VIDEO_PROJECTS.map((video, i) => {
            const offset = Math.min(Math.abs(i - index), 3);
            const active = i === index;
            return (
              <button
                type="button"
                key={video.id}
                className={'ef-slider-card ' + (active ? 'active' : '')}
                style={{ ['--slider-offset' as string]: offset }}
                aria-label={video.title}
                aria-current={active}
                onClick={() => {
                  if (isDraggingRef.current) return;
                  if (active) setPlayerOpen(true);
                  else setIndex(i);
                }}
              >
                <span className="ef-slider-thumb" style={{ backgroundImage: 'url("' + video.thumb + '")' }} />
                <span className="ef-slider-card-veil" />
                <span className="ef-slider-card-meta">
                  <span className="ef-slider-card-num">{String(video.id).padStart(2, '0')}</span>
                  <span className="ef-slider-card-title">{video.title}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <footer className="ef-slider-foot">
        <button type="button" className="ef-slider-arrow" onClick={() => go(-1)} aria-label={t('slider.prev')}>
          {'\u2039'}
        </button>
        <div className="ef-slider-foot-center">
          <span className="ef-slider-now">{current.title}</span>
          <span className="ef-slider-hint">{t('slider.hint')}</span>
        </div>
        <button type="button" className="ef-slider-arrow" onClick={() => go(1)} aria-label={t('slider.next')}>
          {'\u203A'}
        </button>
        <button type="button" className="ef-slider-play" onClick={() => setPlayerOpen(true)}>
          <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true">
            <path d="M7 4L19 12L7 20Z" />
          </svg>
          {t('slider.play')}
        </button>
      </footer>

      {playerOpen && (
        <div className="ef-slider-player" onClick={() => setPlayerOpen(false)}>
          <div className="ef-slider-player-panel" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ef-slider-player-close"
              onClick={() => setPlayerOpen(false)}
              aria-label={t('slider.close')}
            >
              {'\u00D7'}
            </button>
            <video key={current.id} src={current.src} poster={current.thumb} controls autoPlay playsInline />
            <div className="ef-slider-player-foot">
              <button type="button" onClick={() => go(-1)} aria-label={t('slider.prev')}>{'\u2039'}</button>
              <span>{current.title}</span>
              <button type="button" onClick={() => go(1)} aria-label={t('slider.next')}>{'\u203A'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}