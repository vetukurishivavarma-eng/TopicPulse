import { topicById, topicName } from "./catalog";
import type { AffectedAsset, Direction, EventType, ImpactLevel } from "./types";

export const EVENT_LABELS: Record<EventType, string> = {
  commodity_surge: "Commodity spike",
  commodity_drop: "Commodity drop",
  rate_hike: "Rate hike",
  rate_cut: "Rate cut",
  rate_hold: "Policy on hold",
  inflation_hot: "Inflation running hot",
  inflation_cool: "Inflation cooling",
  rupee_weak: "Rupee weakening",
  rupee_strong: "Rupee strengthening",
  earnings_beat: "Earnings beat",
  earnings_miss: "Earnings miss",
  upgrade: "Brokerage upgrade",
  downgrade: "Brokerage downgrade",
  geopolitical: "Geopolitical risk",
  regulation: "Regulatory action",
  general: "Market update",
};

export interface Detection {
  event: EventType;
  eventSign: 1 | 0 | -1;
  cueSign: 1 | 0 | -1;
  assets: string[];
  stocks: string[];
  titleAssets: string[];
  titleStocks: string[];
  titleTopics: string[];
  topics: string[];
  pct: number | null;
  score: number;
  level: ImpactLevel;
  commoditySignal: boolean;
}

export interface NewsIntelligence extends Detection {
  direction: Direction;
  affected: AffectedAsset[];
  primaryTopics: string[];
}

export interface AlertDraft {
  topicId: string;
  title: string;
  body: string;
  action: string;
  direction: Direction;
  impactScore: number;
  impactLevel: ImpactLevel;
  affected: AffectedAsset[];
  eventType: EventType;
}

const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const boundary = (phrase: string) => new RegExp(`(?<![a-z0-9])${escapeRe(phrase.toLowerCase())}(?![a-z0-9])`);

const UP_STRONG = [
  "record high",
  "all-time high",
  "all time high",
  "lifetime high",
  "surges",
  "surged",
  "surge",
  "soars",
  "soared",
  "soar",
  "skyrockets",
  "skyrocketed",
  "spikes",
  "spiked",
  "spike",
  "shoots up",
  "shot up",
  "zooms",
  "zoomed",
  "explodes",
  "exploded",
];

const UP = [
  "rises",
  "rose",
  "rise",
  "gains",
  "gained",
  "gain",
  "jumps",
  "jumped",
  "jump",
  "climbs",
  "climbed",
  "climb",
  "rallies",
  "rallied",
  "rally",
  "advances",
  "advanced",
  "advance",
  "rebounds",
  "rebounded",
  "rebound",
  "higher",
  "up",
  "firm",
  "firms",
  "firmed",
  "strengthens",
  "strengthened",
  "appreciates",
  "appreciated",
  "recovers",
  "recovered",
  "improves",
  "improved",
  "hits",
  "tops",
];

const DOWN_STRONG = [
  "record low",
  "all-time low",
  "all time low",
  "lifetime low",
  "fresh low",
  "plunges",
  "plunged",
  "plunge",
  "crashes",
  "crashed",
  "crash",
  "tumbles",
  "tumbled",
  "tumble",
  "slumps",
  "slumped",
  "slump",
  "collapses",
  "collapsed",
  "collapse",
  "nosedives",
  "nosedived",
  "freefall",
  "meltdown",
];

const DOWN = [
  "falls",
  "fell",
  "fall",
  "drops",
  "dropped",
  "drop",
  "declines",
  "declined",
  "decline",
  "slides",
  "slid",
  "slide",
  "slips",
  "slipped",
  "slip",
  "dips",
  "dipped",
  "dip",
  "lower",
  "weakens",
  "weakened",
  "weaker",
  "sheds",
  "shed",
  "retreats",
  "retreated",
  "drags",
  "drag",
];

interface Cue {
  re: RegExp;
  dir: 1 | -1;
  strong: boolean;
}

const CUES: Cue[] = [
  ...UP_STRONG.map((p) => ({ re: boundary(p), dir: 1 as const, strong: true })),
  ...UP.map((p) => ({ re: boundary(p), dir: 1 as const, strong: false })),
  ...DOWN_STRONG.map((p) => ({ re: boundary(p), dir: -1 as const, strong: true })),
  ...DOWN.map((p) => ({ re: boundary(p), dir: -1 as const, strong: false })),
];

const TOPIC_MATCHERS: Array<{ id: string; regexes: RegExp[] }> = [];
for (const topic of topicById.values()) {
  const phrases = Array.from(new Set([...(topic.keywords ?? []), ...(topic.patterns ?? [])]));
  TOPIC_MATCHERS.push({ id: topic.id, regexes: phrases.map(boundary) });
}

