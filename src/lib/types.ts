export type PlanId = "free" | "pro" | "elite";
export type ImpactLevel = "low" | "medium" | "high";
export type Direction = "bullish" | "bearish" | "neutral";
export type TopicKind = "commodity" | "index" | "stock" | "macro";

export type EventType =
  | "commodity_surge"
  | "commodity_drop"
  | "rate_hike"
  | "rate_cut"
  | "rate_hold"
  | "inflation_hot"
  | "inflation_cool"
  | "rupee_weak"
  | "rupee_strong"
  | "earnings_beat"
  | "earnings_miss"
  | "upgrade"
  | "downgrade"
  | "geopolitical"
  | "regulation"
  | "general";

export interface AffectedAsset {
  topicId: string;
  direction: Direction;
  strength: ImpactLevel;
  reason: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  timezone: string;
  plan: PlanId;
  effectivePlan: PlanId;
  planStatus: string;
  planRenewsAt: number | null;
  trialEndsAt: number | null;
  trialing: boolean;
  notifyPush: boolean;
  notifyEmail: boolean;
  notifyInapp: boolean;
  minImpact: ImpactLevel;
  onboarded: boolean;
  createdAt: number;
}

export interface AlertDto {
  id: string;
  title: string;
  body: string;
  action: string;
  topicId: string;
  topicName: string;
  topicKind: TopicKind;
  direction: Direction;
  impactScore: number;
  impactLevel: ImpactLevel;
  affected: AffectedAsset[];
  eventType: EventType;
  createdAt: number;
  readAt: number | null;
  news: {
    source: string;
    url: string;
    publishedAt: number;
    summary: string;
  };
}

export interface QuoteDto {
  topicId: string;
  symbol: string;
  name: string;
  price: number;
  prevClose: number;
  changePct: number;
  currency: string;
  unit: string;
  sparkline: number[];
  source: string;
  updatedAt: number;
}

export interface TopicDto {
  id: string;
  name: string;
  kind: TopicKind;
  symbol: string | null;
  unit: string | null;
  sector: string | null;
  description: string;
  watched?: boolean;
  quote?: QuoteDto | null;
}
