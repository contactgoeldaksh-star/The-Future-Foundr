import type { Article, CategorySlug, RabbitHoleLink } from '../types';
import { CATEGORY_MAP } from './categories';

export const CONNECTION_TYPE_LABEL: Record<RabbitHoleLink['connectionType'], string> = {
  direct: 'Directly Related',
  'cross-disciplinary': 'Cross-Disciplinary',
  'case-study': 'Real-World Case',
  contrarian: 'Contrarian View',
  research: 'Original Study',
};

/**
 * Curated cross-disciplinary relationship map for the inaugural reference edition.
 * Mixes links to existing articles (via targetArticleId) with rich concept seeds
 * that expand on demand via Gemini and cache permanently.
 */
export const CURATED_RABBIT_HOLE_MAP: Record<string, RabbitHoleLink[]> = {
  'ref-01-brand-strategy': [
    {
      id: 'rh-liquid-death-water',
      title: 'Liquid Death: How Punk Packaging Turned Commodity Water Into a Cult Brand',
      categorySlug: 'marketing-campaigns',
      category: CATEGORY_MAP['marketing-campaigns'].name,
      teaser: 'Why tallboy cans lowered the social friction of holding water at concerts.',
      connectionBridge: 'Brand Strategy → Advertising',
      connectionExplanation:
        'Like Paper Boat’s doy-packs, Liquid Death changed the container format to alter the social signal of a commodity drink.',
      connectionType: 'case-study',
      readingTimeMinutes: 4,
      region: 'International',
    },
    {
      id: 'rh-link-01-10',
      targetArticleId: 'ref-10-economics-real-world',
      title: 'Shrinkflation vs Sticker Shock: Why Companies Quietly Shrink Packages Before Raising Prices',
      categorySlug: 'economics-real-world',
      category: CATEGORY_MAP['economics-real-world'].name,
      teaser: 'Packaging sizes absorb cost shocks so familiar price points stay intact.',
      connectionBridge: 'Packaging → Economics',
      connectionExplanation:
        'Container differentiation raises unit cost; inflation economics dictates how much of that cost shoppers notice.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 3,
      region: 'Global',
    },
    {
      id: 'rh-link-01-09',
      targetArticleId: 'ref-09-operations-supply-chain',
      title: 'The Cold-Chain Ledger: Why Amul’s Real Moat Is Not Its Advertising Mascot',
      categorySlug: 'operations-supply-chain',
      category: CATEGORY_MAP['operations-supply-chain'].name,
      teaser: 'Nostalgia drives trial, yet cold-chain reliability wins daily kitchen habits.',
      connectionBridge: 'Brand → Operations',
      connectionExplanation:
        'Contrasts Paper Boat’s emotion-led pouch entry with Amul’s distribution-first dairy moat.',
      connectionType: 'contrarian',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-nostalgia-pricing-elasticity',
      title: 'Nostalgia Pricing: Why Emotional Memory Weakens Price Sensitivity',
      categorySlug: 'pricing-revenue',
      category: CATEGORY_MAP['pricing-revenue'].name,
      teaser: 'How heritage cues detach products from per-litre supermarket comparisons.',
      connectionBridge: 'Brand → Pricing',
      connectionExplanation:
        'Emotional framing shifts evaluation from commodity utility to identity and memory, reshaping willingness to pay.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 3,
      region: 'Global',
    },
  ],
  'ref-02-consumer-psychology': [
    {
      id: 'rh-decoy-pricing-effect',
      title: 'Decoy Pricing: How a Seemingly Inferior Option Steers Buyers Toward Your Target Tier',
      categorySlug: 'pricing-revenue',
      category: CATEGORY_MAP['pricing-revenue'].name,
      teaser: 'Why adding a third unappealing tier lifts sales of the most profitable plan.',
      connectionBridge: 'Psychology → Pricing',
      connectionExplanation:
        'Just as defaults exploit inertia, asymmetric dominance alters how buyers rank nearby options without noticing.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 3,
      region: 'International',
    },
    {
      id: 'rh-link-02-14',
      targetArticleId: 'ref-14-research-experiments',
      title: 'The Jam Study Revisited: More Choice Attracts Attention, Less Choice Closes Sales',
      categorySlug: 'research-experiments',
      category: CATEGORY_MAP['research-experiments'].name,
      teaser: 'What a California tasting table actually revealed about choice overload.',
      connectionBridge: 'Choice Architecture → Research',
      connectionExplanation:
        'Explores the empirical boundary between simplifying options and removing useful autonomy.',
      connectionType: 'research',
      readingTimeMinutes: 3,
      region: 'International',
    },
    {
      id: 'rh-link-02-05',
      targetArticleId: 'ref-05-pricing-revenue',
      title: 'Why Costco Makes Most of Its Operating Profit Before You Pick Up a Single Box',
      categorySlug: 'pricing-revenue',
      category: CATEGORY_MAP['pricing-revenue'].name,
      teaser: 'Auto-renewing memberships rely on value clarity, not hidden friction.',
      connectionBridge: 'Psychology → Business Models',
      connectionExplanation:
        'Shows the ethical version of renewal inertia: earn trust through obvious savings so staying feels effortless.',
      connectionType: 'case-study',
      readingTimeMinutes: 3,
      region: 'International',
    },
    {
      id: 'rh-sludge-regulatory-backlash',
      title: 'The Cost of “Sludge”: When Hard-to-Cancel Funnels Backfire Legally and Commercially',
      categorySlug: 'business-failures',
      category: CATEGORY_MAP['business-failures'].name,
      teaser: 'Short-term retention tricks invite chargebacks, churn anger, and click-to-cancel rules.',
      connectionBridge: 'Defaults → Strategy & Risk',
      connectionExplanation:
        'The dark mirror of opt-out design — showing where exploiting inertia stops paying off.',
      connectionType: 'contrarian',
      readingTimeMinutes: 4,
      region: 'Global',
    },
  ],
  'ref-03-d2c-startups': [
    {
      id: 'rh-link-03-08',
      targetArticleId: 'ref-08-finance-entrepreneurs',
      title: 'How Profitable Growing Businesses Still Run Out of Cash',
      categorySlug: 'finance-entrepreneurs',
      category: CATEGORY_MAP['finance-entrepreneurs'].name,
      teaser: 'Why hardware distribution demands ruthless cash-conversion discipline.',
      connectionBridge: 'D2C Hardware → Finance',
      connectionExplanation:
        'Moving from online direct orders to regional electrical dealers stretches receivables and inventory capital sharply.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-link-03-11',
      targetArticleId: 'ref-11-competitive-strategy',
      title: 'Data Before Hype: How Asian Paints Built a Forecasting Moat Decades Before AI',
      categorySlug: 'competitive-strategy',
      category: CATEGORY_MAP['competitive-strategy'].name,
      teaser: 'Serving thousands of Indian neighbourhood dealers beats ad spend over decades.',
      connectionBridge: 'Distribution → Strategy',
      connectionExplanation:
        'Illustrates the next stage Atomberg faces once rival brands match BLDC motor efficiency.',
      connectionType: 'case-study',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-razor-blade-hardware',
      title: 'When Hardware Savings Aren’t Visible: Why Energy-Efficient Products Often Stall',
      categorySlug: 'consumer-psychology',
      category: CATEGORY_MAP['consumer-psychology'].name,
      teaser: 'Present bias makes buyers overvalue today’s price tag over three years of savings.',
      connectionBridge: 'Unit Economics → Psychology',
      connectionExplanation:
        'Examines why upfront price anxiety often slows rational payback products like BLDC fans or solar inverters.',
      connectionType: 'contrarian',
      readingTimeMinutes: 3,
      region: 'Global',
    },
    {
      id: 'rh-razor-dealer-incentives',
      title: 'Push vs Pull: Why Local Dealers Decide Who Wins Indian Appliance Retail',
      categorySlug: 'sales-funnels',
      category: CATEGORY_MAP['sales-funnels'].name,
      teaser: 'The economics of retailer shelf space and counter-salesperson recommendations.',
      connectionBridge: 'D2C → Channel Sales',
      connectionExplanation:
        'Customer demand alone rarely holds general trade shelves if dealer margin per unit lags legacy rivals.',
      connectionType: 'direct',
      readingTimeMinutes: 3,
      region: 'India',
    },
  ],
  'ref-04-marketing-campaigns': [
    {
      id: 'rh-ikea-effect-value',
      title: 'The IKEA Effect: Why People Value Things They Helped Assemble',
      categorySlug: 'consumer-psychology',
      category: CATEGORY_MAP['consumer-psychology'].name,
      teaser: 'Effort is not always friction — sometimes participation creates attachment.',
      connectionBridge: 'Rituals → Psychology',
      connectionExplanation:
        'Both Guinness’s wait and flat-pack assembly invert the assumption that removing every second of effort creates value.',
      connectionType: 'research',
      readingTimeMinutes: 3,
      region: 'International',
    },
    {
      id: 'rh-operational-transparency',
      title: 'Operational Transparency: Why Watching Chefs Cook Makes Dinner Feel Tastier',
      categorySlug: 'operations-supply-chain',
      category: CATEGORY_MAP['operations-supply-chain'].name,
      teaser: 'Harvard Business School experiments on showing behind-the-scenes work to customers.',
      connectionBridge: 'Campaigns → Operations',
      connectionExplanation:
        'Making visible effort legible boosts perceived quality, turning service wait times into trust builders.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 3,
      region: 'International',
    },
    {
      id: 'rh-link-04-07',
      targetArticleId: 'ref-07-business-failures',
      title: 'Why $1.75 Billion Could Not Buy a New Viewing Habit',
      categorySlug: 'business-failures',
      category: CATEGORY_MAP['business-failures'].name,
      teaser: 'When story framing fails to fix a core product-behaviour mismatch.',
      connectionBridge: 'Reframing → Limits',
      connectionExplanation:
        'A contrarian check: marketing rituals work only when the underlying product genuinely rewards patience.',
      connectionType: 'contrarian',
      readingTimeMinutes: 4,
      region: 'International',
    },
  ],
  'ref-05-pricing-revenue': [
    {
      id: 'rh-link-05-08',
      targetArticleId: 'ref-08-finance-entrepreneurs',
      title: 'How Profitable Growing Businesses Still Run Out of Cash',
      categorySlug: 'finance-entrepreneurs',
      category: CATEGORY_MAP['finance-entrepreneurs'].name,
      teaser: 'How upfront membership cash reverses the cash conversion cycle.',
      connectionBridge: 'Pricing → Finance',
      connectionExplanation:
        'Prepaid annual fees let Costco and Amazon Prime collect capital months before delivering variable services.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-duolingo-retention-loops',
      title: 'Duolingo & Habit Loops: Converting Free Curiosity Into Annual Subscriptions',
      categorySlug: 'sales-funnels',
      category: CATEGORY_MAP['sales-funnels'].name,
      teaser: 'How streaks and gentle friction turn occasional learners into paying retainers.',
      connectionBridge: 'Memberships → Growth',
      connectionExplanation:
        'Connects Costco’s physical renewal lock-in to digital habit-based subscription retention.',
      connectionType: 'case-study',
      readingTimeMinutes: 4,
      region: 'International',
    },
    {
      id: 'rh-zero-price-effect',
      title: 'The Zero-Price Effect: Why “Free” Is Psychologically Different From “One Rupee”',
      categorySlug: 'consumer-psychology',
      category: CATEGORY_MAP['consumer-psychology'].name,
      teaser: 'Shampaner, Mazar & Ariely’s classic finding on irrational preference for zero.',
      connectionBridge: 'Pricing → Research',
      connectionExplanation:
        'Explains why bundled perks inside a membership often feel more valuable than equivalent cash discounts.',
      connectionType: 'research',
      readingTimeMinutes: 3,
      region: 'International',
    },
    {
      id: 'rh-dmart-edlp-india',
      title: 'Avenue Supermarts (DMart): Winning Indian Retail Without Charging a Membership Fee',
      categorySlug: 'competitive-strategy',
      category: CATEGORY_MAP['competitive-strategy'].name,
      teaser: 'Owning real estate and fast vendor payment cycles instead of annual dues.',
      connectionBridge: 'Warehouse Club → India Strategy',
      connectionExplanation:
        'A sharp Indian counterpoint proving everyday low pricing can work without membership gating.',
      connectionType: 'contrarian',
      readingTimeMinutes: 4,
      region: 'India',
    },
  ],
  'ref-06-sales-funnels': [
    {
      id: 'rh-ltv-cohort-fallacy',
      title: 'The Blended LTV Fallacy: Why Average Customer Value Hides Cash-Burning Cohorts',
      categorySlug: 'finance-entrepreneurs',
      category: CATEGORY_MAP['finance-entrepreneurs'].name,
      teaser: 'How mixing organic fans with coupon hunters masks broken paid acquisition.',
      connectionBridge: 'Growth → Finance',
      connectionExplanation:
        'Connects directly to the CAC jump scenario — disaggregating cohort payback prevents overspending.',
      connectionType: 'direct',
      readingTimeMinutes: 3,
      region: 'Global',
    },
    {
      id: 'rh-link-06-16',
      targetArticleId: 'ref-16-consulting-problem-solving',
      title: 'Separating Volume From Mix: The First Question to Ask When Revenue Flattens',
      categorySlug: 'consulting-problem-solving',
      category: CATEGORY_MAP['consulting-problem-solving'].name,
      teaser: 'Diagnose whether a growth stall came from fewer buyers, smaller orders, or slower repeats.',
      connectionBridge: 'Funnel → Problem-Solving',
      connectionExplanation:
        'Uses MECE decomposition to pinpoint which exact retention or acquisition lever actually moved.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 3,
      region: 'Global',
    },
    {
      id: 'rh-link-06-05',
      targetArticleId: 'ref-05-pricing-revenue',
      title: 'Why Costco Makes Most of Its Operating Profit Before You Pick Up a Single Box',
      categorySlug: 'pricing-revenue',
      category: CATEGORY_MAP['pricing-revenue'].name,
      teaser: 'Escape paid-ad auctions by anchoring business value in recurring loyalty.',
      connectionBridge: 'CAC → Pricing',
      connectionExplanation:
        'High retention transforms marketing auctions from a cost center into a compounding moat.',
      connectionType: 'case-study',
      readingTimeMinutes: 3,
      region: 'International',
    },
    {
      id: 'rh-discount-reference-price',
      title: 'The Reference-Price Hangover: How Flash Sales Quietly Lower Willingness to Pay',
      categorySlug: 'consumer-psychology',
      category: CATEGORY_MAP['consumer-psychology'].name,
      teaser: 'Frequent coupons reset the mental price anchor inside your best customers’ heads.',
      connectionBridge: 'Retention → Psychology',
      connectionExplanation:
        'Explains why discounting rescues this quarter’s volume while damaging future full-price conversion.',
      connectionType: 'contrarian',
      readingTimeMinutes: 3,
      region: 'Global',
    },
  ],
  'ref-07-business-failures': [
    {
      id: 'rh-link-07-12',
      targetArticleId: 'ref-12-technology-ai',
      title: 'When Marginal Content Cost Drops to Zero, Distribution and Taste Become the Scarce Asset',
      categorySlug: 'technology-ai',
      category: CATEGORY_MAP['technology-ai'].name,
      teaser: 'Expensive studio polish cannot outrun algorithmic discovery loops.',
      connectionBridge: 'Failure → Tech Economics',
      connectionExplanation:
        'Shows how structural distribution shifts undercut Quibi’s assumption that prestige quality alone earns mobile habits.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 4,
      region: 'Global',
    },
    {
      id: 'rh-link-07-04',
      targetArticleId: 'ref-04-marketing-campaigns',
      title: 'Turning a Product Flaw Into a Ritual: Guinness and the Two-Part Pour',
      categorySlug: 'marketing-campaigns',
      category: CATEGORY_MAP['marketing-campaigns'].name,
      teaser: 'Why framing amplifies authentic product habits — never missing ones.',
      connectionBridge: 'Product Fit → Marketing',
      connectionExplanation:
        'Contrasts successfully reframing genuine friction with trying to advertise away a weak mobile habit.',
      connectionType: 'contrarian',
      readingTimeMinutes: 3,
      region: 'International',
    },
    {
      id: 'rh-sunk-cost-escalation',
      title: 'Escalation of Commitment: Why Smart Executives Double Down on Failing Launches',
      categorySlug: 'negotiation-leadership',
      category: CATEGORY_MAP['negotiation-leadership'].name,
      teaser: 'How public promises and massive upfront budgets trap boards in bad decisions.',
      connectionBridge: 'Failure → Leadership',
      connectionExplanation:
        'Examines the organisational incentives that keep leaders funding products after early usage signals stall.',
      connectionType: 'research',
      readingTimeMinutes: 3,
      region: 'Global',
    },
  ],
  'ref-08-finance-entrepreneurs': [
    {
      id: 'rh-link-08-11',
      targetArticleId: 'ref-11-competitive-strategy',
      title: 'Data Before Hype: How Asian Paints Built a Forecasting Moat Decades Before AI',
      categorySlug: 'competitive-strategy',
      category: CATEGORY_MAP['competitive-strategy'].name,
      teaser: 'Faster replenishment trims dead inventory days for both factory and dealer.',
      connectionBridge: 'Working Capital → Strategy',
      connectionExplanation:
        'Direct dealer forecasting physically shrinks Days Inventory Outstanding across the entire value chain.',
      connectionType: 'case-study',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-link-08-13',
      targetArticleId: 'ref-13-negotiation-leadership',
      title: 'Why Splitting the Difference Usually Rewards Whoever Lied About Their Anchor First',
      categorySlug: 'negotiation-leadership',
      category: CATEGORY_MAP['negotiation-leadership'].name,
      teaser: 'Trading payment days and exclusivity often beats arguing over unit price.',
      connectionBridge: 'Cash Cycle → Negotiation',
      connectionExplanation:
        'Extending vendor payables by 15 days is a negotiation variable that unlocks non-dilutive working capital.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 2,
      region: 'International',
    },
    {
      id: 'rh-link-08-05',
      targetArticleId: 'ref-05-pricing-revenue',
      title: 'Why Costco Makes Most of Its Operating Profit Before You Pick Up a Single Box',
      categorySlug: 'pricing-revenue',
      category: CATEGORY_MAP['pricing-revenue'].name,
      teaser: 'Negative working capital turns rapid store expansion into a self-funding engine.',
      connectionBridge: 'Finance → Business Models',
      connectionExplanation:
        'A textbook demonstration of collecting from customers before supplier invoices come due.',
      connectionType: 'direct',
      readingTimeMinutes: 3,
      region: 'International',
    },
  ],
  'ref-09-operations-supply-chain': [
    {
      id: 'rh-bullwhip-effect',
      title: 'The Bullwhip Effect: How Small Demand Hiccups Become Massive Factory Whiplash',
      categorySlug: 'consulting-problem-solving',
      category: CATEGORY_MAP['consulting-problem-solving'].name,
      teaser: 'Why delayed ordering signals trigger alternating stockouts and bloated warehouses.',
      connectionBridge: 'Supply Chain → Systems Thinking',
      connectionExplanation:
        'Explains the operational failure mode that Amul’s twice-daily feedback and product buffering avoid.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 4,
      region: 'Global',
    },
    {
      id: 'rh-link-09-11',
      targetArticleId: 'ref-11-competitive-strategy',
      title: 'Data Before Hype: How Asian Paints Built a Forecasting Moat Decades Before AI',
      categorySlug: 'competitive-strategy',
      category: CATEGORY_MAP['competitive-strategy'].name,
      teaser: 'Another Indian titan whose brand power rests on invisible logistics cadence.',
      connectionBridge: 'Dairy → Paints Logistics',
      connectionExplanation:
        'Shows how direct ground-level supply networks compound into nearly unbeatable domestic moats.',
      connectionType: 'case-study',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-link-09-15',
      targetArticleId: 'ref-15-current-developments',
      title: 'Dark Stores Grow Up: Why Ten-Minute Delivery Is Quietly Competing With Departmental Retail',
      categorySlug: 'current-developments',
      category: CATEGORY_MAP['current-developments'].name,
      teaser: 'Compact urban fulfilment trades warehouse depth for proximity and speed.',
      connectionBridge: 'Cold Chain → Quick Commerce',
      connectionExplanation:
        'Modern urban dark stores grapple with the exact same spoilage and shelf-turn constraints at hyperlocal scale.',
      connectionType: 'direct',
      readingTimeMinutes: 3,
      region: 'India',
    },
  ],
  'ref-10-economics-real-world': [
    {
      id: 'rh-left-digit-effect',
      title: 'Charm Pricing & The Left-Digit Effect: Why ₹99 Still Outperforms ₹100',
      categorySlug: 'consumer-psychology',
      category: CATEGORY_MAP['consumer-psychology'].name,
      teaser: 'Empirical price-ending research on why brains truncate digits faster than they calculate.',
      connectionBridge: 'Inflation → Psychology',
      connectionExplanation:
        'The perceptual mechanism explaining why crossing round thresholds triggers sudden sticker shock.',
      connectionType: 'research',
      readingTimeMinutes: 3,
      region: 'Global',
    },
    {
      id: 'rh-link-10-01',
      targetArticleId: 'ref-01-brand-strategy',
      title: 'Selling Memory Instead of Mango: How Paper Boat Reframed a Commodity Beverage',
      categorySlug: 'brand-strategy',
      category: CATEGORY_MAP['brand-strategy'].name,
      teaser: 'Strong positioning buys breathing room when raw-material costs climb.',
      connectionBridge: 'Economics → Brand Equity',
      connectionExplanation:
        'Brands with distinct meaning can pass inflation through transparently more often than commodity rivals.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 5,
      region: 'India',
    },
    {
      id: 'rh-giffen-veblen-goods',
      title: 'When Higher Prices Boost Demand: Veblen Goods and Luxury Scarcity',
      categorySlug: 'pricing-revenue',
      category: CATEGORY_MAP['pricing-revenue'].name,
      teaser: 'Why heritage luxury houses raise prices during downturns instead of running sales.',
      connectionBridge: 'Shrinkflation → Luxury',
      connectionExplanation:
        'A contrarian reversal of everyday FMCG inflation defense.',
      connectionType: 'contrarian',
      readingTimeMinutes: 3,
      region: 'International',
    },
  ],
  'ref-11-competitive-strategy': [
    {
      id: 'rh-link-11-09',
      targetArticleId: 'ref-09-operations-supply-chain',
      title: 'The Cold-Chain Ledger: Why Amul’s Real Moat Is Not Its Advertising Mascot',
      categorySlug: 'operations-supply-chain',
      category: CATEGORY_MAP['operations-supply-chain'].name,
      teaser: 'Building supply infrastructure nobody else has the patience to copy.',
      connectionBridge: 'Strategy → Operations',
      connectionExplanation:
        'Pairs two classic Indian case studies proving logistics cadence beats pure brand advertising.',
      connectionType: 'direct',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-link-11-12',
      targetArticleId: 'ref-12-technology-ai',
      title: 'When Marginal Content Cost Drops to Zero, Distribution and Taste Become the Scarce Asset',
      categorySlug: 'technology-ai',
      category: CATEGORY_MAP['technology-ai'].name,
      teaser: 'Why proprietary ground-truth data matters more than generic AI models.',
      connectionBridge: 'Forecasting → AI Moats',
      connectionExplanation:
        'Asian Paints’ pincode tinting history mirrors the proprietary dataset defensibility AI companies now seek.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 4,
      region: 'Global',
    },
    {
      id: 'rh-counter-positioning-helmer',
      title: 'Counter-Positioning: Why Incumbents Often Refuse to Copy a Winning Challenger',
      categorySlug: 'business-failures',
      category: CATEGORY_MAP['business-failures'].name,
      teaser: 'Sometimes the strongest moat is a business model that hurts the leader to imitate.',
      connectionBridge: 'Moats → Disruption',
      connectionExplanation:
        'Explains how direct-to-dealer or online-first entrants exploit legacy channel conflicts.',
      connectionType: 'research',
      readingTimeMinutes: 4,
      region: 'Global',
    },
  ],
  'ref-12-technology-ai': [
    {
      id: 'rh-jevons-paradox-ai',
      title: 'Jevons Paradox: Why Cheaper Software & AI Often Increases Total Spending',
      categorySlug: 'economics-real-world',
      category: CATEGORY_MAP['economics-real-world'].name,
      teaser: 'When unit costs collapse, demand for adjacent human judgment frequently surges.',
      connectionBridge: 'AI Costs → Economics',
      connectionExplanation:
        'Challenges the assumption that dropping production cost always shrinks an industry’s total revenue pool.',
      connectionType: 'contrarian',
      readingTimeMinutes: 3,
      region: 'Global',
    },
    {
      id: 'rh-link-12-01',
      targetArticleId: 'ref-01-brand-strategy',
      title: 'Selling Memory Instead of Mango: How Paper Boat Reframed a Commodity Beverage',
      categorySlug: 'brand-strategy',
      category: CATEGORY_MAP['brand-strategy'].name,
      teaser: 'When product creation gets easier, distinctive brand taste carries higher weight.',
      connectionBridge: 'AI → Brand Taste',
      connectionExplanation:
        'Connects collapsing marginal content costs back to why curation and shelf identity endure.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 5,
      region: 'India',
    },
    {
      id: 'rh-link-12-07',
      targetArticleId: 'ref-07-business-failures',
      title: 'Why $1.75 Billion Could Not Buy a New Viewing Habit',
      categorySlug: 'business-failures',
      category: CATEGORY_MAP['business-failures'].name,
      teaser: 'Distribution loops beat brute-force production budgets every cycle.',
      connectionBridge: 'Tech → Consumer Habits',
      connectionExplanation:
        'Illustrates the peril of spending heavily on production while neglecting organic sharing.',
      connectionType: 'case-study',
      readingTimeMinutes: 4,
      region: 'International',
    },
  ],
  'ref-13-negotiation-leadership': [
    {
      id: 'rh-batna-power-asymmetry',
      title: 'BATNA & Quiet Leverage: Why the Best Deal Moves Happen Outside the Meeting Room',
      categorySlug: 'competitive-strategy',
      category: CATEGORY_MAP['competitive-strategy'].name,
      teaser: 'Your real power is never your rhetoric — it is the credibility of walking away.',
      connectionBridge: 'Negotiation → Strategy',
      connectionExplanation:
        'Turns anchor awareness into structural preparation before sitting across the table.',
      connectionType: 'direct',
      readingTimeMinutes: 3,
      region: 'Global',
    },
    {
      id: 'rh-link-13-02',
      targetArticleId: 'ref-02-consumer-psychology',
      title: 'The Quiet Tyranny of Defaults: Why Opt-Out Design Shapes Revenue More Than Persuasion',
      categorySlug: 'consumer-psychology',
      category: CATEGORY_MAP['consumer-psychology'].name,
      teaser: 'Whoever drafts the starting term sheet silently shapes the negotiation window.',
      connectionBridge: 'Negotiation → Psychology',
      connectionExplanation:
        'Anchoring and defaults both exploit human reliance on the first credible reference point presented.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 4,
      region: 'International',
    },
    {
      id: 'rh-link-13-08',
      targetArticleId: 'ref-08-finance-entrepreneurs',
      title: 'How Profitable Growing Businesses Still Run Out of Cash',
      categorySlug: 'finance-entrepreneurs',
      category: CATEGORY_MAP['finance-entrepreneurs'].name,
      teaser: 'Use multi-variable bargaining to trade price for faster invoice settlement.',
      connectionBridge: 'Deal Terms → Finance',
      connectionExplanation:
        'Shows the exact financial payoff of trading small fee concessions for upfront cash terms.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 4,
      region: 'India',
    },
  ],
  'ref-14-research-experiments': [
    {
      id: 'rh-link-14-02',
      targetArticleId: 'ref-02-consumer-psychology',
      title: 'The Quiet Tyranny of Defaults: Why Opt-Out Design Shapes Revenue More Than Persuasion',
      categorySlug: 'consumer-psychology',
      category: CATEGORY_MAP['consumer-psychology'].name,
      teaser: 'If too many options paralyse novices, smart defaults act as a gentle guide.',
      connectionBridge: 'Research → Choice Design',
      connectionExplanation:
        'Pairs two pillar papers on how menu architecture alters real-world choices.',
      connectionType: 'direct',
      readingTimeMinutes: 4,
      region: 'International',
    },
    {
      id: 'rh-replication-crisis-business',
      title: 'Why Business Leaders Should Read Failed Replications, Not Just TED Talks',
      categorySlug: 'consulting-problem-solving',
      category: CATEGORY_MAP['consulting-problem-solving'].name,
      teaser: 'Separating robust effects from flashy one-off lab headlines before risking budgets.',
      connectionBridge: 'Experiments → Critical Thinking',
      connectionExplanation:
        'Explands on why the jam study’s meta-analysis matters as much as its original finding.',
      connectionType: 'contrarian',
      readingTimeMinutes: 3,
      region: 'Global',
    },
    {
      id: 'rh-aldi-trader-joes-sku',
      title: 'The Power of Fewer SKUs: How Aldi & Trader Joe’s Turned Narrow Shelves Into Higher Margins',
      categorySlug: 'operations-supply-chain',
      category: CATEGORY_MAP['operations-supply-chain'].name,
      teaser: 'Applying choice curation directly to grocery buying power and labour speed.',
      connectionBridge: 'Choice Overload → Retail Ops',
      connectionExplanation:
        'Connects shelf curation psychology to dramatic supplier volume and inventory advantages.',
      connectionType: 'case-study',
      readingTimeMinutes: 4,
      region: 'International',
    },
  ],
  'ref-15-current-developments': [
    {
      id: 'rh-unit-economics-dark-store',
      title: 'Inside the Dark-Store P&L: Basket Value, Rider Density, and Advertising Revenue',
      categorySlug: 'finance-entrepreneurs',
      category: CATEGORY_MAP['finance-entrepreneurs'].name,
      teaser: 'Why retail media ads often carry the margin gap in ten-minute delivery.',
      connectionBridge: 'Quick Commerce → Finance',
      connectionExplanation:
        'Breaks down the hypothetical contribution math deciding whether non-food SKUs pay back rent.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-link-15-09',
      targetArticleId: 'ref-09-operations-supply-chain',
      title: 'The Cold-Chain Ledger: Why Amul’s Real Moat Is Not Its Advertising Mascot',
      categorySlug: 'operations-supply-chain',
      category: CATEGORY_MAP['operations-supply-chain'].name,
      teaser: 'Freshness, daily frequency, and urban replenishment at scale.',
      connectionBridge: 'Dark Stores → Indian Logistics',
      connectionExplanation:
        'Draws a parallel between legacy dairy cold chains and modern micro-fulfilment networks.',
      connectionType: 'direct',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-impulse-buying-speed',
      title: 'Speed as a Trigger: How Ten-Minute Delivery Quietly Reshapes Impulse Spending',
      categorySlug: 'consumer-psychology',
      category: CATEGORY_MAP['consumer-psychology'].name,
      teaser: 'Collapsing the cooling-off delay removes the brain’s natural purchase brake.',
      connectionBridge: 'Retail → Psychology',
      connectionExplanation:
        'Explores how fulfilment speed interacts with emotional buying and higher-ticket impulse categories.',
      connectionType: 'cross-disciplinary',
      readingTimeMinutes: 3,
      region: 'India',
    },
  ],
  'ref-16-consulting-problem-solving': [
    {
      id: 'rh-link-16-06',
      targetArticleId: 'ref-06-sales-funnels',
      title: 'The Paid-Ad Treadmill: Why High CAC Usually Signals a Retention Leak, Not Weak Creative',
      categorySlug: 'sales-funnels',
      category: CATEGORY_MAP['sales-funnels'].name,
      teaser: 'Watch decomposition diagnose whether rising costs stem from acquisition or repeat rate.',
      connectionBridge: 'Diagnostics → Growth',
      connectionExplanation:
        'Applies volume-versus-mix splitting directly to an Indian D2C brand’s CAC crisis.',
      connectionType: 'case-study',
      readingTimeMinutes: 4,
      region: 'India',
    },
    {
      id: 'rh-simpsons-paradox-business',
      title: 'Simpson’s Paradox: When Every Segment Improves Yet Your Company Average Drops',
      categorySlug: 'research-experiments',
      category: CATEGORY_MAP['research-experiments'].name,
      teaser: 'The statistical trap behind blended dashboards that fool executives.',
      connectionBridge: 'Decomposition → Statistics',
      connectionExplanation:
        'Demonstrates mathematically why disaggregating averages protects against disastrous strategic calls.',
      connectionType: 'research',
      readingTimeMinutes: 3,
      region: 'Global',
    },
    {
      id: 'rh-goodharts-law-kpis',
      title: 'Goodhart’s Law: When a Diagnostic Metric Becomes a Dangerous Management Target',
      categorySlug: 'negotiation-leadership',
      category: CATEGORY_MAP['negotiation-leadership'].name,
      teaser: 'Why tying bonuses blindly to AOV or conversions encourages teams to game the number.',
      connectionBridge: 'Metrics → Leadership',
      connectionExplanation:
        'A contrarian guardrail on relying strictly on decomposed KPIs without checking incentives.',
      connectionType: 'contrarian',
      readingTimeMinutes: 3,
      region: 'Global',
    },
  ],
};