const ASSET_IDS = new Set(["gold", "silver", "crude-oil"]);
const STOCK_ID_SET = new Set(Array.from(topicById.values()).filter((t) => t.kind === "stock").map((t) => t.id));

export function matchTopics(rawText: string): string[] {
  const text = rawText.toLowerCase();
  const matched: string[] = [];
  for (const matcher of TOPIC_MATCHERS) {
    if (matcher.regexes.some((re) => re.test(text))) matched.push(matcher.id);
  }
  return matched;
}

interface CueResult {
  sign: 1 | 0 | -1;
  strongCount: number;
  normalCount: number;
  hasRecord: boolean;
}

export function analyzeCues(rawText: string): CueResult {
  const text = rawText.toLowerCase();
  let upStrong = 0;
  let upNormal = 0;
  let downStrong = 0;
  let downNormal = 0;
  for (const cue of CUES) {
    if (!cue.re.test(text)) continue;
    if (cue.dir === 1) {
      if (cue.strong) upStrong += 1;
      else upNormal += 1;
    } else if (cue.strong) {
      downStrong += 1;
    } else {
      downNormal += 1;
    }
  }
  const upWeight = upStrong * 2 + upNormal;
  const downWeight = downStrong * 2 + downNormal;
  let sign: 1 | 0 | -1 = 0;
  if (upWeight > downWeight) sign = 1;
  else if (downWeight > upWeight) sign = -1;
  return {
    sign,
    strongCount: Math.min(3, upStrong + downStrong),
    normalCount: Math.min(4, upNormal + downNormal),
    hasRecord: /record (high|low)|all[- ]time (high|low)|fresh low|lifetime (high|low)/.test(text),
  };
}

const RE_RATE_CONTEXT = /\b(rbi|reserve bank|monetary policy|mpc|repo rate|repo|fomc|federal reserve|fed|central bank|interest rates?|policy rate)\b/;
const RE_RATE_CUT =
  /\b(rate[- ]cut|cuts? (the )?(repo |policy |interest )?rates?|cut (the )?(repo |policy |interest )?rates?|reduce[sd]? (the )?(repo |policy |interest )?rates?|lower(?:s|ed)? (the )?(repo |policy |interest )?rates?|dovish|easing cycle|eases? policy)\b/;
const RE_RATE_HIKE =
  /\b(rate[- ]hike|hike[sd]? (the )?(repo |policy |interest )?rates?|raise[sd]? (the )?(repo |policy |interest )?rates?|increase[sd]? (the )?(repo |policy |interest )?rates?|higher (interest|policy) rates|hawkish|tightening)\b/;
const RE_RATE_HOLD = /\b(holds?|keeps?|maintains?|leaves?|pause[sd]?|unchanged|status quo)\b/;

