import type { PlanId, TopicKind } from "./types";

export interface TopicDef {
  id: string;
  name: string;
  kind: TopicKind;
  symbol: string | null;
  unit: string | null;
  currency: "INR" | "USD" | null;
  sector: string | null;
  description: string;
  keywords: string[];
  patterns?: string[];
}

export const catalog: TopicDef[] = [
  {
    id: "gold",
    name: "Gold",
    kind: "commodity",
    symbol: "GC=F",
    unit: "$/oz",
    currency: "USD",
    sector: "Precious metals",
    description: "COMEX gold futures. Tracks global bullion prices, MCX rates and gold-related news.",
    keywords: [
      "gold price",
      "gold prices",
      "gold rate",
      "gold rates",
      "gold",
      "bullion",
      "xau",
      "comex gold",
      "gold futures",
      "mcx gold",
      "sovereign gold bond",
      "gold etf",
    ],
  },
  {
    id: "silver",
    name: "Silver",
    kind: "commodity",
    symbol: "SI=F",
    unit: "$/oz",
    currency: "USD",
    sector: "Precious metals",
    description: "COMEX silver futures. Industrial and investment demand driven.",
    keywords: ["silver price", "silver prices", "silver rate", "silver rates", "silver", "xag", "mcx silver", "silver futures"],
  },
  {
    id: "crude-oil",
    name: "Crude Oil",
    kind: "commodity",
    symbol: "CL=F",
    unit: "$/bbl",
    currency: "USD",
    sector: "Energy",
    description: "WTI crude futures. A key input cost for autos, paints and the broader economy.",
    keywords: ["crude oil", "crude", "brent", "wti", "opec", "oil prices", "oil price"],
  },
  {
    id: "nifty-50",
    name: "Nifty 50",
    kind: "index",
    symbol: "^NSEI",
    unit: "pts",
    currency: "INR",
    sector: "Index",
    description: "Benchmark index of India's 50 largest listed companies.",
    keywords: ["nifty", "nifty 50", "nifty50"],
  },
  {
    id: "bank-nifty",
    name: "Bank Nifty",
    kind: "index",
    symbol: "^NSEBANK",
    unit: "pts",
    currency: "INR",
    sector: "Index",
    description: "Banking sector benchmark index.",
    keywords: ["bank nifty", "banknifty", "nifty bank"],
  },
  {
    id: "sensex",
    name: "Sensex",
    kind: "index",
    symbol: "^BSESN",
    unit: "pts",
    currency: "INR",
    sector: "Index",
    description: "BSE's benchmark index of 30 large companies.",
    keywords: ["sensex", "bse sensex"],
  },
  {
    id: "rbi-policy",
    name: "RBI & Rates",
    kind: "macro",
    symbol: null,
    unit: null,
    currency: null,
    sector: "Policy",
    description: "RBI repo rate decisions, monetary policy and liquidity cues.",
    keywords: ["rbi", "repo rate", "monetary policy", "mpc", "interest rate", "rate cut", "rate hike", "reserve bank"],
  },
  {
    id: "inflation",
    name: "Inflation",
    kind: "macro",
    symbol: null,
    unit: null,
    currency: null,
    sector: "Macro",
    description: "CPI and WPI inflation prints and what they mean for rates and markets.",
    keywords: ["inflation", "cpi", "wpi", "consumer price index", "wholesale price index"],
  },
  {
    id: "rupee",
    name: "Rupee",
    kind: "macro",
    symbol: "USDINR=X",
    unit: "₹/$",
    currency: "INR",
    sector: "Currency",
    description: "US Dollar / Indian Rupee exchange rate.",
    keywords: ["rupee", "inr", "usd/inr", "dollar index"],
  },
  {
    id: "reliance",
    name: "Reliance Industries",
    kind: "stock",
    symbol: "RELIANCE.NS",
    unit: "₹",
    currency: "INR",
    sector: "Energy",
    description: "Reliance Industries — energy, retail and telecom conglomerate.",
    keywords: ["reliance", "reliance industries", "jio"],
    patterns: ["reliance industries", "reliance", "jio"],
  },
  {
    id: "ongc",
    name: "ONGC",
    kind: "stock",
    symbol: "ONGC.NS",
    unit: "₹",
    currency: "INR",
    sector: "Energy",
    description: "Oil and Natural Gas Corporation — upstream oil producer.",
    keywords: ["ongc", "oil and natural gas"],
    patterns: ["ongc", "oil and natural gas corporation", "oil and natural gas"],
  },
  {
    id: "tcs",
    name: "TCS",
    kind: "stock",
    symbol: "TCS.NS",
    unit: "₹",
    currency: "INR",
    sector: "IT services",
    description: "Tata Consultancy Services — India's largest IT services exporter.",
    keywords: ["tcs", "tata consultancy"],
    patterns: ["tcs", "tata consultancy"],
  },
  {
    id: "infosys",
    name: "Infosys",
    kind: "stock",
    symbol: "INFY.NS",
    unit: "₹",
    currency: "INR",
    sector: "IT services",
    description: "Infosys — IT services exporter sensitive to rupee and US demand.",
    keywords: ["infosys", "infy"],
    patterns: ["infosys", "infy"],
  },
  {
    id: "hdfcbank",
    name: "HDFC Bank",
    kind: "stock",
    symbol: "HDFCBANK.NS",
    unit: "₹",
    currency: "INR",
    sector: "Banking",
    description: "India's largest private bank by assets.",
    keywords: ["hdfc bank"],
    patterns: ["hdfc bank"],
  },
  {
    id: "icicibank",
    name: "ICICI Bank",
    kind: "stock",
    symbol: "ICICIBANK.NS",
    unit: "₹",
    currency: "INR",
    sector: "Banking",
    description: "ICICI Bank — private sector lender.",
    keywords: ["icici bank", "icici"],
    patterns: ["icici bank", "icici"],
  },
  {
    id: "sbin",
    name: "State Bank of India",
    kind: "stock",
    symbol: "SBIN.NS",
    unit: "₹",
    currency: "INR",
    sector: "Banking",
    description: "State Bank of India — largest public sector bank.",
    keywords: ["state bank of india", "sbi"],
    patterns: ["state bank of india", "sbin", "sbi"],
  },
  {
    id: "itc",
    name: "ITC",
    kind: "stock",
    symbol: "ITC.NS",
    unit: "₹",
    currency: "INR",
    sector: "FMCG",
    description: "ITC — diversified FMCG, hotels and paperboards major.",
    keywords: ["itc"],
    patterns: ["itc"],
  },
  {
    id: "larsen",
    name: "Larsen & Toubro",
    kind: "stock",
    symbol: "LT.NS",
    unit: "₹",
    currency: "INR",
    sector: "Infrastructure",
    description: "Larsen & Toubro — engineering and construction major.",
    keywords: ["larsen", "l&t", "larsen & toubro", "larsen and toubro"],
    patterns: ["larsen", "l&t", "l and t"],
  },
  {
    id: "titan",
    name: "Titan Company",
    kind: "stock",
    symbol: "TITAN.NS",
    unit: "₹",
    currency: "INR",
    sector: "Jewellery & retail",
    description: "Titan — watches and jewellery retailer. Sensitive to gold prices.",
    keywords: ["titan", "titan company"],
    patterns: ["titan company", "titan"],
  },
  {
    id: "kalyan",
    name: "Kalyan Jewellers",
    kind: "stock",
    symbol: "KALYANKJIL.NS",
    unit: "₹",
    currency: "INR",
    sector: "Jewellery & retail",
    description: "Kalyan Jewellers — jewellery retailer. Margins move with gold prices.",
    keywords: ["kalyan jewellers", "kalyan"],
    patterns: ["kalyan jewellers", "kalyan"],
  },
  {
    id: "maruti",
    name: "Maruti Suzuki",
    kind: "stock",
    symbol: "MARUTI.NS",
    unit: "₹",
    currency: "INR",
    sector: "Automobiles",
    description: "Maruti Suzuki — India's largest passenger vehicle maker.",
    keywords: ["maruti", "maruti suzuki"],
    patterns: ["maruti suzuki", "maruti"],
  },
  {
    id: "asianpaint",
    name: "Asian Paints",
    kind: "stock",
    symbol: "ASIANPAINT.NS",
    unit: "₹",
    currency: "INR",
    sector: "Building materials",
    description: "Asian Paints — decorative paints leader; crude derivatives are a key input.",
    keywords: ["asian paints", "asian paint"],
    patterns: ["asian paints", "asian paint"],
  },
];

