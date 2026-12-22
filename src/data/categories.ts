import type { CategoryMeta, CategorySlug } from '../types';

export const PERMANENT_CATEGORIES: CategoryMeta[] = [
  {
    slug: 'brand-strategy',
    number: '01',
    name: 'Brand Strategy & Positioning',
    shortName: 'Brand Strategy',
    capability: 'Marketing Intelligence',
    description: 'Identity, differentiation, brand architecture, premiumisation, and positioning.',
  },
  {
    slug: 'consumer-psychology',
    number: '02',
    name: 'Consumer Psychology & Behavioural Science',
    shortName: 'Consumer Psychology',
    capability: 'Intellectual Curiosity',
    description: 'Cognitive biases, heuristics, motivation, perception, and human decision-making.',
  },
  {
    slug: 'd2c-startups',
    number: '03',
    name: 'D2C & Startup Breakdowns',
    shortName: 'D2C & Startups',
    capability: 'Entrepreneurial Intelligence',
    description: 'Founding stories, distribution loops, unit economics, and durable startup moats.',
  },
  {
    slug: 'marketing-campaigns',
    number: '04',
    name: 'Marketing Campaigns & Advertising',
    shortName: 'Campaigns',
    capability: 'Marketing Intelligence',
    description: 'Creative strategy, storytelling, media mechanics, and unconventional executions.',
  },
  {
    slug: 'pricing-revenue',
    number: '05',
    name: 'Pricing & Revenue Strategy',
    shortName: 'Pricing',
    capability: 'Marketing Intelligence',
    description: 'Pricing psychology, elasticity, subscriptions, bundling, and monetisation.',
  },
  {
    slug: 'sales-funnels',
    number: '06',
    name: 'Sales, Funnels & Growth',
    shortName: 'Growth & Funnels',
    capability: 'Marketing Intelligence',
    description: 'Acquisition, conversion, retention, referrals, LTV, and compounding loops.',
  },
  {
    slug: 'business-failures',
    number: '07',
    name: 'Business Failures & Brand Crises',
    shortName: 'Failures & Crises',
    capability: 'Strategic Intelligence',
    description: 'Collapsed launches, strategic blind spots, reputational crises, and recoveries.',
  },
  {
    slug: 'finance-entrepreneurs',
    number: '08',
    name: 'Finance for Entrepreneurs',
    shortName: 'Finance',
    capability: 'Entrepreneurial Intelligence',
    description: 'Cash flow, contribution margin, working capital, runway, and capital allocation.',
  },
  {
    slug: 'operations-supply-chain',
    number: '09',
    name: 'Operations & Supply Chain',
    shortName: 'Operations',
    capability: 'Entrepreneurial Intelligence',
    description: 'Inventory, fulfilment, procurement, bottlenecks, and operational leverage.',
  },
  {
    slug: 'economics-real-world',
    number: '10',
    name: 'Economics in the Real World',
    shortName: 'Economics',
    capability: 'Commercial Awareness',
    description: 'Inflation, incentives, currency, taxation, market structure, and policy impact.',
  },
  {
    slug: 'competitive-strategy',
    number: '11',
    name: 'Competitive & Corporate Strategy',
    shortName: 'Strategy',
    capability: 'Strategic Intelligence',
    description: 'Moats, market entry, disruption, M&A, diversification, and trade-offs.',
  },
  {
    slug: 'technology-ai',
    number: '12',
    name: 'Technology, AI & The Future of Business',
    shortName: 'Tech & AI',
    capability: 'Commercial Awareness',
    description: 'Automation, platform economics, emerging models, and technological shifts.',
  },
  {
    slug: 'negotiation-leadership',
    number: '13',
    name: 'Negotiation & Leadership',
    shortName: 'Leadership',
    capability: 'Strategic Intelligence',
    description: 'Persuasion, incentives, organisational culture, power dynamics, and decisions.',
  },
  {
    slug: 'research-experiments',
    number: '14',
    name: 'Research Papers & Business Experiments',
    shortName: 'Research',
    capability: 'Intellectual Curiosity',
    description: 'Empirical behavioural studies, academic findings, and commercial implications.',
  },
  {
    slug: 'current-developments',
    number: '15',
    name: 'Current Business Developments',
    shortName: 'Current Affairs',
    capability: 'Commercial Awareness',
    description: 'Notable launches, acquisitions, controversies, and unfolding industry shifts.',
  },
  {
    slug: 'consulting-problem-solving',
    number: '16',
    name: 'Consulting & Problem-Solving',
    shortName: 'Problem-Solving',
    capability: 'Strategic Intelligence',
    description: 'Structured diagnosis, market sizing, trade-off analysis, and case frameworks.',
  },
];

export const CATEGORY_MAP: Record<CategorySlug, CategoryMeta> = Object.fromEntries(
  PERMANENT_CATEGORIES.map((c) => [c.slug, c])
) as Record<CategorySlug, CategoryMeta>;

export const EDITORIAL_IMAGES = {
  hero: '/src/assets/images/hero_editorial_feature_1797949334830.jpg',
  consumerRetail: '/src/assets/images/editorial_consumer_retail_1797949333189.jpg',
  supplyChain: '/src/assets/images/editorial_supply_chain_1797949334160.jpg',
  behavioralStudy: '/src/assets/images/editorial_behavioral_study_1797949335744.jpg',
  techArchitecture: '/src/assets/images/editorial_tech_architecture_1797949337270.jpg',
} as const;

export function getImageForCategory(slug: CategorySlug, isLead = false): { url: string; caption: string } | null {
  if (isLead) {
    return {
      url: EDITORIAL_IMAGES.hero,
      caption: 'Fig. 1 — Morning briefing desk and archival trade dossiers.',
    };
  }
  switch (slug) {
    case 'brand-strategy':
    case 'd2c-startups':
      return {
        url: EDITORIAL_IMAGES.consumerRetail,
        caption: 'Fig. 2 — Material cues, packaging discipline, and category differentiation.',
      };
    case 'operations-supply-chain':
    case 'economics-real-world':
      return {
        url: EDITORIAL_IMAGES.supplyChain,
        caption: 'Fig. 3 — Intermodal logistics and capital-intensive throughput at dawn.',
      };
    case 'consumer-psychology':
    case 'research-experiments':
      return {
        url: EDITORIAL_IMAGES.behavioralStudy,
        caption: 'Fig. 4 — Strategic decision-making under uncertainty and framed incentives.',
      };
    case 'technology-ai':
    case 'competitive-strategy':
      return {
        url: EDITORIAL_IMAGES.techArchitecture,
        caption: 'Fig. 5 — Research architecture and long-horizon platform investment.',
      };
    default:
      return null;
  }
}