const RE_INFLATION = /\b(inflation|cpi|wpi|consumer price index|wholesale price index)\b/;
const RE_INFLATION_HOT =
  /\b(rises?|rose|jumps?|jumped|accelerat\w*|hot|hotter|high|higher|surges?|surged|climbs?|climbed|sticky|quickens?|above (the )?(rbi'?s? )?(target|estimate|comfort|band))\b/;
const RE_INFLATION_COOL =
  /\b(eases?|eased|falls?|fell|cools?|cooled|drops?|dropped|slows?|slowed|declines?|declined|below (the )?(target|estimate|band)|softens?|moderates?)\b/;

const RE_RUPEE = /\b(rupee|inr)\b/;
const RE_RUPEE_WEAK =
  /\b(record low|fresh low|all-time low|slips?|slid|slides?|falls?|fell|weakens?|weakened|weaker|depreciat\w*|tumbles?|tumbled|drops?|dropped|declines?|declined|hits? (a )?(fresh |record )?low)\b/;
const RE_RUPEE_STRONG =
  /\b(strengthens?|strengthened|appreciat\w*|rises?|rose|gains?|gained|rebounds?|rebounded|firms?|firmed|higher)\b/;

const RE_EARNINGS_CONTEXT = /\b(q[1-4]|quarter|quarterly|results?|earnings|net profit|profit|revenue|pat|ebitda|margin|topline|bottomline)\b/;
const RE_EARNINGS_BEAT =
  /\b(beats?|beat estimates|tops? (estimates?|expectations?)|surpass\w*|above (estimates?|expectations?)|ahead of (estimates?|expectations?)|record profit|profit (rises?|jumps?|surges?|climbs?|up|grows?|grew)|net profit (up|rises?|jumps?|surges?)|revenue (up|rises?|jumps?|grows?)|strong (results?|quarter|earnings|growth)|stellar (results?|quarter))\b/;
const RE_EARNINGS_MISS =
  /\b(misses?|missed|below (estimates?|expectations?)|lags? (estimates?|expectations?)|profit (falls?|drops?|slides?|declines?|slumps?)|net loss|loss widens?|weak (results?|quarter|earnings)|disappointing|narrows? loss)\b/;

const RE_UPGRADE =
  /\b(upgrade[sd]?|raises? (the )?(price )?target|hikes? (the )?(price )?target|initiates? (coverage )?(with )?(a )?(buy|outperform|overweight)|buy rating|outperform\w*|overweight)\b/;
const RE_DOWNGRADE =
  /\b(downgrade[sd]?|cuts? (the )?(price )?target|reduces? (the )?(price )?target|sell rating|underperform\w*|underweight)\b/;

const RE_GEOPOLITICAL =
  /\b(war|wars|missiles?|air ?strikes?|attacks?|attacked|sanctions?|geopolitical|tensions?|conflict|hostilities|ceasefire|invasion|military|tariffs?)\b/;

const RE_REGULATION =
  /\b(sebi|regulator\w*|regulation|regulatory|bans?|banned|probes?|raided|raid|tax(es|ed|ation)?|duty|cess|gst|penalt\w*|fines?|fined|lawsuit|investigation|nclt|insolvency|antitrust|customs)\b/;

interface EventClassification {
  event: EventType;
  sign: 1 | 0 | -1;
  explicit: boolean;
}

function classifyEvent(text: string, cue: CueResult, stocks: string[], assets: string[]): EventClassification {
  if (RE_RATE_CONTEXT.test(text)) {
    if (RE_RATE_CUT.test(text)) return { event: "rate_cut", sign: 1, explicit: true };
    if (RE_RATE_HIKE.test(text)) return { event: "rate_hike", sign: -1, explicit: true };
    if (RE_RATE_HOLD.test(text)) return { event: "rate_hold", sign: 0, explicit: true };
  }

  if (RE_INFLATION.test(text)) {
    const hot = RE_INFLATION_HOT.test(text);
    const cool = RE_INFLATION_COOL.test(text);
    if (hot && !cool) return { event: "inflation_hot", sign: -1, explicit: true };
    if (cool && !hot) return { event: "inflation_cool", sign: 1, explicit: true };
  }

  if (RE_RUPEE.test(text)) {
    const weak = (text.match(RE_RUPEE_WEAK) ?? []).length;
    const strong = (text.match(RE_RUPEE_STRONG) ?? []).length + (cue.sign === 1 ? 1 : 0);
    if (weak > strong) return { event: "rupee_weak", sign: -1, explicit: true };
    if (strong > weak && /(rupee|inr)/.test(text)) return { event: "rupee_strong", sign: 1, explicit: true };
  }

  if (stocks.length > 0 && RE_EARNINGS_CONTEXT.test(text)) {
    const miss = RE_EARNINGS_MISS.test(text);
    const beat = RE_EARNINGS_BEAT.test(text);
    if (miss && !beat) return { event: "earnings_miss", sign: -1, explicit: true };
    if (beat && !miss) return { event: "earnings_beat", sign: 1, explicit: true };
  }

  if (stocks.length > 0) {
    if (RE_DOWNGRADE.test(text)) return { event: "downgrade", sign: -1, explicit: true };
    if (RE_UPGRADE.test(text)) return { event: "upgrade", sign: 1, explicit: true };
  }

  if (RE_GEOPOLITICAL.test(text)) return { event: "geopolitical", sign: -1, explicit: true };

  if (RE_REGULATION.test(text)) return { event: "regulation", sign: cue.sign === 0 ? -1 : cue.sign, explicit: true };

  if (cue.sign !== 0 && assets.length > 0) {
    return { event: cue.sign > 0 ? "commodity_surge" : "commodity_drop", sign: cue.sign, explicit: false };
  }

  return { event: "general", sign: cue.sign, explicit: false };
}

function extractPct(text: string): number | null {
  const match = text.match(/(\d{1,3}(?:\.\d+)?)\s?(?:%|per cent|percent)/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value <= 100 ? value : null;
}

function extractBps(text: string): number | null {
  const match = text.match(/(\d{1,3})\s?(?:bps|basis points?)/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value <= 200 ? value : null;
}

const EVENT_BASE: Record<EventType, number> = {
  commodity_surge: 42,
  commodity_drop: 42,
  rate_hike: 55,
  rate_cut: 55,
  rate_hold: 40,
  inflation_hot: 45,
  inflation_cool: 45,
  rupee_weak: 45,
  rupee_strong: 45,
  earnings_beat: 48,
  earnings_miss: 48,
  upgrade: 44,
  downgrade: 44,
  geopolitical: 55,
  regulation: 42,
  general: 28,
};

function levelFor(score: number): ImpactLevel {
  if (score >= 62) return "high";
  if (score >= 38) return "medium";
  return "low";
}

function signToDirection(sign: number): Direction {
  if (sign > 0) return "bullish";
  if (sign < 0) return "bearish";
  return "neutral";
}

export function detectNews(title: string, summary = ""): Detection {
  const fullText = `${title} ${summary}`;
  const text = fullText.toLowerCase();
  const cue = analyzeCues(fullText);

  const topics = matchTopics(fullText);
  const titleTopics = matchTopics(title);
  const stocks = topics.filter((id) => STOCK_ID_SET.has(id));
  const assets = topics.filter((id) => ASSET_IDS.has(id));
  const titleStocks = titleTopics.filter((id) => STOCK_ID_SET.has(id));
  const titleAssets = titleTopics.filter((id) => ASSET_IDS.has(id));

  const classified = classifyEvent(text, cue, stocks, assets);
  const pct = extractPct(text);
  const bps = extractBps(text);

  let score = EVENT_BASE[classified.event];
  score += cue.strongCount * 9;
  score += cue.normalCount * 4;
  if (pct !== null) score += Math.min(18, pct * 2);
  if (bps !== null) score += Math.min(12, Math.round(bps / 4));
  if (cue.hasRecord) score += 6;
  if (classified.explicit && (classified.event === "earnings_beat" || classified.event === "earnings_miss")) score += 8;
  if (titleStocks.length > 0) score += 6;
  else if (stocks.length > 0) score += 3;
  if (titleAssets.length > 0) score += 4;
  else if (titleTopics.length > 0) score += 4;
  score = Math.max(12, Math.min(98, Math.round(score)));

  return {
    event: classified.event,
    eventSign: classified.sign,
    cueSign: cue.sign,
    assets,
    stocks,
    titleAssets,
    titleStocks,
    titleTopics,
    topics,
    pct,
    score,
    level: levelFor(score),
    commoditySignal: titleAssets.length > 0 && cue.sign !== 0,
  };
}

const STRENGTH_RANK: Record<ImpactLevel, number> = { low: 1, medium: 2, high: 3 };

function addImpact(
  map: Map<string, AffectedAsset>,
  topicId: string,
  direction: Direction,
  strength: ImpactLevel,
  reason: string,
): void {
  if (!topicById.has(topicId)) return;
  const existing = map.get(topicId);
  if (!existing) {
    map.set(topicId, { topicId, direction, strength, reason });
    return;
  }
  if (existing.direction !== direction) return;
  if (STRENGTH_RANK[strength] > STRENGTH_RANK[existing.strength]) {
    map.set(topicId, { topicId, direction, strength, reason });
  }
}

function stockNames(ids: string[]): string {
  return ids.map((id) => topicName(id)).join(", ");
}

function applyCommodity(map: Map<string, AffectedAsset>, assetId: string, sign: number): void {
  const up = sign > 0;
  if (assetId === "gold") {
    addImpact(map, "gold", up ? "bullish" : "bearish", "medium", up ? "Gold is moving higher — direct exposure benefits" : "Gold is moving lower — direct exposure weakens");
    addImpact(map, "titan", up ? "bearish" : "bullish", up ? "medium" : "low", up ? "Costlier gold can pressure jewellery margins" : "Softer gold prices ease input costs for jewellers");
    addImpact(map, "kalyan", up ? "bearish" : "bullish", up ? "medium" : "low", up ? "Higher gold cost may squeeze jewellery margins" : "Lower gold cost offers margin relief to jewellers");
  } else if (assetId === "silver") {
    addImpact(map, "silver", up ? "bullish" : "bearish", "medium", up ? "Silver is moving higher — direct exposure benefits" : "Silver is moving lower — direct exposure weakens");
  } else if (assetId === "crude-oil") {
    addImpact(map, "crude-oil", up ? "bullish" : "bearish", "medium", up ? "Crude is moving higher — direct exposure benefits" : "Crude is moving lower — direct exposure weakens");
    addImpact(map, "ongc", up ? "bullish" : "bearish", "medium", up ? "Higher crude realisations benefit upstream producers" : "Lower crude realisations weigh on upstream producers");
    addImpact(map, "asianpaint", up ? "bearish" : "bullish", "medium", up ? "Costlier crude derivatives pressure input costs" : "Cheaper crude derivatives ease input costs");
    addImpact(map, "maruti", up ? "bearish" : "bullish", "low", up ? "Fuel and input costs may dent auto demand" : "Lower fuel costs support auto demand");
  }
}

function buildAffectedMap(det: Detection, text: string): Map<string, AffectedAsset> {
  const map = new Map<string, AffectedAsset>();
  const sign = det.eventSign;
  const up = sign > 0;

  switch (det.event) {
    case "commodity_surge":
    case "commodity_drop": {
      for (const asset of det.assets) applyCommodity(map, asset, sign);
      break;
    }
    case "rate_cut": {
      addImpact(map, "rbi-policy", "bullish", "medium", "Rate cuts support growth and liquidity");
      addImpact(map, "gold", "bullish", "medium", "Lower real rates reduce the opportunity cost of holding gold");
      addImpact(map, "hdfcbank", "bearish", "low", "Lower lending rates can compress net interest margins");
      addImpact(map, "icicibank", "bearish", "low", "Lower lending rates can compress net interest margins");
      addImpact(map, "sbin", "bearish", "low", "Lower lending rates can compress net interest margins");
      addImpact(map, "maruti", "bullish", "medium", "Cheaper credit supports auto demand");
      addImpact(map, "nifty-50", "bullish", "medium", "Rate cuts are supportive for equity valuations");
      addImpact(map, "bank-nifty", "bearish", "low", "Bank Nifty can lag as NIM expectations soften");
      break;
    }
    case "rate_hike": {
      addImpact(map, "rbi-policy", "bearish", "medium", "Rate hikes tighten liquidity and weigh on valuations");
      addImpact(map, "hdfcbank", "bullish", "medium", "Higher rates can expand net interest margins");
      addImpact(map, "icicibank", "bullish", "medium", "Higher rates can expand net interest margins");
      addImpact(map, "sbin", "bullish", "medium", "Higher rates can expand net interest margins");
      addImpact(map, "gold", "bearish", "medium", "Higher real rates raise the opportunity cost of holding gold");
      addImpact(map, "maruti", "bearish", "medium", "Costlier credit may dampen auto demand");
      addImpact(map, "nifty-50", "bearish", "medium", "Tighter policy weighs on equity valuations");
      addImpact(map, "bank-nifty", "bullish", "medium", "Banks benefit from wider lending spreads");
      break;
    }
    case "rate_hold": {
      addImpact(map, "rbi-policy", det.cueSign === 0 ? "neutral" : signToDirection(det.cueSign), "medium", "Policy on hold — no immediate repricing trigger");
      addImpact(map, "nifty-50", det.cueSign === 0 ? "neutral" : signToDirection(det.cueSign), "low", "Policy on hold keeps the market tone steady");
      break;
    }
    case "inflation_hot": {
      addImpact(map, "inflation", "bearish", "medium", "Sticky inflation can delay rate cuts and squeeze household budgets");
      addImpact(map, "gold", "bullish", "low", "Inflation-hedge demand supports gold");
      addImpact(map, "hdfcbank", "bearish", "low", "Rate uncertainty can pressure bank valuations");
      addImpact(map, "icicibank", "bearish", "low", "Rate uncertainty can pressure bank valuations");
      addImpact(map, "sbin", "bearish", "low", "Rate uncertainty can pressure bank valuations");
      addImpact(map, "nifty-50", "bearish", "low", "Rate-cut hopes may get pushed out");
      break;
    }
    case "inflation_cool": {
      addImpact(map, "inflation", "bullish", "medium", "Cooling inflation improves the odds of rate cuts");
      addImpact(map, "nifty-50", "bullish", "low", "Softer inflation supports risk appetite");
      addImpact(map, "hdfcbank", "bullish", "low", "Improving rate outlook supports banks");
      addImpact(map, "maruti", "bullish", "low", "Softer inflation supports consumption and auto demand");
      break;
    }
    case "rupee_weak": {
      addImpact(map, "rupee", "bearish", "medium", "A weaker rupee raises import costs and pressures the currency");
      addImpact(map, "tcs", "bullish", "medium", "Exporters earn in dollars — weaker rupee boosts realisations");
      addImpact(map, "infosys", "bullish", "medium", "Exporters earn in dollars — weaker rupee boosts realisations");
      addImpact(map, "maruti", "bearish", "low", "Imported components get costlier");
      addImpact(map, "gold", "bullish", "low", "A weaker rupee lifts domestic gold prices");
      break;
    }
    case "rupee_strong": {
      addImpact(map, "rupee", "bullish", "medium", "A stronger rupee lowers import costs and supports the currency");
      addImpact(map, "tcs", "bearish", "low", "Exporter realisations may soften");
      addImpact(map, "infosys", "bearish", "low", "Exporter realisations may soften");
      addImpact(map, "maruti", "bullish", "low", "Cheaper imports ease input costs");
      addImpact(map, "gold", "bearish", "low", "A stronger rupee can soften domestic gold prices");
      break;
    }
    case "earnings_beat": {
      for (const stock of det.stocks) {
        addImpact(map, stock, "bullish", "high", "Quarterly results beat estimates — earnings momentum improves");
      }
      break;
    }
    case "earnings_miss": {
      for (const stock of det.stocks) {
        addImpact(map, stock, "bearish", "high", "Quarterly results missed estimates — downgrade risk rises");
      }
      break;
    }
    case "upgrade": {
      for (const stock of det.stocks) addImpact(map, stock, "bullish", "medium", "Brokerage upgrade lifts sentiment");
      break;
    }
    case "downgrade": {
      for (const stock of det.stocks) addImpact(map, stock, "bearish", "medium", "Brokerage downgrade weighs on sentiment");
      break;
    }
    case "geopolitical": {
      addImpact(map, "gold", "bullish", "medium", "Safe-haven demand rises during geopolitical stress");
      addImpact(map, "nifty-50", "bearish", "medium", "Risk-off sentiment can pressure equities");
      addImpact(map, "crude-oil", "bullish", "low", "Supply-risk premium can lift crude");
      break;
    }
    case "regulation": {
      for (const stock of det.stocks) {
        addImpact(map, stock, "bearish", "medium", "Regulatory action adds uncertainty to earnings");
      }
      const isGoldDuty = /(duty|tax|cess|customs|import)/.test(text) && det.assets.includes("gold");
      if (isGoldDuty) {
        addImpact(map, "gold", "bearish", "medium", "Higher import duty raises landed cost and can weigh on demand");
        addImpact(map, "titan", "bearish", "medium", "Higher gold costs and duty can pressure jewellery demand");
        addImpact(map, "kalyan", "bearish", "medium", "Higher gold costs and duty can pressure jewellery demand");
      }
      for (const asset of det.assets) {
        if (asset === "gold" && isGoldDuty) continue;
        addImpact(map, asset, "bearish", "low", "Regulatory risk adds uncertainty to the commodity");
      }
      if (det.stocks.length === 0 && !isGoldDuty) {
        addImpact(map, "nifty-50", "bearish", "low", "Policy uncertainty can weigh on sentiment");
      }
      break;
    }
    default: {
      const subjects = Array.from(new Set([...det.stocks, ...det.assets, ...det.titleTopics, ...det.topics]));
      const dir = signToDirection(det.cueSign);
      for (const id of subjects) {
        const kind = topicById.get(id)?.kind;
        if (!kind) continue;
        const strength: ImpactLevel = det.cueSign !== 0 ? "medium" : "low";
        const reason =
          det.cueSign > 0
            ? "Positive news flow supports sentiment"
            : det.cueSign < 0
              ? "Negative news flow weighs on sentiment"
              : "No clear directional cue — context only";
        addImpact(map, id, dir, strength, reason);
      }
      break;
    }
  }

  if (det.event !== "commodity_surge" && det.event !== "commodity_drop" && det.commoditySignal) {
    for (const asset of det.titleAssets) applyCommodity(map, asset, det.cueSign);
  }

  return map;
}

function generatedSummary(det: Detection): string {
  const asset = det.assets[0];
  const name = asset ? topicName(asset) : "The market";
  switch (det.event) {
    case "commodity_surge":
      return `${name} moved sharply higher in the latest report.`;
    case "commodity_drop":
      return `${name} moved sharply lower in the latest report.`;
    case "rate_cut":
      return "The central bank signalled or delivered lower policy rates.";
    case "rate_hike":
      return "The central bank signalled or delivered higher policy rates.";
    case "rate_hold":
      return "The central bank kept policy rates unchanged.";
    case "inflation_hot":
      return "The inflation reading came in hotter than expected.";
    case "inflation_cool":
      return "The inflation reading came in softer than expected.";
    case "rupee_weak":
      return "The rupee weakened against the dollar.";
    case "rupee_strong":
      return "The rupee strengthened against the dollar.";
    case "earnings_beat":
      return `${stockNames(det.stocks) || "The company"} reported results ahead of estimates.`;
    case "earnings_miss":
      return `${stockNames(det.stocks) || "The company"} reported results below estimates.`;
    case "upgrade":
      return `${stockNames(det.stocks) || "The stock"} received a positive rating action.`;
    case "downgrade":
      return `${stockNames(det.stocks) || "The stock"} received a negative rating action.`;
    case "geopolitical":
      return "Geopolitical tensions are driving a risk-off move across markets.";
    case "regulation":
      return "A regulatory or policy action affects this theme.";
    default:
      return det.cueSign > 0
        ? "News flow around this theme is positive."
        : det.cueSign < 0
          ? "News flow around this theme is negative."
          : "There is a fresh update around this theme.";
  }
}

export function actionFor(event: EventType, topicId: string, sign: number, affected: AffectedAsset[]): string {
  const names = affected.map((a) => topicName(a.topicId));
  const stockList = names.slice(0, 4).join(", ") || "the affected names";
  if (event === "commodity_surge" || event === "commodity_drop") {
    const up = sign > 0;
    if (topicId === "gold" || topicId === "silver") {
      const metal = topicName(topicId);
      return up
        ? `${metal} is moving sharply higher. Avoid chasing the spike — review position sizing on ETFs/SGBs and consider a trailing stop. Jewellery stocks such as Titan and Kalyan may face margin pressure from costlier inventory; watch for dips rather than panic-selling.`
        : `${metal} is cooling off. Long-term holders can use dips to accumulate in tranches, but wait for stabilisation before adding aggressively. Softer bullion costs can ease inventory pressure on jewellery retailers like Titan and Kalyan.`;
    }
    return up
      ? "Costlier crude is a margin headwind for paints (Asian Paints) and a tailwind for upstream producers (ONGC), while it can pressure auto demand (Maruti). Prefer companies with pricing power and consider an energy hedge if you hold downstream names."
      : "Cheaper crude is a tailwind for paints (Asian Paints) and autos (Maruti) but pressures upstream producers (ONGC). Watch whether the fall is demand-led before adding to cyclicals.";
  }
  switch (event) {
    case "rate_cut":
      return "Lower rates are typically supportive for rate-sensitive equities and gold, while banks may see near-term NIM pressure. Review exposure to autos and gold, and avoid leveraging into the first pop.";
    case "rate_hike":
      return "Higher rates tighten liquidity: banks can benefit on NIMs while autos and gold may face pressure. Trim leveraged positions in rate-sensitive names and keep stop-losses updated.";
    case "rate_hold":
      return "Policy is on hold — no immediate repricing trigger. Use the commentary on inflation and liquidity for direction, and avoid large fresh bets ahead of the next policy meeting.";
    case "inflation_hot":
      return "Sticky inflation can delay rate cuts and weigh on rate-sensitive stocks. Gold tends to act as a hedge — consider trimming high-P/E rate-sensitive exposure and review your gold allocation.";
    case "inflation_cool":
      return "Cooling inflation improves the odds of rate cuts — supportive for autos, banks and equities broadly. Gold may lose some momentum, so rebalance rather than chase.";
    case "rupee_weak":
      return "A weaker rupee is a tailwind for IT exporters (TCS, Infosys) and a mild headwind for auto importers (Maruti). If you hold IT stocks, this supports earnings — consider partial profit-taking if the move is sharp.";
    case "rupee_strong":
      return "A stronger rupee helps importers like Maruti but trims exporter realisations for TCS and Infosys. Avoid over-reacting to a single day's move; watch the RBI's intervention stance.";
    case "earnings_beat":
      return `The earnings beat raises the floor for ${stockList}. If you hold these names, check whether the move already prices in the beat and use trailing stop-losses instead of chasing the gap-up.`;
    case "earnings_miss":
      return `An earnings miss raises downgrade risk for ${stockList}. Reassess the thesis and position size if you hold these names, and avoid averaging down before management clarifies guidance.`;
    case "upgrade":
      return `A positive rating action supports sentiment for ${stockList}, but upgrades alone rarely change fundamentals. Use dips rather than chasing gaps, and trail stop-losses on existing holdings.`;
    case "downgrade":
      return `A negative rating action weighs on ${stockList}. Review position sizing if you hold these names and wait for earnings evidence before adding.`;
    case "geopolitical":
      return "Risk-off moves can lift gold and pressure equities, while crude may spike on supply risk. Avoid panic-selling; keep hedges (gold or cash) and review concentration in high-beta names.";
    case "regulation":
      return "Regulatory intervention adds uncertainty. Re-read the specific rule before acting, reduce position size in directly affected names, and wait for clarity before adding.";
    default:
      if (sign > 0) return "Sentiment is positive for this theme. Confirm with price action and volumes before acting, and trail stop-losses on existing holdings rather than chasing the move.";
      if (sign < 0) return "Sentiment is negative for this theme. Avoid catching a falling knife before the trend stabilises, review stop-losses, and reduce size if the position is concentrated.";
      return "No strong directional signal yet. Treat this as context rather than a trade trigger and wait for confirmation.";
  }
}

const FOREIGN_CB = /\bfed\b|federal reserve|\bfomc\b|powell|\becb\b|european central bank|\bboj\b|bank of japan|\bboe\b|bank of england/;
const DOMESTIC_CB = /\brbi\b|reserve bank of india|monetary policy committee/;

export function analyzeNews(title: string, summary = ""): NewsIntelligence {
  const cleanTitle = title.replace(/\s+/g, " ").trim();
  const cleanSummary = summary.replace(/\s+/g, " ").trim();
  const det = detectNews(cleanTitle, cleanSummary);
  const fullText = `${cleanTitle} ${cleanSummary}`.toLowerCase();
  const isForeignRate = det.event.startsWith("rate_") && FOREIGN_CB.test(fullText) && !DOMESTIC_CB.test(fullText);
  const affectedMap = buildAffectedMap(det, fullText);
  if (isForeignRate) affectedMap.delete("rbi-policy");
  const affected = Array.from(affectedMap.values());

  const ordered: string[] = [];
  const push = (id: string) => {
    if (topicById.has(id) && !ordered.includes(id)) ordered.push(id);
  };
  const isRate = det.event.startsWith("rate_");
  const isInflation = det.event.startsWith("inflation_");
  const isRupee = det.event.startsWith("rupee_");

  if (isRate) {
    [isForeignRate ? "gold" : "rbi-policy", ...det.titleStocks, ...det.titleAssets, ...det.stocks, ...det.assets].forEach(push);
  } else if (isInflation) {
    ["inflation", ...det.titleStocks, ...det.titleAssets, ...det.stocks, ...det.assets].forEach(push);
  } else if (isRupee) {
    ["rupee", ...det.titleStocks, ...det.titleAssets, ...det.stocks, ...det.assets].forEach(push);
  } else if (det.event === "earnings_beat" || det.event === "earnings_miss" || det.event === "upgrade" || det.event === "downgrade") {
    [...det.titleStocks, ...det.stocks, ...det.titleAssets, ...det.assets].forEach(push);
  } else if (det.event === "commodity_surge" || det.event === "commodity_drop") {
    [...det.titleAssets, ...det.titleStocks, ...det.assets, ...det.stocks].forEach(push);
  } else if (det.event === "geopolitical") {
    [...det.titleAssets, ...det.titleStocks, "gold", "nifty-50", ...det.stocks].forEach(push);
  } else if (det.event === "regulation") {
    [...det.titleAssets, ...det.titleStocks, ...det.stocks, ...det.assets].forEach(push);
  } else {
    [...det.titleTopics, ...det.titleStocks, ...det.titleAssets, ...det.stocks, ...det.assets, ...det.topics].forEach(push);
  }

  const primaryTopics = ordered.slice(0, 2);
  const direction = signToDirection(det.eventSign !== 0 ? det.eventSign : det.cueSign);

  return {
    ...det,
    direction,
    affected,
    primaryTopics,
  };
}

export function draftAlerts(intel: NewsIntelligence, title: string, summary = ""): AlertDraft[] {
  const cleanTitle = title.replace(/\s+/g, " ").trim();
  const baseSummary = (summary.replace(/\s+/g, " ").trim() || generatedSummary(intel)).slice(0, 300);
  const alertTitle = cleanTitle.length > 150 ? `${cleanTitle.slice(0, 147)}…` : cleanTitle;

  return intel.primaryTopics.map((topicId) => {
    const entry = intel.affected.find((a) => a.topicId === topicId);
    const topic = topicById.get(topicId);
    const direction: Direction =
      entry?.direction ??
      (topic?.kind === "macro" || intel.eventSign !== 0 ? signToDirection(intel.eventSign) : "neutral");
    const impactSign = direction === "bullish" ? 1 : direction === "bearish" ? -1 : 0;
    const impactLine = entry
      ? `For ${topicName(topicId)}: ${entry.reason}.`
      : topic
        ? `For ${topic?.name ?? topicId}: ${direction} bias.`
        : "";
    const body = `${baseSummary}${impactLine ? ` ${impactLine}` : ""}`.slice(0, 460);
    return {
      topicId,
      title: alertTitle,
      body,
      action: actionFor(intel.event, topicId, impactSign, intel.affected),
      direction,
      impactScore: intel.score,
      impactLevel: intel.level,
      affected: intel.affected,
      eventType: intel.event,
    };
  });
}

export function describeAffectedForTopic(affected: AffectedAsset[], topicId: string): AffectedAsset | undefined {
  return affected.find((a) => a.topicId === topicId);
}
