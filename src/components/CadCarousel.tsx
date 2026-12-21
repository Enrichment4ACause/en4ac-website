import { useEffect, useRef, useState } from 'react';
import { makersMakingChange } from '../lib/home';

const models = [
  {
    id: 'button',
    name: 'Talking number button',
    description: 'We built this for blind players who have trouble rolling dice. They press the yellow button, or plug in their own switch, and hear the number.',
    alt: 'CAD render of a yellow push button and speaker on a gray case',
    point: [132, 84],
  },
  {
    id: 'easel',
    name: 'Reading easel',
    description: 'We built this for readers who turn pages with one hand. A single bar across the book blocks page turns, so each page gets its own guide to lift and turn.',
    alt: 'An open copy of The Lighthouse on a reading easel with a sliding guide on each page',
    point: [62, 152],
  },
  {
    id: 'beacon',
    name: 'Hoop beacon',
    description: 'We built this for blind basketball players. The rim doesn\'t tell them if a shot went in, so the sensor chimes when the ball hits the net, and a steady chirp helps them aim.',
    alt: 'CAD render of a yellow speaker with two clamps for a basketball backboard',
    point: [155, 219],
  },
] as const;

export default function CadCarousel() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const [frame, setFrame] = useState<'still' | 'animating' | 'held'>('still');
  const [reduced, setReduced] = useState<boolean>();
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const model = models[index];
  const [x, y] = model.point;

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => {
      setReduced(motion.matches);
      if (motion.matches) {
        setPlaying(false);
        setFrame('still');
      }
    };
    syncMotion();
    if (!motion.matches) {
      setPlaying(true);
      setFrame('animating');
    }
    motion.addEventListener('change', syncMotion);
    let onScreen = false;
    const syncVisibility = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      syncVisibility();
    });
    document.addEventListener('visibilitychange', syncVisibility);
    observer.observe(stage.current!);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncVisibility);
      motion.removeEventListener('change', syncMotion);
    };
  }, []);

  // Leave the video mounted at its last frame. The still is for manual selection,
  // reduced motion, or a browser that can't play the clip.
  useEffect(() => {
    if (!playing || !visible) return;
    const clip = video.current;
    if (frame === 'animating' && clip) {
      clip.playbackRate = 0.85;
      clip.play().catch(error => {
        if (error.name !== 'AbortError' && clip === video.current) setFrame('still');
      });
      return () => clip.pause();
    }
    // Allow time to read after assembly, with a longer rest before the loop repeats.
    const next = (index + 1) % models.length;
    const timeout = window.setTimeout(() => {
      setIndex(next);
      setFrame('animating');
    }, next === 0 ? 10_000 : 7_000);
    return () => window.clearTimeout(timeout);
  }, [frame, index, playing, visible]);

  function select(next: number) {
    setPlaying(false);
    setFrame('still');
    setIndex((next + models.length) % models.length);
  }

  return (
    <div className="cad" ref={stage} role="region" aria-roledescription="carousel" aria-label="Student CAD models"
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        select(index + (event.key === 'ArrowLeft' ? -1 : 1));
      }}
      onTouchStart={event => {
        const { clientX, clientY } = event.touches[0];
        touch.current = event.touches.length === 1 ? { x: clientX, y: clientY } : null;
      }}
      onTouchEnd={event => {
        if (!touch.current) return;
        const dx = event.changedTouches[0].clientX - touch.current.x;
        const dy = event.changedTouches[0].clientY - touch.current.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) select(index + (dx < 0 ? 1 : -1));
        touch.current = null;
      }}
    >
      <div className="cad-stage" role="img" aria-label={model.alt}>
        {models.map((item, i) => (
          <div key={item.id} className="cad-model" aria-hidden={index !== i}>
            {index === i && frame !== 'still' ? (
              <video muted playsInline preload="none" ref={video}
                poster={`/images/cad/${item.id}-parts.webp`} src={`/images/cad/${item.id}.mp4`}
                onEnded={() => setFrame('held')} />
            ) : (
              <picture>
                {i === 0 && reduced === undefined && (
                  <source media="(scripting: enabled) and (prefers-reduced-motion: no-preference)"
                    srcSet={`/images/cad/${item.id}-parts.webp`} />
                )}
                <img src={`/images/cad/${item.id}.avif`} alt="" width="400" height="320" />
              </picture>
            )}
          </div>
        ))}
        <svg viewBox="0 0 400 320" aria-hidden="true" className={frame === 'animating' ? 'assembling' : undefined}>
          <path d={`M-80 160 H-36 L${x - 44} ${y} H${x}`} stroke="#50667e" strokeWidth="1.25" fill="none" />
          <circle cx={x} cy={y} r="5" fill="var(--accent)" stroke="white" strokeWidth="2" />
        </svg>
      </div>
      <div className="cad-caption" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
        <h2>{model.name}</h2>
        <img className="cad-partner" src="/images/mmc-gear.svg" alt={`For ${makersMakingChange.name}`}
          title={makersMakingChange.name} width="25" height="25" />
        <p>{model.description}</p>
      </div>
      <div className="cad-controls" hidden={reduced === undefined}>
        {models.map((item, i) => (
          <button key={item.id} aria-pressed={index === i} aria-label={item.name} onClick={() => select(i)}>
            <img src={`/images/cad/${item.id}.avif`} alt="" />
          </button>
        ))}
      </div>
    </div>
  );
}
