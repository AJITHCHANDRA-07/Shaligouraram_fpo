import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../../lib/i18n';

interface SeoMeta {
  titleEn: string;
  titleTe: string;
  descEn: string;
  descTe: string;
  noindex?: boolean;
}

const ROUTE_SEO: Record<string, SeoMeta> = {
  '/': {
    titleEn: 'Shaligouraram FPO | Tractor, Agri-Drone & Farmer Services in Telangana',
    titleTe: 'శాలిగౌరారం FPO | ట్రాక్టర్, డ్రోన్ & రైతు సేవలు — తెలంగాణ',
    descEn:
      'Shaligouraram Farmer Producer Organisation (FPO), Nalgonda, Telangana — Book tractors, agri-drones, soil testing, quality seeds, fertilisers, and crop advisory.',
    descTe:
      'శాలిగౌరారం FPO, నల్గొండ, తెలంగాణ — ట్రాక్టర్లు, అగ్రి-డ్రోన్ పిచికారీ, మట్టి పరీక్ష, విత్తనాలు, ఎరువులు మరియు పంట సలహా సేవలు.',
  },
  '/about': {
    titleEn: 'About Shaligouraram FPO | NABARD-Supported Farmer Collective',
    titleTe: 'మా గురించి | శాలిగౌరారం FPO — రైతు ఉత్పత్తిదారుల సంస్థ',
    descEn:
      'Learn about Shaligouraram FPO in Nalgonda District, Telangana — empowering local farmers since 2018 with NABARD support, shared machinery, and fair market access.',
    descTe:
      'నల్గొండ జిల్లా శాలిగౌరారం FPO గురించి తెలుసుకోండి — NABARD సహకారంతో రైతులకు యంత్రాలు, నాణ్యమైన ఇన్‌పుట్స్ మరియు మార్కెట్ అనుసంధానం.',
  },
  '/services': {
    titleEn: 'FPO Services | Tractor Rental, Agri-Drone Spraying & Crop Advisory',
    titleTe: 'FPO సేవలు | ట్రాక్టర్ అద్దె, డ్రోన్ పిచికారీ & పంట సలహా',
    descEn:
      'Explore transparent FPO rates for tractor & rotavator hire, agri-drone spraying, soil testing, and free crop advisory across Shaligouraram Mandal.',
    descTe:
      'శాలిగౌరారం మండలంలో ట్రాక్టర్, రొటావేటర్, అగ్రి-డ్రోన్ పిచికారీ, మట్టి పరీక్ష మరియు ఉచిత పంట సలహా సేవల ధరలు చూడండి.',
  },
  '/products': {
    titleEn: 'Products & Crops | Quality Seeds, Fertilisers & Paddy/Cotton Produce',
    titleTe: 'ఉత్పత్తులు & పంటలు | నాణ్యమైన విత్తనాలు, ఎరువులు & పంట అమ్మకం',
    descEn:
      'Certified paddy, cotton, and pulse seeds, balanced fertilisers, and FPO-supported produce procurement in Shaligouraram, Telangana.',
    descTe:
      'శాలిగౌరారంలో ధృవీకరించిన వరి, పత్తి, పప్పుధాన్యాల విత్తనాలు, ఎరువులు మరియు పంట కొనుగోలు సేవలు.',
  },
  '/stories': {
    titleEn: 'Farmer Stories | Shaligouraram FPO Member Successes',
    titleTe: 'రైతు కథనాలు | శాలిగౌరారం FPO సభ్యుల విజయాలు',
    descEn:
      'Read real stories from Shaligouraram farmers saving costs and boosting crop yields with FPO machinery, drone spraying, and timely advisory.',
    descTe:
      'FPO యంత్రాలు, డ్రోన్ పిచికారీ మరియు పంట సలహాలతో ఖర్చు తగ్గించుకుని అధిక దిగుబడి సాధించిన శాలిగౌరారం రైతుల కథనాలు.',
  },
  '/enquiry': {
    titleEn: 'Submit Farmer Enquiry | Shaligouraram FPO Support',
    titleTe: 'రైతు విచారణ | శాలిగౌరారం FPO సహాయ కేంద్రం',
    descEn:
      'Send an enquiry to Shaligouraram FPO for seeds, fertilisers, tractor hire, crop advisory, or produce selling assistance.',
    descTe:
      'విత్తనాలు, ఎరువులు, ట్రాక్టర్ అద్దె, పంట సలహా లేదా పంట అమ్మకం కోసం శాలిగౌరారం FPO కు విచారణ పంపండి.',
  },
  '/contact': {
    titleEn: 'Contact Shaligouraram FPO | Address, Phone & Office Hours',
    titleTe: 'సంప్రదించండి | శాలిగౌరారం FPO చిరునామా & ఫోన్ నంబర్లు',
    descEn:
      'Contact Shaligouraram FPO office in Nalgonda District, Telangana - 508210. Call +91 89856 85318 or +91 62812 49400 for farmer services.',
    descTe:
      'శాలిగౌరారం FPO కార్యాలయం, నల్గొండ జిల్లా, తెలంగాణ - 508210. ఫోన్: +91 89856 85318, +91 62812 49400.',
  },
  '/book': {
    titleEn: 'Book Tractor or Agri-Drone Service | Shaligouraram FPO',
    titleTe: 'ట్రాక్టర్ లేదా డ్రోన్ సేవ బుక్ చేయండి | శాలిగౌరారం FPO',
    descEn:
      'Book tractor, rotavator, or agri-drone spraying slots online for your village in Shaligouraram Mandal with instant FPO confirmation.',
    descTe:
      'శాలిగౌరారం మండలంలోని మీ గ్రామం కోసం ట్రాక్టర్ లేదా అగ్రి-డ్రోన్ పిచికారీ సేవను ఆన్‌లైన్‌లో బుక్ చేయండి.',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function RouteSeo() {
  const { pathname } = useLocation();
  const { lang } = useLanguage();

  useEffect(() => {
    const isPrivate =
      pathname.startsWith('/admin') ||
      pathname.startsWith('/dealer') ||
      pathname === '/login';

    const baseKey =
      pathname.startsWith('/services/')
        ? '/services'
        : pathname.startsWith('/book/') || pathname === '/farmer/book'
        ? '/book'
        : pathname;

    const meta = ROUTE_SEO[baseKey] || ROUTE_SEO['/'];
    const title = isPrivate
      ? lang === 'te'
        ? 'పోర్టల్ | శాలిగౌరారం FPO'
        : 'Portal | Shaligouraram FPO'
      : lang === 'te'
      ? meta.titleTe
      : meta.titleEn;
    const description = lang === 'te' ? meta.descTe : meta.descEn;
    const canonicalUrl = `${window.location.origin}${pathname}`;
    const ogImage = `${window.location.origin}/images/paddy-field-hero.jpg`;

    document.title = title;
    document.documentElement.lang = lang === 'te' ? 'te' : 'en';

    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', isPrivate ? 'noindex, nofollow' : 'index, follow');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', ogImage);

    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [pathname, lang]);

  return null;
}
