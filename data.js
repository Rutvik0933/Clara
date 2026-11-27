// ===== PURE CLARA – DATA STORE =====
// Default website content. The admin panel publishes edits to the Cloudflare
// Worker; see the content-loading section at the end of this file.

const CLARA_KEY = 'claraData'; // legacy browser-only drafts from the first admin panel

const defaultData = {
  hero: {
    tagline: "Pure CLARA Water — also known as CLARA Water — is premium packaged drinking water by AR Beverages for homes, offices, events and businesses in Gujarat.",
    badge: "Premium Packaged Drinking Water",
    image: "images/real/green-500ml.jpg"
  },
  // Offers are disabled by default. The public homepage opens only the one offer
  // whose `enabled` value is true.
  offers: [],
  about: {
    description: "Pure CLARA Water, also known as CLARA Water, is rivulet water from the Narmada foothills. Every drop goes through our 7-stage purification process and is bottled with minerals, so you receive water that is clean, balanced and refreshing.",
    image: "images/clara_river_source.jpg"
  },
  products: [
    {
      id: 1,
      image: "images/real/green-500ml.jpg",
      badge: "Bestseller",
      name: "Green Haven 500ml",
      shortDesc: "Green Haven Edition | Everyday bottle",
      description: "Our everyday 500 ml bottle from the Green Haven Edition. Rivulet water from the Narmada foothills, with minerals — the right size for work, travel, gym and daily hydration.",
      specs: [
        { label: "Volume", value: "500 ml" },
        { label: "Edition", value: "Green Haven" },
        { label: "Source", value: "Narmada foothills" },
        { label: "Type", value: "Non-Carbonated" },
        { label: "Certification", value: "BIS Certified" },
        { label: "Packaging", value: "PET Bottle" }
      ],
      price: "₹20",
      available: true
    },
    {
      id: 2,
      image: "images/real/green-200ml.jpg",
      badge: "Events favourite",
      name: "Green Haven 200ml",
      shortDesc: "Green Haven Edition | Pocket size",
      description: "The compact 200 ml Green Haven bottle — made for weddings, functions, meetings and events where every guest gets their own sealed bottle.",
      specs: [
        { label: "Volume", value: "200 ml" },
        { label: "Edition", value: "Green Haven" },
        { label: "Source", value: "Narmada foothills" },
        { label: "Type", value: "Non-Carbonated" },
        { label: "Certification", value: "BIS Certified" },
        { label: "Packaging", value: "PET Bottle" }
      ],
      price: "₹10",
      available: true
    },
    {
      id: 3,
      image: "images/real/tennis-1l.jpg",
      badge: "Family size",
      name: "Green Haven 1 Litre",
      shortDesc: "Green Haven Edition | Big bottle",
      description: "The 1 litre Green Haven bottle for the home, the office desk, the car and long days on the move.",
      specs: [
        { label: "Volume", value: "1 Litre" },
        { label: "Edition", value: "Green Haven" },
        { label: "Source", value: "Narmada foothills" },
        { label: "Type", value: "Non-Carbonated" },
        { label: "Certification", value: "BIS Certified" },
        { label: "Packaging", value: "PET Bottle" }
      ],
      price: "₹30",
      available: true
    },
    {
      id: 4,
      image: "images/real/artist-700ml.jpg",
      badge: "Artist Edition",
      name: "Artist Edition 700ml",
      shortDesc: "Artist Edition | Signature bottle",
      description: "The Artist Edition 700 ml bottle with its sculpted shape and rose label — an elegant bottle for restaurants, hotels and everyday style.",
      specs: [
        { label: "Volume", value: "700 ml" },
        { label: "Edition", value: "Artist" },
        { label: "Source", value: "Narmada foothills" },
        { label: "Type", value: "Non-Carbonated" },
        { label: "Certification", value: "BIS Certified" },
        { label: "Packaging", value: "PET Bottle" }
      ],
      price: "₹25",
      available: true
    },
    {
      id: 5,
      image: "images/real/artist-200ml.jpg",
      badge: "Artist Edition",
      name: "Artist Edition 200ml",
      shortDesc: "Artist Edition | Pocket size",
      description: "The 200 ml Artist Edition bottle — the elegant small bottle for premium weddings, receptions and hospitality.",
      specs: [
        { label: "Volume", value: "200 ml" },
        { label: "Edition", value: "Artist" },
        { label: "Source", value: "Narmada foothills" },
        { label: "Type", value: "Non-Carbonated" },
        { label: "Certification", value: "BIS Certified" },
        { label: "Packaging", value: "PET Bottle" }
      ],
      price: "₹10",
      available: true
    }
  ],
  // Photo for the large "Why CLARA" card (kept separate from the Our Story photo).
  why: {
    image: "images/real/lineup.jpg"
  },
  benefits: [
    { icon: "🏞️", title: "Narmada Foothills Source", desc: "Rivulet water from the Narmada foothills, carefully purified and bottled with minerals." },
    { icon: "🔬", title: "7-Stage Purification", desc: "Advanced multi-stage filtration removes impurities, bacteria and contaminants." },
    { icon: "✅", title: "BIS Certified", desc: "Approved by the Bureau of Indian Standards. Quality you can trust." },
    { icon: "💧", title: "With Minerals", desc: "Bottled with minerals for a clean, balanced taste — no flavours, colours or preservatives." },
    { icon: "🎨", title: "Two Editions", desc: "Green Haven for everyday hydration and the Artist Edition for an elegant table." },
    { icon: "♻️", title: "Recyclable Packaging", desc: "Food-grade PET bottles that can be recycled." }
  ],
  gallery: [
    {
      image: "images/real/pasta-700ml.jpg",
      title: "Great food with luxury water",
      subtitle: "the perfect combination"
    },
    {
      image: "images/real/tennis-1l.jpg",
      title: "Sip better,",
      subtitle: "live smarter"
    },
    {
      image: "images/real/artist-700ml.jpg",
      title: "Elegance in",
      subtitle: "every drop"
    }
  ],
  testimonials: [
    { name: "Rahul M.", role: "Fitness Trainer", rating: 5, text: "Clara water has become part of my daily routine. The purity is exceptional — you can taste the difference compared to other brands." },
    { name: "Priya S.", role: "Restaurant Owner", rating: 5, text: "We switched all our tables to Clara bottles. Our customers love it and always ask about the brand. Highly recommend for businesses." },
    { name: "Jatin P.", role: "Event Organizer", rating: 5, text: "Bulk ordered 200ml bottles for our corporate event. Perfect packaging, on-time delivery, and everyone appreciated the quality." },
    { name: "Meera K.", role: "Health Blogger", rating: 5, text: "After researching dozens of water brands, Clara stands out for its low TDS, natural minerals, and transparent sourcing. Love it!" }
  ],
  contact: {
    phone: "+91 96625 50051",
    phone2: "+91 78747 20676",
    email: "info@pureclarawater.com",
    address: "Huka Gam, Huka, Gujarat 382330",
    instagram: "@purewater_clara",
    whatsapp: "919662550051",
    googleReviewUrl: "https://g.page/r/Cf1dv8ie5BkiECE/review"
  },
  dealer: {
    phone: "9662550051",
    email: "info@pureclarawater.com",
    text: "Join our growing network of dealerships. A simple way to boost your health business. For dealership inquiry, contact us today."
  },
  campaign: {
    badge: "Brand Initiative",
    title: "Pure CLARA Purity Campaign",
    subtitle: "Purity Campaign 2026",
    description: "Celebrating sustainable hydration, pure water access, and community well-being.",
    videoTitle: "Pure CLARA - Feel The Purity (Purity Campaign 2026)",
    slides: [
      { time: 0, text: "Sourcing Purity From The Narmada Foothills...", subtext: "Rivulet water from the Narmada foothills, bottled with minerals." },
      { time: 6, text: "7-Stage Advanced Purification...", subtext: "Multi-barrier filtration retains essential natural minerals." },
      { time: 12, text: "Government Approved Quality...", subtext: "Certified by the Bureau of Indian Standards (BIS)." },
      { time: 18, text: "Pure CLARA: Your Hydration Partner", subtext: "Experience purity, health, and refreshment in every drop." }
    ]
  },
  arBeverages: {
    badge: "Parent Venture",
    title: "AR BEVERAGES",
    slogan: "Believe In Purity",
    description: "AR Beverages is our parent venture, founded on the principle of delivering the highest quality beverages. As the driving force behind Pure CLARA, AR Beverages oversees all sourcing, filtration operations, and quality standards to guarantee health and wellness in every sip."
  },
  footer: {
    description: "Your Ultimate Hydration Partner. Rivulet water from the Narmada foothills, delivered with care.",
    copyright: "© 2026 PureLuxurious Water – Pure CLARA by AR Beverages. All Rights Reserved. | Premium Non-Carbonated Packaged Drinking Water | Gujarat, India"
  },
  map: {
    apiKey: (window.CLARA_PUBLIC_MAPS_API_KEY || "").trim(),
    latitude: 23.073171,
    longitude: 72.731736,
    zoom: 15,
    factoryName: "Huka Gam, Huka, Gujarat 382330",
    address: "Huka Gam, Huka, Gujarat 382330",
    phone: "+91 96625 50051",
    email: "info@pureclarawater.com",
    timings: "Mon - Sat: 9:00 AM - 6:00 PM"
  }
};

