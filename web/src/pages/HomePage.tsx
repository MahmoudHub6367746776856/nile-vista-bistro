import { motion } from 'framer-motion';
import { ArrowUpRight, Star, Wine } from 'lucide-react';
import imgSeaBass from '../assets/images/pan-seared-nile-sea-bass.png';
import { BookingWizard } from '../components/booking/BookingWizard';
import { HeroGallery } from '../components/layout/HeroGallery';

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const CARD_TAP = { opacity: 1, y: 0 };
const CARD_FROM = { opacity: 0, y: 14 };

export function HomePage() {
  return (
    <div>
      <HeroGallery />

      <section id="reservation-bar" className="mx-auto w-full max-w-[1280px] scroll-mt-20 px-4 pb-16 sm:px-6 md:px-10">
        <BookingWizard initialDate={todayIso()} />
      </section>

      <section id="highlights" className="mt-2 w-full scroll-mt-16 bg-canvas py-16">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-10 px-4 sm:px-6 md:px-10">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium uppercase tracking-[0.15em] text-ink-faint">
                Curated Experiences
              </span>
              <h2 className="text-[28px] font-semibold leading-[32px] tracking-[-0.005em] text-ink">
                Architectural Gastronomy
              </h2>
            </div>
            <p className="max-w-md text-sm leading-[18px] tracking-[-0.016em] text-ink-muted">
              Every salon at Nile Vista is calibrated for uncompromised acoustic privacy,
              museum-grade illumination, and uninterrupted river panoramas.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <motion.div
              initial={CARD_FROM}
              whileInView={CARD_TAP}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.5, delay: 0.05 }}
              className="group flex flex-col justify-between overflow-hidden rounded-[28px] bg-surface p-7 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div>
                <div className="mb-6 aspect-[4/3] w-full overflow-hidden rounded-2xl bg-surface-container-low">
                  <img
                    src={imgSeaBass}
                    alt="Pan-seared Nile Sea Bass with marsh samphire"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement;
                      const fallback = 'https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=2069&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D';
                      if (target.src !== fallback) target.src = fallback;
                    }}
                  />
                </div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-xs uppercase tracking-wider text-primary">Outdoor Salon</span>
                  <span className="text-line">·</span>
                  <span className="text-xs text-ink-muted">Open Air</span>
                </div>
                <h3 className="mb-3 text-[24px] font-semibold leading-[28px] text-ink">The Nile Terrace</h3>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Suspended directly above the calm current of Zamalek, offering seasonal tasting
                  menus that pair crisp coastal sea bass with indigenous delta botanicals.
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-control-gray pt-4 text-ink">
                <span className="text-sm font-semibold">From 18:00 Daily</span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-transform group-hover:translate-x-1">
                  Explore Suite <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={CARD_FROM}
              whileInView={CARD_TAP}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.5, delay: 0.12 }}
              className="group flex flex-col justify-between overflow-hidden rounded-[28px] bg-surface p-7 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div>
                <div className="relative mb-6 flex aspect-[4/3] w-full flex-col justify-between overflow-hidden rounded-2xl bg-surface-container-low p-6">
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-ink">
                      Rare Reserve
                    </span>
                    <Wine className="h-5 w-5 text-ink-faint" />
                  </div>
                  <div className="relative z-10 py-4">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[40px] font-semibold leading-[44px] tracking-[-0.01em] text-ink">
                        420+
                      </span>
                      <span className="text-sm text-ink-muted">Vintages</span>
                    </div>
                    <span className="text-xs text-ink-faint">Fayoum Oasis &amp; Mediterranean Basins</span>
                  </div>
                  <div className="relative z-10 flex items-center gap-1">
                    <span className="h-1.5 w-10 rounded-full bg-azure" />
                    <span className="h-1.5 w-6 rounded-full bg-primary-fixed" />
                    <span className="h-1.5 w-14 rounded-full bg-surface-container-highest" />
                  </div>
                  <div className="pointer-events-none absolute -bottom-6 -right-6 h-36 w-36 rounded-full bg-primary-fixed opacity-40 blur-2xl" />
                </div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-xs uppercase tracking-wider text-tertiary">Curated Cellar</span>
                  <span className="text-line">·</span>
                  <span className="text-xs text-ink-muted">Sommelier Guided</span>
                </div>
                <h3 className="mb-3 text-[24px] font-semibold leading-[28px] text-ink">Wine &amp; Pairing Cellar</h3>
                <p className="text-sm leading-relaxed text-ink-muted">
                  An architectural subterranean collection featuring organic viticulture from
                  Egypt&rsquo;s western deserts alongside prestigious European grand crus.
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-control-gray pt-4 text-ink">
                <span className="text-sm font-semibold">Sommelier Curation</span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-transform group-hover:translate-x-1">
                  View Wine List <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={CARD_FROM}
              whileInView={CARD_TAP}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.5, delay: 0.19 }}
              className="group flex flex-col justify-between overflow-hidden rounded-[28px] bg-surface p-7 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div>
                <div className="relative mb-6 flex aspect-[4/3] w-full flex-col justify-between overflow-hidden rounded-2xl bg-surface-container-low p-6">
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-ink">
                      Culinary Atelier
                    </span>
                    <Star className="h-5 w-5 text-ink-faint" />
                  </div>
                  <div className="relative z-10 flex flex-col gap-1">
                    <span className="text-sm font-semibold uppercase tracking-wider text-tertiary-container">
                      Michelin Guide Selection
                    </span>
                    <p className="text-[19px] font-semibold leading-[23px] tracking-[0.012em] text-ink">
                      10-Course Experimental Degustation
                    </p>
                  </div>
                  <div className="relative z-10 flex items-center gap-2">
                    <span className="rounded bg-surface px-2 py-0.5 text-xs text-ink-muted">
                      Only 8 Seats / Night
                    </span>
                  </div>
                  <div className="pointer-events-none absolute -bottom-6 -left-6 h-32 w-32 rounded-full bg-tertiary-fixed opacity-40 blur-2xl" />
                </div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-xs uppercase tracking-wider text-primary">Private Omakase</span>
                  <span className="text-line">·</span>
                  <span className="text-xs text-ink-muted">Chef&rsquo;s Counter</span>
                </div>
                <h3 className="mb-3 text-[24px] font-semibold leading-[28px] text-ink">The Chef&rsquo;s Table</h3>
                <p className="text-sm leading-relaxed text-ink-muted">
                  Unfiltered engagement with Executive Chef Tarek Farouk. A sensory live-fire
                  performance interrogating old Egyptian dynastic recipes through modern technique.
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-control-gray pt-4 text-ink">
                <span className="text-sm font-semibold">Nightly at 20:00</span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-transform group-hover:translate-x-1">
                  Private Inquiry <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  );
}