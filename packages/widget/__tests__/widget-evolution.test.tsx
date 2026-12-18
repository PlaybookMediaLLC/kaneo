import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { WidgetView } from "../src/ui/index.js";
import { helpIconFor } from "../src/ui/help-icons.js";
import { updateShortDate } from "../src/ui/message-time.js";
import { createApi } from "../src/adapter/api.js";
import { loadSnapshot } from "../src/adapter/load.js";

afterEach(cleanup);

describe("widget evolution (Phase 3 & 4)", () => {
  it("renders safe header logoUrl with fallback on error, blocks unsafe URLs, and uses bell icon for activity", () => {
    const { container, rerender } = render(
      <WidgetView
        brandName="Acme"
        logoUrl="https://cdn.example.com/logo.png"
        activities={[
          {
            id: "act1",
            postId: "p1",
            postTitle: "Dark mode",
            summary: "Shipped",
            unread: true,
          },
        ]}
        onClose={vi.fn()}
      />,
    );
    const img = container.querySelector(".qb-brand-mark img");
    expect(img?.getAttribute("src")).toBe("https://cdn.example.com/logo.png");
    expect(
      container.querySelector(".qb-activity-trigger svg.qb-icon-bell"),
    ).not.toBeNull();

    // Broken image falls back cleanly to the icon.
    fireEvent.error(img!);
    expect(container.querySelector(".qb-brand-mark img")).toBeNull();
    expect(container.querySelector(".qb-brand-mark svg")).not.toBeNull();

    // Unsafe javascript: URL is never rendered as an <img>.
    rerender(
      <WidgetView
        brandName="Acme"
        logoUrl="javascript:alert(1)"
        onClose={vi.fn()}
      />,
    );
    expect(container.querySelector(".qb-brand-mark img")).toBeNull();
  });

  it("supports inline quick-message typing on Home, AI badge, Home update actions, and Trending feedback voting", async () => {
    const onVote = vi.fn().mockResolvedValue(undefined);
    const onReact = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <WidgetView
        brandName="Acme"
        aiEnabled
        onClose={vi.fn()}
        onVoteFeedback={onVote}
        onReactToUpdate={onReact}
        onSendMessage={vi.fn().mockResolvedValue(undefined)}
        updates={[
          {
            id: "u1",
            unread: true,
            title: "Visual changelog cards",
            body: "Rich previews are live.",
            date: "Dec 18",
            author: "Alex",
            featuredImageUrl: "https://cdn.example.com/cover.png",
            categories: [{ id: "c1", name: "New", color: "#16a34a" }],
            reactions: [{ emoji: "🔥", count: 4 }],
          },
        ]}
        feedback={[
          {
            id: "f1",
            title: "Low vote idea",
            body: "Body 1",
            author: "Sam",
            votes: 2,
            status: "open",
          },
          {
            id: "f2",
            title: "Top voted idea",
            body: "Body 2",
            author: "Ada",
            votes: 42,
            status: "planned",
          },
          {
            id: "f3",
            title: "Second idea",
            body: "Body 3",
            author: "Lin",
            votes: 18,
            status: "in_progress",
          },
          {
            id: "f4",
            title: "Third idea",
            body: "Body 4",
            author: "Kai",
            votes: 9,
            status: "shipped",
          },
        ]}
      />,
    );

    // AI avatar badge is shown on Home when aiEnabled is true.
    expect(
      container.querySelector(".qb-ai-avatar svg.qb-icon-robot"),
    ).not.toBeNull();

    // Latest update cover + 🔥 reaction directly on Home.
    expect(
      container.querySelector(".qb-update-cover-img")?.getAttribute("src"),
    ).toBe("https://cdn.example.com/cover.png");
    fireEvent.click(screen.getByRole("button", { name: "React 🔥" }));
    expect(onReact).toHaveBeenCalledWith("u1", "🔥");

    // Trending shows top 3 sorted by votes desc (excludes 2-vote post).
    const trendingTitles = Array.from(
      container.querySelectorAll(".qb-trending-copy strong"),
    ).map((el) => el.textContent);
    expect(trendingTitles).toEqual([
      "Top voted idea",
      "Second idea",
      "Third idea",
    ]);

    // Inline upvote on Trending calls onVoteFeedback without leaving Home.
    fireEvent.click(screen.getByRole("button", { name: "42 votes" }));
    expect(onVote).toHaveBeenCalledWith("f2", true);
    expect(
      screen.getByRole("heading", { name: /Send us a message/ }),
    ).toBeDefined();

    // Typing in Home quick-message bar and pressing Enter prefills message composer.
    const quickInput = screen.getByRole("textbox", {
      name: "Send us a message",
    });
    fireEvent.change(quickInput, { target: { value: "Need help with SSO" } });
    fireEvent.keyDown(quickInput, { key: "Enter" });
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(
      "Need help with SSO",
    );
  });

  it("supports anonymous email verification into updates subscription and renders hero reader scroll morph + linked voters", async () => {
    const requestEmail = vi.fn().mockResolvedValue(undefined);
    const confirmEmail = vi.fn().mockResolvedValue(undefined);
    const subscribe = vi.fn().mockResolvedValue(undefined);

    const { container, rerender } = render(
      <WidgetView
        initialTab="updates"
        onClose={vi.fn()}
        updates={[
          {
            id: "u1",
            title: "Immersive Reader",
            body: "Full story here.",
            date: "Dec 18",
            author: "Team",
            featuredImageUrl: "https://cdn.example.com/hero.png",
            categories: [{ id: "c1", name: "Release", color: "#2563eb" }],
            linkedPosts: [
              {
                id: "p1",
                title: "Dark mode",
                stage: "shipped",
                voters: [
                  { name: "Ada" },
                  { name: "Lin", avatarUrl: "https://cdn.example.com/lin.png" },
                ],
              },
            ],
          },
        ]}
        contactEmail={{ email: null, pendingEmail: null }}
        onRequestContactEmail={requestEmail}
        onConfirmContactEmail={confirmEmail}
        onSubscribeUpdates={subscribe}
      />,
    );

    // Anonymous visitor clicks Subscribe -> opens inline email verification form.
    fireEvent.click(
      screen.getByRole("button", { name: /Get updates by email/i }),
    );
    fireEvent.change(screen.getByLabelText("Your email"), {
      target: { value: "visitor@example.com" },
    });
    fireEvent.submit(screen.getByLabelText("Your email").closest("form")!);
    await waitFor(() =>
      expect(requestEmail).toHaveBeenCalledWith("visitor@example.com"),
    );

    // Rerender with pendingEmail set -> enter 6-digit code -> confirms & auto-subscribes.
    rerender(
      <WidgetView
        initialTab="updates"
        onClose={vi.fn()}
        updates={[
          {
            id: "u1",
            title: "Immersive Reader",
            body: "Full story here.",
            date: "Dec 18",
            author: "Team",
            featuredImageUrl: "https://cdn.example.com/hero.png",
            categories: [{ id: "c1", name: "Release", color: "#2563eb" }],
            linkedPosts: [
              {
                id: "p1",
                title: "Dark mode",
                stage: "shipped",
                voters: [
                  { name: "Ada" },
                  { name: "Lin", avatarUrl: "https://cdn.example.com/lin.png" },
                ],
              },
            ],
          },
        ]}
        contactEmail={{ email: null, pendingEmail: "visitor@example.com" }}
        onRequestContactEmail={requestEmail}
        onConfirmContactEmail={confirmEmail}
        onSubscribeUpdates={subscribe}
      />,
    );
    const codeInput = screen.getByLabelText(
      /Enter the code we sent to visitor@example\.com/,
    );
    fireEvent.change(codeInput, {
      target: { value: "123456" },
    });
    fireEvent.submit(codeInput.closest("form")!);
    await waitFor(() =>
      expect(confirmEmail).toHaveBeenCalledWith(
        "visitor@example.com",
        "123456",
      ),
    );
    await waitFor(() => expect(subscribe).toHaveBeenCalledWith(true));

    // Open detail reader -> overlay header morphs via data-scrolled without layout jump.
    fireEvent.click(screen.getByRole("button", { name: /Immersive Reader/ }));
    expect(container.querySelector(".qb-header-overlay")).not.toBeNull();
    expect(container.querySelector(".qb-shipped-badge")).not.toBeNull();
    expect(
      container.querySelectorAll(".qb-linked-meta .qb-avatar"),
    ).toHaveLength(2);

    const content = container.querySelector<HTMLElement>(".qb-content")!;
    Object.defineProperty(content, "scrollTop", { value: 120, writable: true });
    fireEvent.scroll(content);
    expect(
      container
        .querySelector(".qb-header-overlay")
        ?.getAttribute("data-scrolled"),
    ).toBe("true");
    expect(container.querySelector(".qb-header strong")?.textContent).toBe(
      "Immersive Reader",
    );

    // If hero image fails to load, header drops overlay mode so controls never overlap the title.
    const heroImg = container.querySelector(".qb-update-hero img");
    fireEvent.error(heroImg!);
    expect(container.querySelector(".qb-header-overlay")).toBeNull();
  });

  it("maps help category icons, loads server help categories when articles exist, and votes inline on Feedback list", async () => {
    expect(helpIconFor("robot", "misc", "Misc")).toBe("robot");
    expect(helpIconFor(null, "billing-plans", "Billing")).toBe("credit-card");
    expect(helpIconFor(null, "unknown-topic", "Misc")).toBe("folder");

    const fetchImpl = vi.fn(async (url: string) => {
      if (url.includes("/widget/help/articles")) {
        return new Response(
          JSON.stringify({
            articles: [
              {
                id: "a1",
                title: "API Keys",
                description: "Manage keys",
                category: { name: "Developers" },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/widget/help/categories")) {
        return new Response(
          JSON.stringify({
            categories: [
              {
                id: "cat_1",
                slug: "developers",
                name: "Developers",
                icon: "code",
                articleCount: 1,
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });
    const api = createApi(
      "https://k.test/api/quills-public/acme",
      fetchImpl as unknown as typeof fetch,
    );
    const snap = await loadSnapshot(api, {
      surfaces: {
        feedback: false,
        changelog: false,
        help: true,
        messenger: false,
      },
    });
    expect(snap.helpCategories).toEqual([
      {
        id: "cat_1",
        slug: "developers",
        name: "Developers",
        icon: "code",
        articleCount: 1,
      },
    ]);

    const onVote = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <WidgetView
        initialTab="help"
        articles={snap.articles}
        helpCategories={snap.helpCategories}
        feedback={[
          {
            id: "p1",
            title: "Webhook retries",
            body: "Retry failed deliveries",
            author: "Mina",
            votes: 11,
            status: "planned",
          },
        ]}
        onVoteFeedback={onVote}
        onClose={vi.fn()}
      />,
    );
    expect(
      container.querySelector(".qb-category-icon svg.qb-icon-code"),
    ).not.toBeNull();

    // Switch to Feedback tab -> inline vote button works without navigating into detail view.
    fireEvent.click(screen.getByRole("button", { name: "Feedback" }));
    expect(
      container.querySelector('.qb-status-dot[data-status="planned"]'),
    ).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "11 votes" }));
    expect(onVote).toHaveBeenCalledWith("p1", true);
    expect(screen.getByRole("heading", { name: "Feedback" })).toBeDefined();
  });

  it("formats compact card dates with updateShortDate and falls back safely", () => {
    const year = new Date().getFullYear();
    expect(
      updateShortDate(
        { date: "Fallback", publishedAt: `${year}-06-14T12:00:00.000Z` },
        "en-US",
      ),
    ).toBe("Jun 14");
    expect(
      updateShortDate(
        { date: "Fallback", publishedAt: `${year - 1}-06-14T12:00:00.000Z` },
        "en-US",
      ),
    ).toBe(`Jun 14, ${year - 1}`);
    expect(
      updateShortDate({ date: "Dec 14", publishedAt: "not-a-date" }, "en-US"),
    ).toBe("Dec 14");
    expect(updateShortDate({ date: "Dec 14" }, "en-US")).toBe("Dec 14");
  });
});
