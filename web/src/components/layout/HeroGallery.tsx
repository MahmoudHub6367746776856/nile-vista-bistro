import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Waves } from 'lucide-react';
import { useCallback, useState } from 'react';
import { cn } from '../lib/cn';
import imgLamb from '../../assets/images/braised-lamb-shank.png';
import imgSeaBass from '../../assets/images/pan-seared-nile-sea-bass.png';

const PLACEHOLDER = 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?q=80&w=1974&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D';

interface GallerySlide {
  key: string;
  image: string;
  caption: string;
  suite: string;
  alt: string;
}

const SLIDES: GallerySlide[] = [
  {
    key: 'lamb-shank',
    image: imgLamb,
    caption: 'Signature Tasting: Braised Lamb Shank with Gold Leaf & Egyptian Saffron Crisp',
    suite: 'Tasting Suite I',
    alt: 'Braised lamb shank with edible gold leaf over saffron rice',
  },
  {
    key: 'sea-bass',
    image: imgSeaBass,
    caption: 'Pan-Seared Nile Sea Bass, Charred Leek & Marsh Samphire',
    suite: 'Tasting Suite II',
    alt: 'Pan-seared sea bass with charred leeks and samphire',
  },
];

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function HeroGallery() {
  const [index, setIndex] = useState(0);

  const next = useCallback(() => setIndex((current) => (current + 1) % SLIDES.length), []);
  const prev = useCallback(() => setIndex((current) => (current - 1 + SLIDES.length) % SLIDES.length), []);

  const slide = SLIDES[index]!;

  return (
    <section className="mx-auto flex w-full max-w-[1280px] flex-col items-center px-4 pb-12 pt-8 text-center sm:px-6 md:px-10">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="mb-4 inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-azure" />
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-ink-faint">
          Nile Vista Bistro · Cairo
        </span>
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-4xl text-[40px] font-semibold leading-[44px] tracking-[-0.012em] text-ink sm:text-[48px] sm:leading-[52px] md:text-[56px] md:leading-[60px] md:tracking-[-0.025em]"
      >
        Fine Dining Redefined on the Nile.
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto mt-4 mb-8 max-w-2xl text-[17px] leading-[25px] tracking-[-0.022em] text-ink-muted"
      >
        An avant-garde exploration of contemporary Egyptian culinary heritage framed against the
        timeless panoramic waters of Zamalek.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="mb-12 flex items-center gap-2.5 sm:gap-3"
      >
        <button
          type="button"
          onClick={() => scrollToId('reservation-bar')}
          className="inline-flex h-9 items-center justify-center rounded-full bg-azure px-5 text-xs font-medium text-white transition-opacity hover:opacity-95"
        >
          Reserve Atelier Seat
        </button>
        <button
          type="button"
          onClick={() => scrollToId('highlights')}
          className="inline-flex h-9 items-center justify-center rounded-full bg-surface px-5 text-xs font-medium text-ink transition-colors hover:bg-surface-container-low"
        >
          Explore Heritage &amp; Accolades
        </button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full overflow-hidden rounded-[28px] bg-surface shadow-soft"
      >
        <div className="relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden bg-surface-container-low md:aspect-[21/9] md:max-h-[580px]">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.img
              key={slide.key}
              src={slide.image}
              alt={slide.alt}
              draggable={false}
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 h-full w-full object-cover object-center"
              onError={(e) => {
                const target = e.currentTarget as HTMLImageElement;
                if (target.src !== PLACEHOLDER) {
                  target.src = PLACEHOLDER;
                }
              }}
            />
          </AnimatePresence>

          <div className="absolute bottom-6 left-6 inline-flex items-center gap-3 rounded-full bg-paper/90 px-4 py-2 backdrop-blur-md md:left-8">
            <span className="h-2 w-2 rounded-full bg-tertiary-container" />
            <span className="text-xs text-ink">{slide.caption}</span>
            <span className="hidden text-xs text-ink-faint sm:inline">· {slide.suite}</span>
          </div>

          <div className="absolute right-6 top-6 hidden items-center gap-2 rounded-full bg-paper/85 px-3 py-1.5 backdrop-blur-md md:flex">
            <Waves className="h-4 w-4 text-ink-faint" />
            <span className="text-xs text-ink-muted">Direct Nile Riverfront View</span>
          </div>
        </div>

        <div className="flex items-center justify-between bg-surface px-6 py-4">
          <div className="flex items-center gap-2" aria-hidden="true">
            {SLIDES.map((item, dotIndex) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setIndex(dotIndex)}
                aria-label={`Show dish ${dotIndex + 1}`}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  dotIndex === index ? 'w-7 bg-ink' : 'w-1.5 bg-line hover:bg-ink-muted',
                )}
              />
            ))}
          </div>
          <div className="flex items-center gap-4 text-ink-muted">
            <span className="text-xs uppercase tracking-wider">
              Curation 0{index + 1} of 0{SLIDES.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous dish"
                onClick={prev}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-container-low text-ink-muted transition-colors hover:text-ink"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next dish"
                onClick={next}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-container-low text-ink-muted transition-colors hover:text-ink"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}