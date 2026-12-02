import { useCallback, useId, useRef, useState } from 'react';
import { Button, Icon, Img } from '../../components';
import './HeroCarousel.css';

const SWIPE_MIN = 48; // px of horizontal travel before a touch counts as a swipe

/**
 * Photos (JPEG) fill the frame. Figures and screenshots (PNG, SVG, GIF, WebP) are shown whole on a
 * --fill plate: a Manhattan plot or a graphical abstract loses its meaning when it is cropped.
 */
const isPhoto = (src = '') => /\.jpe?g(\?|#|$)/i.test(src);

/**
 * The home hero: a large image on the left, a navy panel on the right (stacked below 960px),
 * and the original site's teal block set into the panel's bottom-left edge, flush with the image.
 *
 * - No autoplay. Prev/next buttons, ArrowLeft/ArrowRight while focus is inside, swipe on touch.
 * - Images crossfade (--dur-slow, --ease); text fades out quickly and the next one fades in.
 * - Every slide's text sits in the same grid cell, so the panel is always as tall as the
 *   longest slide: nothing jumps and nothing overflows when the slide changes. A shorter slide is
 *   centred between the controls and the counter, so its spare room never pools in one place.
 * - The image box has a fixed aspect ratio and stretches with the panel when the text is taller.
 * - aria-roledescription carousel / slide, a polite live region for the "1 of 4" counter.
 *
 * <HeroCarousel slides={home.slides} label="Highlights" />
 * Each slide: { title, text, link: { label, href } | null, image, imageAlt }.
 */
export function HeroCarousel({ slides = [], label = 'Highlights' }) {
  // `prev` stays visible under the incoming image while it fades in.
  const [{ index, prev }, setState] = useState({ index: 0, prev: null });
  const uid = useId();
  const viewportRef = useRef(null);
  const touch = useRef(null);
  const count = slides.length;

  const go = useCallback(
    (delta) => {
      if (count < 2) return;
      // If focus sits in the slide that is about to hide, keep it inside the carousel.
      const active = document.activeElement;
      const focusWasInSlide = viewportRef.current?.contains(active) && active !== viewportRef.current;
      setState(({ index: i }) => ({ index: (i + delta + count) % count, prev: i }));
      if (focusWasInSlide) viewportRef.current?.focus({ preventScroll: true });
    },
    [count],
  );

  if (!count) return null;

  const onKeyDown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    }
  };

  const onTouchStart = (e) => {
    const t = e.touches[0];
    touch.current = t ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e) => {
    const start = touch.current;
    touch.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  const slidesId = `${uid}-slides`;

  return (
    <section
      className="hero-carousel"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="hero-carousel__media">
        {slides.map((slide, i) => {
          const photo = isPhoto(slide.image);
          return (
            <div
              key={slide.image || i}
              className={`hero-carousel__image${photo ? '' : ' hero-carousel__image--figure'}${
                i === index ? ' is-active' : i === prev ? ' is-prev' : ''
              }`}
              aria-hidden={i === index ? undefined : true}
            >
              <Img
                src={slide.image}
                alt={slide.imageAlt || slide.title}
                ratio="3/2"
                fit={photo ? 'cover' : 'contain'}
                position={photo ? '0% 0%' : undefined}
                rounded={false}
                frame={false}
                blend={!photo}
                eager={i === 0}
                style={{ height: '100%' }}
              />
            </div>
          );
        })}
      </div>

      <div className="hero-carousel__panel">
        {count > 1 ? (
          <div className="hero-carousel__controls">
            <button
              type="button"
              className="hero-carousel__control"
              aria-controls={slidesId}
              aria-label="Previous slide"
              onClick={() => go(-1)}
            >
              <Icon name="chevron-left" size={20} />
            </button>
            <button
              type="button"
              className="hero-carousel__control"
              aria-controls={slidesId}
              aria-label="Next slide"
              onClick={() => go(1)}
            >
              <Icon name="chevron-right" size={20} />
            </button>
          </div>
        ) : null}

        <div className="hero-carousel__slides" id={slidesId} ref={viewportRef} tabIndex={-1}>
          {slides.map((slide, i) => {
            const active = i === index;
            return (
              <div
                key={slide.title || i}
                className={`hero-carousel__slide${active ? ' is-active' : ''}`}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                aria-hidden={active ? undefined : true}
                inert={!active}
              >
                <p className="hero-carousel__title">{slide.title}</p>
                {slide.text ? <p className="hero-carousel__text">{slide.text}</p> : null}
                {slide.link?.href ? (
                  <div className="hero-carousel__cta">
                    <Button to={slide.link.href} arrow>
                      {slide.link.label || slide.link.href}
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {count > 1 ? (
          <p className="hero-carousel__counter num" aria-live="polite" aria-atomic="true">
            <span className="sr-only">Slide </span>
            {index + 1} of {count}
          </p>
        ) : null}

        {/* The teal block marks the current slide: one segment per slide, sliding along the
            panel's bottom edge as the slides change ("1 of 4" sits at the first quarter). */}
        <div className="hero-carousel__progress" aria-hidden="true">
          <div
            className="hero-carousel__accent"
            style={{ '--hero-count': Math.max(count, 1), '--hero-index': index }}
          />
        </div>
      </div>
    </section>
  );
}

export default HeroCarousel;