export const topicById = new Map(catalog.map((topic) => [topic.id, topic]));

export const STOCK_IDS = catalog.filter((t) => t.kind === "stock").map((t) => t.id);
export const TRADABLE_IDS = catalog.filter((t) => t.symbol).map((t) => t.id);

export function topicsByKind(): Record<TopicKind, TopicDef[]> {
  return {
    commodity: catalog.filter((t) => t.kind === "commodity"),
    index: catalog.filter((t) => t.kind === "index"),
    macro: catalog.filter((t) => t.kind === "macro"),
    stock: catalog.filter((t) => t.kind === "stock"),
  };
}

export function topicName(id: string): string {
  return topicById.get(id)?.name ?? id;
}

export interface PlanFeatures {
  id: PlanId;
  name: string;
  priceInr: number;
  tagline: string;
  maxTopics: number;
  maxHoldings: number;
  maxKeywords: number;
  delaySec: number;
  push: boolean;
  email: boolean;
  highlights: string[];
}

export const PLANS: Record<PlanId, PlanFeatures> = {
  free: {
    id: "free",
    name: "Starter",
    priceInr: 0,
    tagline: "Feel the pulse, 15 minutes behind",
    maxTopics: 3,
    maxHoldings: 0,
    maxKeywords: 0,
    delaySec: 900,
    push: false,
    email: false,
    highlights: [
      "3 watchlist topics",
      "In-app alerts on your watchlist",
      "15-minute alert delay",
      "Impact score & direction on every alert",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceInr: 299,
    tagline: "Real-time alerts that reach you first",
    maxTopics: 30,
    maxHoldings: 10,
    maxKeywords: 2,
    delaySec: 0,
    push: true,
    email: true,
    highlights: [
      "30 watchlist topics",
      "Real-time alerts — zero delay",
      "Browser push + email + in-app",
      "Holdings tracker with impact on your stocks (up to 10)",
      "Full action briefs & affected-assets map",
      "2 custom keyword alerts",
    ],
  },
  elite: {
    id: "elite",
    name: "Elite",
    priceInr: 799,
    tagline: "For serious portfolios and power users",
    maxTopics: 200,
    maxHoldings: 100,
    maxKeywords: 10,
    delaySec: 0,
    push: true,
    email: true,
    highlights: [
      "Everything in Pro",
      "Up to 100 holdings with portfolio impact view",
      "10 custom keyword alerts",
      "Priority delivery & daily portfolio digest",
      "Early access to new signal engines",
    ],
  },
};

export const PAID_PLANS: PlanId[] = ["pro", "elite"];

export const planRank: Record<PlanId, number> = { free: 0, pro: 1, elite: 2 };

export function isPaidPlan(plan: PlanId): boolean {
  return plan !== "free";
}

export function planFor(plan: string): PlanFeatures {
  return PLANS[(plan as PlanId) in PLANS ? (plan as PlanId) : "free"];
}
