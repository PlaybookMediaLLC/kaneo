// @vitest-environment happy-dom
// #108: the launcher shows a new changelog entry (the SDK passes the text in the visitor's language);
// a click opens that entry, × hides it.
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createLauncher } from "../src/core/launcher";

const bubble = () =>
  [...document.body.children].find(
    (el) => el.tagName === "DIV" && el.querySelector("[aria-label=Dismiss]"),
  ) as HTMLElement;
const text = () => bubble().querySelector("button") as HTMLButtonElement;
const dismiss = () =>
  bubble().querySelector("[aria-label=Dismiss]") as HTMLButtonElement;

describe("launcher announcement", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    sessionStorage.clear();
  });

  it("shows the title over the greeting and opens the entry on click", () => {
    const onClick = vi.fn();
    const onOpen = vi.fn();
    const launcher = createLauncher({ placement: "right", onClick });
    launcher.setGreeting("Hi there");
    launcher.announce("New: Roadmap export to CSV", onOpen);
    expect(bubble().style.display).toBe("flex");
    expect(text().textContent).toBe("New: Roadmap export to CSV");
    text().click();
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
    // The greeting comes back; the announcement does not show again.
    expect(text().textContent).toBe("Hi there");
  });

  it("hides while the widget is open and after a dismiss, without dismissing the greeting", () => {
    const launcher = createLauncher({ placement: "right", onClick: vi.fn() });
    launcher.announce("Dark mode", vi.fn());
    launcher.setOpen(true);
    expect(bubble().style.display).toBe("none");
    launcher.setOpen(false);
    expect(bubble().style.display).toBe("flex");
    dismiss().click();
    expect(bubble().style.display).toBe("none");
    launcher.setGreeting("Hi there");
    expect(bubble().style.display).toBe("flex");
    expect(text().textContent).toBe("Hi there");
  });

  it("renders a visual release card with cover image, category badge, excerpt, and Read more pill", () => {
    const onOpen = vi.fn();
    const launcher = createLauncher({ placement: "right", onClick: vi.fn() });
    launcher.announce("Roadmap v2", onOpen, undefined, {
      title: "Roadmap v2",
      excerpt: "Filter and export roadmap items with one click.",
      coverImageUrl: "https://cdn.example.com/release.png",
      categoryName: "Release",
      categoryColor: "#16a34a",
      cta: "Read more",
    });

    expect(bubble().classList.contains("quackback-card")).toBe(true);
    expect(bubble().getAttribute("role")).toBe("region");
    expect(bubble().getAttribute("aria-label")).toBe("Roadmap v2");
    expect(bubble().style.display).toBe("flex");
    const img = text().querySelector("img") as HTMLImageElement;
    expect(img).not.toBeNull();
    expect(img.src).toBe("https://cdn.example.com/release.png");
    expect(text().querySelector("em")?.textContent).toBe("Release");
    expect(text().querySelector("b")?.textContent).toBe("Roadmap v2");
    expect(text().querySelector("small")?.textContent).toBe(
      "Filter and export roadmap items with one click.",
    );
    expect(text().querySelector("span > span:last-child")?.textContent).toBe(
      "Read more",
    );
    // Only two buttons exist (the card open action and Dismiss) — no duplicate tab stop.
    expect(bubble().querySelectorAll("button")).toHaveLength(2);

    // Broken cover images remove themselves cleanly without hiding the card.
    img.onerror?.(new Event("error"));
    expect(text().querySelector("img")).toBeNull();

    text().click();
    expect(onOpen).toHaveBeenCalledOnce();
    expect(bubble().style.display).toBe("none");
    expect(bubble().classList.contains("quackback-card")).toBe(false);
    expect(bubble().getAttribute("role")).toBe("status");
  });

  it("drops unsafe cover URLs and dismisses the release card on Escape", () => {
    const launcher = createLauncher({ placement: "right", onClick: vi.fn() });
    launcher.announce("Security fix", vi.fn(), undefined, {
      title: "Security fix",
      excerpt: "Hardened session handling.",
      coverImageUrl: "javascript:alert(1)",
    });

    expect(text().querySelector("img")).toBeNull();
    expect(text().querySelector("em")?.textContent).toBe("New");
    bubble().dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(bubble().style.display).toBe("none");
  });

  it("derives clean fallback category badges for CJK fullwidth colons and French spacing, and updates styles on setPlacement", () => {
    const launcher = createLauncher({
      placement: "right",
      locale: "zh",
      onClick: vi.fn(),
    });
    launcher.announce("新功能", vi.fn(), undefined, { title: "新功能" });
    const card = document.querySelector(".quackback-card") as HTMLElement;
    expect(card.querySelector("em")?.textContent).toBe("新");

    launcher.setLocale("fr");
    expect(card.querySelector("em")?.textContent).toBe("Nouveau");

    launcher.setPlacement("left");
    const css =
      document.getElementById("quackback-widget-styles")?.textContent ?? "";
    expect(css).toContain("right:-8px");
    expect(css).toContain("align-items:start");
  });
});
