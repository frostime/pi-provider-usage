import assert from "node:assert/strict";
import { test } from "vitest";
import { visibleWidth } from "@earendil-works/pi-tui";
import { formatProviderStates, formatUsageReport } from "../src/format.js";
import type { ProviderUsageState, UsageReport } from "../src/types.js";

function ready(providerId: string, providerName: string): ProviderUsageState {
  return {
    status: "ready",
    providerId,
    providerName,
    displayState: "configured",
    report: {
      providerId,
      providerName,
      capturedAt: 0,
      source: "test",
      semantics: { kind: "api-key", label: "Test usage" },
      buckets: [],
      metrics: [{ id: "m", label: "Metric", value: 1 }],
    },
  };
}

test("panel sections start with a full-width title rule", () => {
  const text = formatProviderStates([ready("a", "Alpha"), ready("b", "Beta")], { width: 60 });
  const rules = text.split("\n").filter((line) => line.includes("Usage · Configured"));
  assert.equal(rules.length, 2);
  for (const rule of rules) {
    assert.equal(visibleWidth(rule), 60);
    assert.match(rule, /^── .+ ─+$/);
  }
  // The rule replaces the plain heading instead of repeating it.
  assert.equal(text.match(/Alpha Usage · Configured/g)?.length, 1);
});

test("print output keeps the plain heading and no rule", () => {
  const text = formatProviderStates([ready("a", "Alpha")]);
  assert.match(text, /^Alpha Usage · Configured$/m);
  assert.doesNotMatch(text, /── /);
});

test("decorates the rule through the supplied style hook", () => {
  const text = formatProviderStates([ready("a", "Alpha")], {
    width: 40,
    decorateSection: (line) => `[${line}]`,
  });
  assert.match(text, /^\[── Alpha Usage · Configured ─+]$/m);
});

const codexReport: UsageReport = {
  providerId: "openai-codex",
  providerName: "OpenAI Codex",
  capturedAt: 0,
  source: "codex-pi-auth",
  semantics: { kind: "consumer-subscription", label: "ChatGPT subscription limits" },
  buckets: [
    {
      id: "codex:primary",
      label: "Primary limit",
      groupId: "codex",
      groupLabel: "Codex",
      unit: "percent",
      used: 54,
      remaining: 46,
      windowMinutes: 300,
      resetsAt: 2_000_000_000,
    },
    {
      id: "codex:secondary",
      label: "Secondary limit",
      groupId: "codex",
      groupLabel: "Codex",
      unit: "percent",
      used: 30,
      remaining: 70,
      windowMinutes: 10_080,
      resetsAt: 2_000_000_000,
    },
  ],
  metrics: [
    { id: "reset-credits", label: "Usage limit resets", value: 0, unit: "count" },
    { id: "credits", label: "Credits", value: "none" },
  ],
};

test("keeps a compact usage row on one line by sizing the bar to the available width", () => {
  const wide = formatUsageReport(codexReport, "current", { width: 70 }).split("\n");
  const wideWeekly = wide.find((line) => line.startsWith("Weekly limit:"));
  assert.ok(wideWeekly, wide.join("\n"));
  assert.match(wideWeekly, /^Weekly limit:\s+\[[█░]{14}\] 70% ↻ /);
  assert.ok(wide.includes("Limit resets: 0 available"));
  const text = wide.join("\n");
  assert.doesNotMatch(text, / left|\(resets|resets \d{4}-\d\d-\d\d/);

  // A narrow panel shortens the bar instead of splitting the value onto its own line.
  const narrow = formatUsageReport(codexReport, "current", { width: 42 }).split("\n");
  const narrowWeekly = narrow.find((line) => line.startsWith("Weekly limit:"));
  assert.ok(narrowWeekly, narrow.join("\n"));
  assert.match(narrowWeekly, /^Weekly limit:\s+\[[█░]{8}\] 70% ↻ /);
  assert.equal(visibleWidth(narrowWeekly), 42);
});

test("breaks a still-too-wide row before its reset note", () => {
  const lines = formatUsageReport(codexReport, "current", { width: 26 }).split("\n");
  const weekly = lines.indexOf("Weekly limit:");
  assert.ok(weekly >= 0, lines.join("\n"));
  assert.match(lines[weekly + 1]!, /^  \[[█░]{8}\] 70%$/);
  assert.match(lines[weekly + 2]!, /^  ↻ \d\d-\d\d \d\d:\d\d$/);
});
