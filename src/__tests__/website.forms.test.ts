// @vitest-environment jsdom
// The website's sign-up forms (website/forms.js): the form's address names it,
// and a server error about a field shows next to it, or under the button when
// the field has no place for one.
import { afterEach, describe, expect, it, vi } from "vitest";
import forms from "../../website/forms.js?raw";

afterEach(() => vi.unstubAllGlobals());

it("shows the server's error for a field, wherever there's room", async () => {
  document.body.innerHTML = `
    <form data-signup novalidate>
      <input type="hidden" name="kind" value="partner" />
      <input id="p-email" name="email" type="email" value="ana@example.org" /><p id="p-email-error" hidden></p>
      <input id="p-phone" name="phone" value="6123 4567 ext 12" />
      <button type="submit">Send</button>
      <p class="form-status"></p><p class="form-sent"></p>
    </form>`;
  (globalThis as any).CSS ??= { escape: (s: string) => s };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ error: "Please enter a phone number, or leave it empty.", field: "phone" }), { status: 400 })),
  );
  new Function(forms)();
  const form = document.querySelector("form") as HTMLFormElement;
  expect(form.action).toBe("https://academy.projstemulate.com/api/site/signup?kind=partner");
  form.dispatchEvent(new Event("submit", { cancelable: true }));
  for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
  expect(document.querySelector(".form-status")?.textContent).toBe("Please enter a phone number, or leave it empty.");
  expect(document.getElementById("p-phone")?.getAttribute("aria-invalid")).toBe("true");
});

// When the Academy's server doesn't answer (asleep, down, or Render's waking
// page, which the browser can't read), that isn't the visitor's connection
// (BugHunt v4 V4-01). Only an offline browser is told to check it.
describe("when the Academy can't be reached", () => {
  const CONNECTION = "We couldn't send that. Check your connection and try again, or email proj.stemulate@gmail.com.";
  const FALLBACK = "Something went wrong. Please try again, or email proj.stemulate@gmail.com.";
  afterEach(() => {
    delete (navigator as { onLine?: boolean }).onLine;
  });

  async function sendWhile(online: boolean) {
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
    document.body.innerHTML = `
      <form data-signup novalidate>
        <input type="hidden" name="kind" value="newsletter" />
        <input id="n-email" name="email" type="email" value="ana@example.org" /><p id="n-email-error" hidden></p>
        <button type="submit">Send</button>
        <p class="form-status"></p><p class="form-sent"></p>
      </form>`;
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    new Function(forms)();
    document.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
    return document.querySelector(".form-status")?.textContent;
  }

  it("doesn't blame the visitor's connection while the browser is online", async () => {
    expect(await sendWhile(true)).toBe(FALLBACK);
  });

  it("asks an offline visitor to check their connection", async () => {
    expect(await sendWhile(false)).toBe(CONNECTION);
  });
});
