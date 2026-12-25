import { describe, expect, it } from "vitest";
import { analyzeNews, draftAlerts, matchTopics } from "@/lib/impact";

describe("matchTopics", () => {
  it("detects multiple assets from one headline", () => {
    const topics = matchTopics("Gold and silver prices rise as crude oil falls; Sensex gains");
    expect(topics).toEqual(expect.arrayContaining(["gold", "silver", "crude-oil", "sensex"]));
  });

  it("returns nothing for unrelated text", () => {
    expect(matchTopics("Local cricket team wins a thriller")).toEqual([]);
  });
});

describe("analyzeNews", () => {
  it("classifies an RBI rate hike as a high-impact bearish macro event", () => {
    const intel = analyzeNews("RBI hikes repo rate by 25 bps, signals inflation fight not over");
    expect(intel.event).toBe("rate_hike");
    expect(intel.direction).toBe("bearish");
    expect(intel.level).toBe("high");
    expect(intel.score).toBeGreaterThanOrEqual(62);
    expect(intel.score).toBeLessThanOrEqual(100);
    expect(intel.primaryTopics[0]).toBe("rbi-policy");
    const hdfc = intel.affected.find((asset) => asset.topicId === "hdfcbank");
    expect(hdfc?.direction).toBe("bullish");
  });

  it("treats a Fed rate cut as gold-positive rather than an RBI-policy event", () => {
    const intel = analyzeNews("Gold prices jump 2% as Fed signals rate cut and dollar weakens");
    expect(intel.event).toBe("rate_cut");
    expect(intel.direction).toBe("bullish");
    expect(intel.primaryTopics).toContain("gold");
    expect(intel.primaryTopics).not.toContain("rbi-policy");
    expect(intel.affected.some((asset) => asset.topicId === "rbi-policy")).toBe(false);
    const gold = intel.affected.find((asset) => asset.topicId === "gold");
    expect(gold?.direction).toBe("bullish");
  });

  it("maps a falling rupee to exporters and gold", () => {
    const intel = analyzeNews("Rupee falls 40 paise to fresh low of 93.10 against US dollar");
    expect(intel.event).toBe("rupee_weak");
    expect(intel.direction).toBe("bearish");
    expect(intel.primaryTopics[0]).toBe("rupee");
    expect(intel.affected.find((asset) => asset.topicId === "tcs")?.direction).toBe("bullish");
    expect(intel.affected.find((asset) => asset.topicId === "gold")?.direction).toBe("bullish");
  });

  it("scores an earnings beat with the named stock as primary", () => {
    const intel = analyzeNews("TCS Q3 results: net profit beats estimates, revenue up 8%");
    expect(intel.event).toBe("earnings_beat");
    expect(intel.direction).toBe("bullish");
    expect(intel.level).toBe("high");
    expect(intel.score).toBeGreaterThanOrEqual(62);
    expect(intel.primaryTopics[0]).toBe("tcs");
    const tcs = intel.affected.find((asset) => asset.topicId === "tcs");
    expect(tcs?.direction).toBe("bullish");
    expect(tcs?.strength).toBe("high");
  });

  it("propagates a crude slump to ONGC, Asian Paints and Maruti", () => {
    const intel = analyzeNews("Crude oil slumps as OPEC+ approves higher output");
    expect(intel.event).toBe("commodity_drop");
    expect(intel.direction).toBe("bearish");
    expect(intel.affected.find((asset) => asset.topicId === "crude-oil")?.direction).toBe("bearish");
    expect(intel.affected.find((asset) => asset.topicId === "ongc")?.direction).toBe("bearish");
    expect(intel.affected.find((asset) => asset.topicId === "asianpaint")?.direction).toBe("bullish");
    expect(intel.affected.find((asset) => asset.topicId === "maruti")?.direction).toBe("bullish");
  });

  it("rates a plain price-listing story as low impact", () => {
    const intel = analyzeNews("Silver rate today in Kolkata");
    expect(intel.event).toBe("general");
    expect(intel.level).toBe("low");
    expect(intel.score).toBeLessThan(38);
  });
});

describe("draftAlerts", () => {
  it("produces one draft per primary topic with an action brief", () => {
    const title = "TCS Q3 results: net profit beats estimates, revenue up 8%";
    const intel = analyzeNews(title);
    const drafts = draftAlerts(intel, title, "IT major beats street estimates on strong deal wins.");
    expect(drafts.length).toBe(intel.primaryTopics.length);
    expect(drafts.length).toBeGreaterThan(0);
    for (const draft of drafts) {
      expect(draft.title).toBe(title);
      expect(draft.action.length).toBeGreaterThan(20);
      expect(draft.body.length).toBeGreaterThan(20);
      expect(draft.impactScore).toBe(intel.score);
      expect(draft.impactLevel).toBe(intel.level);
    }
    expect(drafts[0].topicId).toBe("tcs");
    expect(drafts[0].direction).toBe("bullish");
  });

  it("emits no drafts when the story touches no tracked asset", () => {
    const title = "Parliament passes new crypto regulation bill";
    const intel = analyzeNews(title);
    expect(intel.primaryTopics).toEqual([]);
    expect(draftAlerts(intel, title)).toEqual([]);
  });

  it("caps primary topics at two", () => {
    const intel = analyzeNews("Gold and silver prices jump as Fed cuts rates; TCS and Infosys rally");
    expect(intel.primaryTopics.length).toBeLessThanOrEqual(2);
  });
});
