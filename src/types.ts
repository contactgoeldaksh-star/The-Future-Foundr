export type ArticleFormat = 'FEATURE' | 'INSIGHT' | 'DISCOVERY';
export type ArticleRegion = 'India' | 'International' | 'Global';

export type CategorySlug =
  | 'brand-strategy'
  | 'consumer-psychology'
  | 'd2c-startups'
  | 'marketing-campaigns'
  | 'pricing-revenue'
  | 'sales-funnels'
  | 'business-failures'
  | 'finance-entrepreneurs'
  | 'operations-supply-chain'
  | 'economics-real-world'
  | 'competitive-strategy'
  | 'technology-ai'
  | 'negotiation-leadership'
  | 'research-experiments'
  | 'current-developments'
  | 'consulting-problem-solving';

export type RabbitHoleConnectionType =
  | 'direct'
  | 'cross-disciplinary'
  | 'case-study'
  | 'contrarian'
  | 'research';

export interface RabbitHoleLink {
  id: string;
  targetArticleId?: string;
  title: string;
  categorySlug: CategorySlug;
  category: string;
  teaser: string;
  connectionBridge: string;
  connectionExplanation: string;
  connectionType: RabbitHoleConnectionType;
  readingTimeMinutes: number;
  region: ArticleRegion;
}

export interface ExplorationTrailStep {
  article: Article;
  scrollY: number;
  bridgeLabel?: string;
}

export interface CategoryMeta {
  slug: CategorySlug;
  number: string;
  name: string;
  shortName: string;
  capability:
    | 'Marketing Intelligence'
    | 'Entrepreneurial Intelligence'
    | 'Strategic Intelligence'
    | 'Intellectual Curiosity'
    | 'Commercial Awareness';
  description: string;
}

export interface SourceLink {
  title: string;
  url: string;
}

export interface ArticleSection {
  heading: string;
  body: string;
}

export interface CaseOption {
  id: string;
  label: string;
  approach: string;
  tradeOffs: string;
  secondOrderEffect: string;
}

export interface CaseSimulation {
  prompt: string;
  context: string;
  options: CaseOption[];
  editorialVerdict: string;
}

export interface Article {
  id: string;
  categorySlug: CategorySlug;
  category: string;
  format: ArticleFormat;
  region: ArticleRegion;
  title: string;
  subtitle: string;
  readingTimeMinutes: number;
  subjectCompany?: string;
  keyConnections: string[];
  topics?: string[];
  concepts?: string[];
  industries?: string[];
  companies?: string[];
  relatedArticleIds?: string[];
  rabbitHole?: RabbitHoleLink[];
  sections: ArticleSection[];
  limitations?: string;
  finalInsight: string;
  kairosApplication?: string;
  caseSimulation?: CaseSimulation;
  sources: SourceLink[];
  evidenceNote?: string;
  imageUrl?: string;
  imageCaption?: string;
  editionDate: string;
  isSample: boolean;
}

export interface Edition {
  editionId: string;
  editionNumber: number;
  dateKey: string;
  displayDate: string;
  headline: string;
  editorIntro: string;
  closingThought: string;
  closingQuestion: string;
  isSample: boolean;
  articleCount: number;
  articles: Article[];
  createdBy?: string;
  createdAt?: unknown;
}

export interface BookmarkRecord {
  articleId: string;
  userId: string;
  title: string;
  subtitle: string;
  category: string;
  format: ArticleFormat;
  region: ArticleRegion;
  readingTimeMinutes: number;
  editionDate: string;
  isSample: boolean;
  articlePayload: Article;
  savedAt?: unknown;
}
