import { afterEach, expect, it, vi } from "vite-plus/test";
import { toCanvas } from "html-to-image";
import { capturePage } from "../src/core/capture.js";

vi.mock("html-to-image", () => ({ toCanvas: vi.fn() }));

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

const box = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  }) as DOMRect;

it("never renders the widget or a private field, and covers private fields with opaque boxes", async () => {
  document.body.innerHTML = `
    <p id="plain">Hello</p>
    <input id="password" type="password" value="hunter2">
    <div id="private" data-private>123-45-6789</div>
    <input id="card" autocomplete="cc-number" value="4242424242424242">
    <input id="email" type="email" value="ada@example.test">
    <input id="phone" type="tel" value="+1 555 0100">
    <input id="offscreen" type="password">
    <div class="quackback-panel"><iframe id="own"></iframe></div>`;
  const rects: Record<string, DOMRect> = {
    password: box(10, 20, 100, 30),
    private: box(10, 60, 200, 20),
    card: box(10, 90, 150, 30),
    email: box(10, 130, 150, 30),
    phone: box(10, 170, 150, 30),
    offscreen: box(10, 5000, 100, 30),
    own: box(600, 0, 384, 760),
  };
  for (const [id, rect] of Object.entries(rects))
    vi.spyOn(
      document.getElementById(id)!,
      "getBoundingClientRect",
    ).mockReturnValue(rect);
  const fillRect = vi.fn();
  const blob = new Blob(["png"], { type: "image/png" });
  vi.mocked(toCanvas).mockResolvedValue({
    getContext: () => ({ fillRect, fillStyle: "" }),
    toBlob: (done: BlobCallback) => done(blob),
  } as unknown as HTMLCanvasElement);

  const own = (element: Element) => !!element.closest(".quackback-panel");
  await expect(capturePage(own)).resolves.toBe(blob);

  const [root, options] = vi.mocked(toCanvas).mock.calls[0]!;
  expect(root).toBe(document.documentElement);
  const filter = options!.filter as (node: Node) => boolean;
  const kept = (id: string) => filter(document.getElementById(id)!);
  expect(kept("plain")).toBe(true);
  expect(filter(document.getElementById("plain")!.firstChild!)).toBe(true);
  for (const id of ["password", "private", "card", "email", "phone", "own"])
    expect([id, kept(id)]).toEqual([id, false]);
  expect(options).toMatchObject({
    width: window.innerWidth,
    height: window.innerHeight,
    style: { position: "relative" },
  });
  // The visible private fields are covered; the widget and off-screen fields are not.
  const ratio = options!.pixelRatio!;
  expect(fillRect.mock.calls).toEqual([
    [10 * ratio, 20 * ratio, 100 * ratio, 30 * ratio],
    [10 * ratio, 60 * ratio, 200 * ratio, 20 * ratio],
    [10 * ratio, 90 * ratio, 150 * ratio, 30 * ratio],
    [10 * ratio, 130 * ratio, 150 * ratio, 30 * ratio],
    [10 * ratio, 170 * ratio, 150 * ratio, 30 * ratio],
  ]);
});

it("separates mask vs ignore, prunes ignored subtrees across light and open Shadow DOM, skips visibility:hidden, and fails safe when both attributes appear on one element", async () => {
  document.body.innerHTML = `
    <div id="masked" data-quills-capture-mask>$42,100.00</div>
    <div id="ignored" data-quills-capture-ignore>
      <input id="nested-in-ignored" type="password" value="secret">
    </div>
    <div id="both" data-quills-capture-ignore data-quills-capture-mask>Both attrs</div>
    <div id="hidden-mask" data-quills-capture-mask style="visibility: hidden">Hidden</div>
    <textarea id="cvv-note" id="cvv-field" name="card_cvv">123</textarea>
    <object id="embedded-obj"></object>
    <div id="shadow-host"></div>
    <div id="ignored-shadow-host" data-quills-capture-ignore></div>`;

  const shadowHost = document.getElementById("shadow-host")!;
  const shadow = shadowHost.attachShadow({ mode: "open" });
  const shadowSecret = document.createElement("div");
  shadowSecret.setAttribute("data-quills-capture-mask", "");
  shadow.appendChild(shadowSecret);

  const ignoredShadowHost = document.getElementById("ignored-shadow-host")!;
  const ignoredShadow = ignoredShadowHost.attachShadow({ mode: "open" });
  const ignoredShadowSecret = document.createElement("input");
  ignoredShadowSecret.type = "password";
  ignoredShadow.appendChild(ignoredShadowSecret);

  const mockRect = (el: Element, rect: DOMRect) =>
    vi.spyOn(el, "getBoundingClientRect").mockReturnValue(rect);
  mockRect(document.getElementById("masked")!, box(10, 10, 80, 20));
  mockRect(document.getElementById("ignored")!, box(10, 40, 200, 50));
  mockRect(document.getElementById("nested-in-ignored")!, box(15, 45, 100, 20));
  mockRect(document.getElementById("both")!, box(10, 100, 90, 20));
  mockRect(document.getElementById("hidden-mask")!, box(10, 130, 90, 20));
  mockRect(document.getElementById("cvv-note")!, box(10, 160, 60, 20));
  mockRect(document.getElementById("embedded-obj")!, box(10, 190, 50, 20));
  mockRect(shadowSecret, box(10, 220, 70, 20));
  mockRect(ignoredShadowSecret, box(10, 250, 70, 20));

  const fillRect = vi.fn();
  const blob = new Blob(["png"], { type: "image/png" });
  vi.mocked(toCanvas).mockResolvedValue({
    getContext: () => ({ fillRect, fillStyle: "" }),
    toBlob: (done: BlobCallback) => done(blob),
  } as unknown as HTMLCanvasElement);

  await expect(capturePage(() => false)).resolves.toBe(blob);

  const [, options] = vi.mocked(toCanvas).mock.calls[0]!;
  const filter = options!.filter as (node: Node) => boolean;
  expect(filter(document.getElementById("ignored")!)).toBe(false);
  expect(filter(document.getElementById("masked")!)).toBe(false);
  expect(filter(document.getElementById("both")!)).toBe(false);

  const ratio = options!.pixelRatio!;
  // Expect masks for: masked, both (fail-safe!), cvv-note, embedded-obj, and open shadowSecret.
  // Expect NO masks for: ignored, nested-in-ignored, hidden-mask, or ignoredShadowSecret.
  expect(fillRect.mock.calls).toEqual([
    [10 * ratio, 10 * ratio, 80 * ratio, 20 * ratio],
    [10 * ratio, 100 * ratio, 90 * ratio, 20 * ratio],
    [10 * ratio, 160 * ratio, 60 * ratio, 20 * ratio],
    [10 * ratio, 190 * ratio, 50 * ratio, 20 * ratio],
    [10 * ratio, 220 * ratio, 70 * ratio, 20 * ratio],
  ]);
});