// ── CONTENT LOADING ──────────────────────────────────────────────
// Website content is published from the admin panel to the Cloudflare Worker
// (/api/content) and loaded by every visitor. The last copy this browser
// received is cached so the page shows the latest content immediately.
const CLARA_CONTENT_CACHE_KEY = 'claraContentCache';

function getClaraContentCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CLARA_CONTENT_CACHE_KEY) || 'null');
    if (cached && cached.content && typeof cached.content === 'object') return cached;
  } catch (e) {}
  return null;
}

function getClaraData() {
  const base = JSON.parse(JSON.stringify(defaultData));
  const cached = getClaraContentCache();
  return applyPublicMapsKey(cached ? deepMerge(base, cached.content) : base);
}

// A browser-restricted Maps key belongs in map-config.js so the deployed
// website uses it for every visitor.
function applyPublicMapsKey(data) {
  const key = typeof window.CLARA_PUBLIC_MAPS_API_KEY === 'string'
    ? window.CLARA_PUBLIC_MAPS_API_KEY.trim()
    : '';
  if (key) {
    data.map = data.map || {};
    data.map.apiKey = key;
  }
  return data;
}

// Stores a published copy of the content in this browser's cache.
function saveClaraData(data, updatedAt) {
  try {
    localStorage.setItem(CLARA_CONTENT_CACHE_KEY, JSON.stringify({ content: data, updatedAt: updatedAt || Date.now() }));
  } catch (e) {}
}

// Edits made with the first admin panel were saved only in that browser
// under "claraData". The admin panel offers to publish them once.
function getLegacyClaraDraft() {
  try {
    const stored = JSON.parse(localStorage.getItem(CLARA_KEY) || 'null');
    return stored && typeof stored === 'object' ? stored : null;
  } catch (e) { return null; }
}

function claraApiUrl(configName, fallbackPath) {
  const configured = typeof window[configName] === 'string' ? window[configName].trim() : '';
  return /^https:\/\//i.test(configured) ? configured.replace(/\/+$/, '') : fallbackPath;
}

function deepMerge(target, source) {
  const result = Object.assign({}, target);
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      result[key] = deepMerge(target[key] || {}, source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

// Expose globally
window.getClaraData = getClaraData;
window.saveClaraData = saveClaraData;
window.getClaraContentCache = getClaraContentCache;
window.getLegacyClaraDraft = getLegacyClaraDraft;
window.claraApiUrl = claraApiUrl;
window.defaultClaraData = defaultData;
