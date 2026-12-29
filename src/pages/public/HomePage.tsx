import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  FlaskConical,
  MessageCircle,
  Minus,
  Plane,
  Plus,
  QrCode,
  ShieldCheck,
  Sprout,
  Tractor,
  Truck,
} from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { fetchHomeSlides, fetchNotices, fetchServices, getInstantHomeSlides } from '../../lib/dataApi';
import { PLACEHOLDER_NOTICES, PLACEHOLDER_SERVICES } from '../../data/placeholders';
import { useDeviceCapability } from '../../hooks/useDeviceCapability';
import { HeroFallback } from '../../components/home/HeroFallback';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import type { HomeSlide, Notice, Service } from '../../types/database';

export function HomePage() {
  const { lang, t, bi } = useLanguage();
  const { prefersReducedMotion } = useDeviceCapability();
  const [services, setServices] = useState<Service[]>(() => PLACEHOLDER_SERVICES.slice(0, 6));
  const [slides, setSlides] = useState<HomeSlide[]>(() => getInstantHomeSlides());
  const [notices, setNotices] = useState<Notice[]>(() => PLACEHOLDER_NOTICES.slice(0, 2));
  const [estServiceId, setEstServiceId] = useState(() => PLACEHOLDER_SERVICES[0]?.id || '');
  const [estQty, setEstQty] = useState(2);
  const [seasonTab, setSeasonTab] = useState<'kharif' | 'rabi'>('kharif');
  const [galleryIdx, setGalleryIdx] = useState(0);
  const marqueeScrollRef = useRef<HTMLDivElement>(null);
  const isInteractingRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);
  const virtualScrollRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const pauseMarquee = () => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    isInteractingRef.current = true;
  };

  const resumeMarquee = (delayMs = 250) => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      if (marqueeScrollRef.current) {
        virtualScrollRef.current = marqueeScrollRef.current.scrollLeft;
      }
      isInteractingRef.current = false;
      resumeTimerRef.current = null;
    }, delayMs);
  };

  useEffect(() => {
    if (slides.length < 2) return;
    const container = marqueeScrollRef.current;
    if (!container) return;

    virtualScrollRef.current = container.scrollLeft;
    let rafId = 0;
    let lastTime = performance.now();
    const speedPxPerSec = 34;

    const tick = (now: number) => {
      const dt = Math.min(64, now - lastTime);
      lastTime = now;

      const el = marqueeScrollRef.current;
      if (el && !isInteractingRef.current) {
        const halfWidth = el.scrollWidth / 2;
        if (halfWidth > 0) {
          virtualScrollRef.current += (speedPxPerSec * dt) / 1000;
          if (virtualScrollRef.current >= halfWidth) {
            virtualScrollRef.current -= halfWidth;
          }
          el.scrollLeft = virtualScrollRef.current;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, [slides.length]);

  useEffect(() => {
    Promise.all([fetchServices(), fetchNotices(), fetchHomeSlides()]).then(
      ([svcList, noticeList, slideList]) => {
        setServices(svcList.slice(0, 6));
        if (svcList[0]) setEstServiceId(svcList[0].id);
        setNotices(noticeList.slice(0, 2));
        setSlides(slideList);
      }
    );

    if (!isSupabaseConfigured) return;
    const channel = supabase
      .channel('home-live-slides')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'home_slides' }, () => {
        void fetchHomeSlides().then((fresh) => setSlides(fresh));
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (prefersReducedMotion || !rootRef.current) return;

    let cancelled = false;
    let gsapCtx: { revert: () => void } | null = null;

    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([gsapMod, stMod]) => {
      if (cancelled || !rootRef.current) return;
      const gsap = gsapMod.default;
      const { ScrollTrigger } = stMod;
      gsap.registerPlugin(ScrollTrigger);

      gsapCtx = gsap.context(() => {
        gsap.from('.home-reveal', {
          y: 10,
          duration: 0.25,
          stagger: 0.03,
          ease: 'power2.out',
          clearProps: 'transform',
        });
      }, rootRef);
    });

    return () => {
      cancelled = true;
      gsapCtx?.revert();
    };
  }, [prefersReducedMotion]);

  const estService = useMemo(
    () => services.find((s) => s.id === estServiceId) || services[0],
    [services, estServiceId]
  );

  const fieldGallery = [
    {
      img: '/images/farmers-gathering.jpg',
      titleEn: 'FPO Farmers Gathering & Procurement',
      titleTe: 'రైతుల సహకార సమావేశం & పంట సేకరణ',
      descEn: 'Member farmers collaborating at the Shaligouraram FPO center for transparent procurement and shared machinery access.',
      descTe: 'శాలిగౌరారం FPO కేంద్రంలో పారదర్శక పంట అమ్మకం మరియు యంత్ర సేవల కోసం రైతుల సమిష్టి సమావేశం.',
      to: '/about',
    },
    {
      img: '/images/agri-drone.jpg',
      titleEn: 'Agri-Drone Precision Spraying',
      titleTe: 'అగ్రి-డ్రోన్ పిచికారీ సేవ',
      descEn: 'Fast, uniform spraying across paddy and cotton fields with minimal water usage and WhatsApp pilot dispatch.',
      descTe: 'తక్కువ నీటితో వరి మరియు పత్తి పొలాల్లో వేగవంతమైన డ్రోన్ పిచికారీ మరియు WhatsApp డ్రైవర్ అలర్ట్.',
      to: '/services?category=drone',
    },
    {
      img: '/images/tractor-field.jpg',
      titleEn: 'Tractor & Rotavator Field Prep',
      titleTe: 'ట్రాక్టర్ మరియు రొటావేటర్ సాగు',
      descEn: 'Timely land preparation by verified local tractor dealers with zero double-booking.',
      descTe: 'డబుల్ బుకింగ్ లేకుండా ధృవీకరించిన ట్రాక్టర్ డీలర్లతో సమయానికి భూమి తయారీ.',
      to: '/services?category=machinery',
    },
    {
      img: '/images/soil-testing.jpg',
      titleEn: 'On-Field Soil Testing',
      titleTe: 'పొలంలోనే భూసార పరీక్ష',
      descEn: 'NPK, pH, and micronutrient checks so farmers apply the exact fertiliser needed.',
      descTe: 'నేలలోని NPK, pH పరీక్షల ద్వారా సరైన ఎరువుల మోతాదు సూచనలు.',
      to: '/services?category=soil_testing',
    },
  ];

  const activeSlide = fieldGallery[galleryIdx] || fieldGallery[0];

  const quickTiles = [
    { cat: 'machinery', icon: Tractor, en: 'Tractor Hire', te: 'ట్రాక్టర్ అద్దె' },
    { cat: 'drone', icon: Plane, en: 'Drone Spray', te: 'డ్రోన్ పిచికారీ' },
    { cat: 'soil_testing', icon: FlaskConical, en: 'Soil Testing', te: 'భూసార పరీక్ష' },
    { cat: 'inputs', icon: Sprout, en: 'Seeds & Inputs', te: 'విత్తనాలు & ఎరువులు' },
  ];

  return (
    <div ref={rootRef} className="mx-auto max-w-7xl space-y-6 overflow-x-hidden px-3.5 py-4 md:space-y-12 md:px-6 md:py-10">
      {/* Apple-HIG + Unslop Hero: Compact single-screen mobile fit, laptop/PC untouched */}
      <section className="rounded-2xl border border-stone-200/80 bg-white p-4 md:rounded-3xl md:p-10 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10">
        <div className="home-reveal space-y-3 md:space-y-5 lg:col-span-6">
          <p className="text-xs font-medium text-fpo-green-dark md:text-sm">{t.hero.badge}</p>

          <h1 className="text-2xl font-semibold leading-tight tracking-tight text-stone-900 md:text-5xl">
            {t.hero.title}
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-stone-600 md:text-lg">
            {t.hero.subtitle}
          </p>

          <div className="grid grid-cols-2 gap-2.5 pt-1 md:flex md:flex-row md:gap-3">
            <Link to="/services" className="btn-primary px-3 text-xs md:px-5 md:text-sm">
              <CalendarCheck className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{t.hero.ctaBook}</span>
            </Link>
            <Link to="/services" className="btn-secondary px-3 text-xs md:px-5 md:text-sm">
              <span className="truncate">{t.hero.ctaServices}</span>
              <ArrowRight className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="home-reveal mt-4 space-y-2 md:mt-8 md:space-y-3 lg:col-span-6 lg:mt-0">
          <HeroFallback />
        </div>
      </section>

      {/* Quick-Tap Service Launcher (Quiet neutral chrome, uniform stroke icons) */}
      <section className="home-reveal space-y-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
            {lang === 'te' ? 'మీకు కావలసిన సేవను ఎంచుకోండి' : 'Tap a service to activate and book'}
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            {lang === 'te'
              ? 'ప్రతి సేవకు ప్రత్యేక డీలర్, లైవ్ స్లాట్లు మరియు QR కోడ్ అందుబాటులో ఉంటాయి.'
              : 'Each category opens its verified active dealer team, live slots, and QR link.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quickTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.cat}
                to={`/services?category=${tile.cat}`}
                className="group flex min-h-24 flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-4 transition-colors hover:border-stone-300 hover:bg-stone-50"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-fpo-cream text-stone-700">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-stone-900">
                    {lang === 'te' ? tile.te : tile.en}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-stone-400 transition-colors group-hover:text-fpo-green"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Interactive HD Paddy Grain Showcase + Instant Service Cost Estimator */}
      <section className="home-reveal grid gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white lg:col-span-7">
          <div className="grid h-full sm:grid-cols-2">
            <div className="relative min-h-64 bg-stone-100">
              <img
                src="/images/paddy-grain-closeup.jpg"
                alt={
                  lang === 'te'
                    ? 'బంగారు రంగు వరి ధాన్యం కంకులు'
                    : 'Ripe golden paddy rice grains in morning sunlight'
                }
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-col justify-between p-6">
              <div>
                <div className="inline-flex gap-1 rounded-xl bg-stone-100 p-1">
                  {(['kharif', 'rabi'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setSeasonTab(tab)}
                      className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                        seasonTab === tab
                          ? 'bg-white text-stone-900 shadow-sm'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      {tab === 'kharif'
                        ? lang === 'te'
                          ? 'ఖరీఫ్'
                          : 'Kharif'
                        : lang === 'te'
                        ? 'రబీ'
                        : 'Rabi'}
                    </button>
                  ))}
                </div>

                <h2 className="mt-4 text-xl font-semibold text-stone-900">
                  {seasonTab === 'kharif'
                    ? lang === 'te'
                      ? 'తెలంగాణ సోనా & సన్న వరి'
                      : 'Telangana Sona & Fine Paddy'
                    : lang === 'te'
                    ? 'రబీ వరి & అపరాలు'
                    : 'Rabi Paddy & Pulses'}
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  {seasonTab === 'kharif'
                    ? lang === 'te'
                      ? 'శాలిగౌరారం రైతుల నుండి నాణ్యమైన వరి, పత్తి మరియు కందుల సేకరణ — నేరుగా మార్కెట్ ధరలకు అమ్మకం.'
                      : 'Direct procurement of fine paddy, cotton, and red gram from Shaligouraram members with transparent weighment.'
                    : lang === 'te'
                    ? 'రబీ సీజన్‌కు ధృవీకరించిన విత్తనాలు, భూసార పరీక్ష మరియు గోదాం నిల్వ సదుపాయాలు అందుబాటులో ఉన్నాయి.'
                    : 'Certified Rabi seeds, soil nutrient testing, and clean godown storage ready for member farmers.'}
                </p>
              </div>

              <Link to="/products" className="btn-secondary mt-5 w-full text-sm">
                {t.nav.products}
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-stone-200/80 bg-white p-4 md:p-6 lg:col-span-5">
          <div>
            <p className="text-xs font-medium text-fpo-green-dark">
              {lang === 'te' ? 'తక్షణ ధర అంచనా' : 'Interactive cost estimator'}
            </p>
            <h2 className="mt-1.5 text-xl font-semibold text-stone-900">
              {lang === 'te' ? 'మీ సేవా ఖర్చును లెక్కించండి' : 'Estimate and book'}
            </h2>

            {estService && (
              <div className="mt-4 space-y-4">
                <div>
                  <label htmlFor="home-est-svc" className="mb-1.5 block text-xs font-medium text-stone-600">
                    {lang === 'te' ? 'సేవను ఎంచుకోండి' : 'Service'}
                  </label>
                  <select
                    id="home-est-svc"
                    value={estService.id}
                    onChange={(e) => setEstServiceId(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-medium text-stone-900"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {bi(s.name_en, s.name_te)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-stone-700">
                    {lang === 'te' ? 'పరిమాణం' : 'Quantity'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEstQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-300 bg-white hover:bg-stone-50"
                    >
                      <Minus className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <span className="tabular-nums w-10 text-center text-base font-semibold text-stone-900">
                      {estQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEstQty((q) => Math.min(50, q + 1))}
                      aria-label="Increase quantity"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-300 bg-white hover:bg-stone-50"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-fpo-cream px-4 py-3">
                  <p className="text-xs text-stone-600">{bi(estService.unit_en, estService.unit_te)}</p>
                  <p className="tabular-nums mt-0.5 text-2xl font-semibold text-stone-900">
                    ₹{estService.price_inr * estQty}
                  </p>
                </div>
              </div>
            )}
          </div>

          <Link
            to={estService ? `/book/${encodeURIComponent(estService.slug)}` : '/services'}
            className="btn-primary mt-5 w-full"
          >
            <CalendarCheck className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            {t.common.bookNow}
          </Link>
        </div>
      </section>

      {/* How the FPO + Dealer + WhatsApp Driver Flow Works */}
      <section className="home-reveal rounded-2xl border border-stone-200/80 bg-white p-4 md:p-8">
        <h2 className="text-xl font-semibold tracking-tight text-stone-900 md:text-2xl">
          {lang === 'te' ? 'బుకింగ్ & డ్రైవర్ పంపిణీ విధానం' : 'How dispatch works'}
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01',
              icon: QrCode,
              en: 'Scan QR or tap service',
              te: 'QR స్కాన్ లేదా సేవ ఎంపిక',
              descEn: 'Open Tractor or Drone directly from a poster QR or phone.',
              descTe: 'పోస్టర్ QR లేదా ఫోన్ ద్వారా నేరుగా సేవను ఎంచుకోండి.',
            },
            {
              step: '02',
              icon: CalendarCheck,
              en: 'OTP login & book slot',
              te: 'OTP లాగిన్ & స్లాట్ బుకింగ్',
              descEn: 'Pick an available date & slot with zero double-booking.',
              descTe: 'అందుబాటులో ఉన్న తేదీ & సమయాన్ని ఎంచుకుని బుకింగ్ ID పొందండి.',
            },
            {
              step: '03',
              icon: Truck,
              en: 'Dealer approves & assigns',
              te: 'డీలర్ ఆమోదం & డ్రైవర్ కేటాయింపు',
              descEn: 'Only that service’s verified dealer sees and approves the job.',
              descTe: 'సంబంధిత డీలర్ మీ బుకింగ్‌ను చూసి డ్రైవర్‌ను కేటాయిస్తారు.',
            },
            {
              step: '04',
              icon: MessageCircle,
              en: 'WhatsApp alert to driver',
              te: 'డ్రైవర్‌కు WhatsApp సందేశం',
              descEn: 'Driver gets farmer phone, village, and slot details on WhatsApp.',
              descTe: 'రైతు ఫోన్, గ్రామం మరియు సమయం వివరాలు డ్రైవర్ WhatsApp కు వెళతాయి.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="rounded-xl bg-fpo-cream p-4">
                <div className="flex items-center justify-between">
                  <span className="tabular-nums font-mono text-xs font-medium text-stone-500">
                    {item.step}
                  </span>
                  <Icon className="h-[18px] w-[18px] text-stone-700" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base font-semibold text-stone-900">
                  {lang === 'te' ? item.te : item.en}
                </h3>
                <p className="mt-1 text-sm text-stone-600">
                  {lang === 'te' ? item.descTe : item.descEn}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Field Operations Showcase */}
      <section className="home-reveal overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        <div className="grid lg:grid-cols-12">
          <div className="relative aspect-[16/10] bg-stone-100 lg:col-span-7 lg:aspect-auto lg:min-h-[340px]">
            <img
              src={activeSlide.img}
              alt={lang === 'te' ? activeSlide.titleTe : activeSlide.titleEn}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-between p-4 md:p-8 lg:col-span-5">
            <div>
              <p className="text-xs font-medium text-fpo-green-dark">
                {lang === 'te' ? 'క్షేత్ర స్థాయి సేవలు' : 'On-ground FPO operations'}
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold text-stone-900">
                {lang === 'te' ? activeSlide.titleTe : activeSlide.titleEn}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {lang === 'te' ? activeSlide.descTe : activeSlide.descEn}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2">
                {fieldGallery.map((item, idx) => (
                  <button
                    key={item.titleEn}
                    type="button"
                    onClick={() => setGalleryIdx(idx)}
                    className={`min-h-11 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      galleryIdx === idx
                        ? 'border-fpo-green bg-fpo-green text-white'
                        : 'border-stone-200 bg-fpo-cream text-stone-800 hover:bg-stone-100'
                    }`}
                  >
                    {lang === 'te' ? item.titleTe : item.titleEn}
                  </button>
                ))}
              </div>
            </div>

            <Link to={activeSlide.to} className="btn-primary mt-6 w-full">
              {lang === 'te' ? 'ఇప్పుడే చూడండి' : 'Explore and book'}
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Kinetic Animated Slideshow — What We Have Done & Track Record */}
      {slides.length > 0 && (
      <section className="home-reveal space-y-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
            {lang === 'te' ? 'FPO పనులు & రైతుల సమావేశాలు' : 'FPO Work & Farmer Gatherings'}
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            {lang === 'te'
              ? 'శాలిగౌరారంలో మా కార్యక్రమాలు'
              : 'Our work across Shaligouraram'}
          </p>
        </div>

        <div
          ref={marqueeScrollRef}
          className="no-scrollbar relative select-none overflow-x-auto rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-sm md:p-5"
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y' }}
          onTouchStart={pauseMarquee}
          onTouchEnd={(e) => {
            if (e.touches.length === 0) resumeMarquee(350);
          }}
          onTouchCancel={(e) => {
            if (e.touches.length === 0) resumeMarquee(350);
          }}
          onMouseEnter={pauseMarquee}
          onMouseLeave={() => resumeMarquee(150)}
          onMouseDown={pauseMarquee}
          onMouseUp={() => resumeMarquee(200)}
          onScroll={() => {
            const el = marqueeScrollRef.current;
            if (!el || slides.length < 2) return;
            const halfWidth = el.scrollWidth / 2;
            if (halfWidth > 0 && isInteractingRef.current) {
              if (el.scrollLeft >= halfWidth) {
                el.scrollLeft -= halfWidth;
              } else if (el.scrollLeft <= 1) {
                el.scrollLeft += halfWidth;
              }
              virtualScrollRef.current = el.scrollLeft;
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="flex w-max gap-3.5 md:gap-5">
            {(slides.length >= 2 ? [...slides, ...slides] : slides).map((slide, idx) => (
              <div
                key={`${slide.id}-${idx}`}
                className="w-[240px] shrink-0 overflow-hidden rounded-2xl border border-stone-200 bg-fpo-cream md:w-80 lg:w-96"
              >
                <div className="h-36 w-full bg-stone-100 md:h-52 lg:h-56">
                  <img
                    src={slide.image_url}
                    alt={bi(slide.caption_en, slide.caption_te) || 'FPO track record'}
                    loading="eager"
                    decoding="async"
                    draggable={false}
                    className="h-full w-full object-contain"
                  />
                </div>
                {(slide.caption_en || slide.caption_te) && (
                  <p className="line-clamp-2 px-3.5 py-2.5 text-xs font-semibold text-stone-900 md:px-4 md:py-3 md:text-sm">
                    {bi(slide.caption_en, slide.caption_te)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* Latest Notices */}
      {notices.length > 0 && (
        <section className="home-reveal rounded-2xl border border-stone-200/80 bg-white p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900">
              <ShieldCheck className="h-[18px] w-[18px] text-fpo-green" strokeWidth={1.75} aria-hidden="true" />
              {lang === 'te' ? 'తాజా FPO ప్రకటనలు' : 'Latest FPO notices'}
            </h2>
            <Link to="/book" className="text-sm font-medium text-fpo-green-dark underline">
              {lang === 'te' ? 'సేవ బుక్ చేయండి' : 'Book a service'}
            </Link>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {notices.map((n) => (
              <div key={n.id} className="rounded-xl bg-fpo-cream p-4">
                <span
                  className={`inline-block rounded-lg px-2.5 py-0.5 text-xs font-medium ${
                    n.priority === 'urgent'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {n.priority === 'urgent'
                    ? lang === 'te'
                      ? 'అత్యవసరం'
                      : 'Urgent'
                    : lang === 'te'
                    ? 'సమాచారం'
                    : 'Notice'}
                </span>
                <h3 className="mt-2 font-semibold text-stone-900">{bi(n.title_en, n.title_te)}</h3>
                <p className="mt-1 text-sm text-stone-600">{bi(n.body_en, n.body_te)}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
