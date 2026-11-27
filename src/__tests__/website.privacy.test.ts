// @vitest-environment jsdom
// The privacy page (website/privacy.html) tells parents about the Academy's AI
// lesson helper the way the server runs it (BugHunt v4 V4-02): its answers come
// from Google's Gemini API, what goes to Google and what never does, that the
// Academy doesn't save the chats, and a "Last updated" date the sitemap shares.
import { describe, expect, it } from "vitest";
import page from "../../website/privacy.html?raw";
import sitemap from "../../website/sitemap.xml?raw";
import script from "../../website/script.js?raw";
import app from "../../server/app.js?raw";
import gemini from "../../server/gemini.js?raw";

const doc = new DOMParser().parseFromString(page, "text/html");
const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** A heading and what follows it, up to the next heading at the same level or higher. */
function section(id: string) {
  const heading = doc.getElementById(id);
  const parts: Element[] = heading ? [heading] : [];
  const level = heading ? Number(heading.tagName[1]) : 0;
  for (let el = heading?.nextElementSibling; el; el = el.nextElementSibling) {
    if (/^H[1-6]$/.test(el.tagName) && Number(el.tagName[1]) <= level) break;
    parts.push(el);
  }
  return {
    text: clean(parts.map((el) => el.textContent).join(" ")),
    links: parts.flatMap((el) => [...el.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "")),
  };
}

/** A number constant in a source file, e.g. `const CHAT_MAX_CHARS = 500;`. */
const constant = (src: string, name: string) => Number(new RegExp(`const ${name} = (\\d+);`).exec(src)?.[1]);

const TERMS = "https://aistudio.google.com/docs/terms";

describe("the privacy page on the Academy's AI helper", () => {
  const stembots = section("stembots");

  it("names the helper, says its answers are AI from Google's Gemini API, and no longer says it's off", () => {
    expect(stembots.text).toContain('"Ask a STEMbot"');
    expect(stembots.text).toContain("written by AI, using Google's Gemini API");
    expect(stembots.text).not.toContain("switched off for now");
  });

  it("lists what goes to Google, with the server's own limits", () => {
    const maxChars = constant(app, "CHAT_MAX_CHARS");
    const maxMessages = constant(app, "CHAT_MAX_MESSAGES");
    expect([maxChars, maxMessages].every(Number.isFinite)).toBe(true);
    expect(stembots.text).toContain(`up to ${maxChars} characters`);
    expect(stembots.text).toContain(`last ${maxMessages} messages`);
    expect(stembots.text).toContain("the STEMbot's earlier answers");
    expect(stembots.text).toContain("which STEMbot is answering");
    // The school level goes as a band with an age range, worded as in server/app.js.
    const band = /"(Primary \d or \d \(about \d+ to \d+ years old\))"/.exec(stembots.text)?.[1];
    expect(band).toBeTruthy();
    expect(app).toContain(band);
  });

  it("says what never goes, that whatever a child types does, and that the Academy saves no chats", () => {
    expect(stembots.text).toContain("not their name, username, centre or PIN");
    expect(stembots.text).toContain("Whatever your child types is sent as it is");
    expect(stembots.text).toContain("STEMulate Academy doesn't save the questions or the answers");
  });

  it("links to Google's terms and to our email", () => {
    expect(stembots.links).toContain(TERMS);
    expect(stembots.links).toContain("mailto:proj.stemulate@gmail.com");
  });

  it("names Google's Gemini API for 'Ask us' and among the services we use", () => {
    expect(section("assistant").text).toContain("Google's Gemini API");
    const hosting = section("hosting");
    expect(hosting.text).toContain("Google's Gemini API");
    expect(hosting.links).toContain(TERMS);
  });

  it("says 'Ask us' is off exactly while script.js keeps its button hidden", () => {
    const on = /const ASSISTANT_ON = (true|false);/.exec(script)?.[1];
    expect(on).toBeDefined();
    expect(section("assistant").text.includes("switched off for now")).toBe(on === "false");
  });

  it("names the only AI service the server sends questions to", () => {
    const hosts = [...gemini.matchAll(/fetch\(\s*`https:\/\/([^/`]+)\//g)].map((m) => m[1]);
    expect(hosts).toEqual(["generativelanguage.googleapis.com"]);
  });
});

describe("the privacy page's date", () => {
  it("is no older than this wording (27 November 2026), and the sitemap has the same date", () => {
    const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const lead = clean(doc.querySelector(".lead")?.textContent);
    const [, day = "", month = "", year = ""] = /Last updated (\d{1,2}) ([A-Z][a-z]+) (\d{4})\./.exec(lead) ?? [];
    const m = MONTHS.indexOf(month);
    expect(m).toBeGreaterThanOrEqual(0);
    const iso = new Date(Date.UTC(Number(year), m, Number(day))).toISOString().slice(0, 10);
    expect(iso >= "2026-11-27").toBe(true);
    expect(sitemap).toContain(`<loc>https://projstemulate.com/privacy.html</loc><lastmod>${iso}</lastmod>`);
  });
});