/**
 * Generates diverse fallback cross-disciplinary connections strictly from the
 * existing article pool (used when offline or for freshly generated editions
 * before AI enrichment returns).
 */
export function buildLocalRabbitHoleLinks(
  source: Article,
  pool: Article[],
  maxLinks = 4
): RabbitHoleLink[] {
  const curated = CURATED_RABBIT_HOLE_MAP[source.id];
  if (curated && curated.length >= 3) {
    return curated.slice(0, maxLinks);
  }
  if (source.rabbitHole && source.rabbitHole.length >= 3) {
    return source.rabbitHole.slice(0, maxLinks);
  }

  const usedCategories = new Set<CategorySlug>([source.categorySlug]);
  const candidates = pool.filter((a) => a.id !== source.id);
  const picks: RabbitHoleLink[] = [];

  const sourceShort = CATEGORY_MAP[source.categorySlug]?.shortName || source.category;

  // First pass: prefer distinct categories for genuine cross-disciplinary discovery
  const types: RabbitHoleLink['connectionType'][] = [
    'cross-disciplinary',
    'case-study',
    'contrarian',
    'research',
  ];

  for (const cand of candidates) {
    if (picks.length >= maxLinks) break;
    if (usedCategories.has(cand.categorySlug)) continue;
    usedCategories.add(cand.categorySlug);
    const targetShort = CATEGORY_MAP[cand.categorySlug]?.shortName || cand.category;
    picks.push({
      id: `local-rh-${source.id}-${cand.id}`.slice(0, 120),
      targetArticleId: cand.id,
      title: cand.title,
      categorySlug: cand.categorySlug,
      category: cand.category,
      teaser: cand.subtitle || cand.finalInsight,
      connectionBridge: `${sourceShort} → ${targetShort}`,
      connectionExplanation: `Explores how ${targetShort.toLowerCase()} pressures interact with the decisions examined in this piece.`,
      connectionType: types[picks.length % types.length],
      readingTimeMinutes: cand.readingTimeMinutes,
      region: cand.region,
    });
  }

  return picks;
}
