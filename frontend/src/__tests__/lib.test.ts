import { describe, expect, it } from "vitest";
import { renderMarkdown, stripMarkdown } from "../lib/markdown";
import { parseNdjson } from "../lib/ndjson";
import { initials, normalizeDiagnostic, resumeRoute, toServerFields } from "../lib/profile";

function streamOf(chunks: string[]) {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((c) => controller.enqueue(encoder.encode(c)));
      controller.close();
    },
  });
}

describe("renderMarkdown", () => {
  it("escapes HTML before formatting", () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)"> **bold**');
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
    expect(html).toContain("<strong>bold</strong>");
  });

  it("renders lists, headings and code", () => {
    const html = renderMarkdown("# Titre\n- un\n- deux\n\n```\nx < y\n```");
    expect(html).toContain("<h3>Titre</h3>");
    expect(html).toContain("<ul><li>un</li><li>deux</li></ul>");
    expect(html).toContain("<pre><code>x &lt; y</code></pre>");
  });

  it("strips markdown for speech", () => {
    expect(stripMarkdown("**Hello** *there* `code`").trim()).toBe("Hello there code");
  });
});

describe("parseNdjson", () => {
  it("handles lines split across chunks", async () => {
    const events = [];
    for await (const e of parseNdjson<{ n: number }>(streamOf(['{"n":1}\n{"n"', ':2}\n', '{"n":3}']))) events.push(e.n);
    expect(events).toEqual([1, 2, 3]);
  });
});

describe("profile helpers", () => {
  it("normalizes the legacy diagnostic shape", () => {
    const diag = normalizeDiagnostic({ score: 50, cefr: "B1", skillScores: { amphi: 50 }, strengths: [], weaknesses: [], roadmap: [] });
    expect(diag?.skill_scores).toEqual({ amphi: 50 });
    expect(diag).not.toHaveProperty("skillScores");
  });

  it("maps only the provided fields to the server", () => {
    expect(toServerFields({ domain: "physique" })).toEqual({ domain: "physique" });
    expect(toServerFields({ name: "Dr. A", preferredAgent: null })).toEqual({ display_name: "Dr. A", preferred_agent: null });
  });

  it("resumes the journey at the right step", () => {
    expect(resumeRoute(null)).toBe("/");
    expect(resumeRoute({ audience: "chercheur", domain: "nlp" })).toBe("/diagnostic");
    expect(resumeRoute({ journeyStep: "train" })).toBe("/formation");
  });

  it("computes initials without titles", () => {
    expect(initials("Dr. Amina Benali")).toBe("AB");
    expect(initials("")).toBe("TI");
  });
});

describe("renderMarkdown lists", () => {
  it("keeps a numbered list together across blank lines", () => {
    const html = renderMarkdown("1. un\n\n2. deux\n\nFin.");
    expect(html).toBe("<ol><li>un</li><li>deux</li></ol><p>Fin.</p>");
  });
});

describe("renderMarkdown tables and rules", () => {
  const reply = [
    "Intro",
    "---",
    "| FR | EN |",
    "|----|----|",
    "| transition pédagogique | signposting |",
    "| cours magistral | lecture <br> talk |",
    "",
    "After",
  ].join("\n");

  it("renders a real table instead of pipes and dashes", () => {
    const html = renderMarkdown(reply);
    expect(html).toContain('<div class="md-table"><table><thead><tr><th>FR</th><th>EN</th></tr></thead>');
    expect(html).toContain("<td>transition pédagogique</td><td>signposting</td>");
    expect(html).toContain("<td>lecture <br> talk</td>");
    expect(html).toContain("<hr>");
    expect(html).not.toContain("|");
    expect(html).not.toContain("----");
  });

  it("keeps model HTML escaped inside tables", () => {
    const html = renderMarkdown('| a |\n|---|\n| <script>alert(1)</script> **x** |');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("<strong>x</strong>");
  });

  it("strips tables and rules for speech", () => {
    const text = stripMarkdown(reply);
    expect(text).not.toMatch(/\||---/);
    expect(text).toContain("transition pédagogique · signposting");
  });
});

import { groupAlphabetically, initialOf, sortAlphabetically } from "../lib/alphabet";

describe("alphabetical order", () => {
  it("sorts by the English term, ignoring case and accents", () => {
    const terms = ["lecture", "Abstract", "évaluation", "signposting", "Bibliography"];
    expect(sortAlphabetically(terms, (t) => t)).toEqual(["Abstract", "Bibliography", "évaluation", "lecture", "signposting"]);
  });

  it("groups by initial letter, digits and symbols last", () => {
    const groups = groupAlphabetically(["slide", "3D model", "seminar", "abstract"], (t) => t);
    expect(groups.map((g) => g.letter)).toEqual(["A", "S", "#"]);
    expect(groups[1].items).toEqual(["seminar", "slide"]);
    expect(initialOf("“Quote”")).toBe("Q");
  });
});
