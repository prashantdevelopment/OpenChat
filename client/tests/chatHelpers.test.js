import { describe, it, expect } from "vitest";
import { isJumboEmoji, parseRichText } from "../src/lib/richText.js";
import { groupReactions, packReaction, unpackReaction } from "../src/lib/reactions.js";
import { clearDrafts, getDraft, setDraft } from "../src/lib/drafts.js";
import { forwardTo, takeForward } from "../src/lib/forwarding.js";
import { avatarColour, initials } from "../src/lib/people.js";

describe("parseRichText", () => {
  it("marks *bold*, _italic_, ~struck~ and `code`", () => {
    expect(parseRichText("a *b* _c_ ~d~ `e`").filter((piece) => piece.text.trim())).toEqual([
      { type: "text", text: "a " },
      { type: "bold", text: "b" },
      { type: "italic", text: "c" },
      { type: "struck", text: "d" },
      { type: "code", text: "e" },
    ]);
  });

  it("leaves names and sums alone", () => {
    for (const text of ["snake_case_name", "2*3*4", "* not bold *"]) expect(parseRichText(text)).toEqual([{ type: "text", text }]);
  });

  it("links only http(s), without the punctuation after it", () => {
    expect(parseRichText("(see https://a.in/x).")).toEqual([
      { type: "text", text: "(see " },
      { type: "link", text: "https://a.in/x" },
      { type: "text", text: ")." },
    ]);
    expect(parseRichText("javascript:alert(1)").every((piece) => piece.type === "text")).toBe(true);
  });
});

describe("isJumboEmoji", () => {
  it("one to three emoji and nothing else", () => {
    for (const text of ["👋", "❤️", "👨‍👩‍👧 🇮🇳", "👍🏽👍🏽👍🏽"]) expect(isJumboEmoji(text)).toBe(true);
    for (const text of ["", "👋 hi", "😂😂😂😂", "123"]) expect(isJumboEmoji(text)).toBe(false);
  });
});

describe("reactions", () => {
  it("every emoji takes the same room and belongs to one message", () => {
    const id = "a".repeat(24);
    for (const emoji of ["👍", "❤️", "👨‍👩‍👧"]) {
      const packed = packReaction(id, emoji);
      expect(new TextEncoder().encode(packed)).toHaveLength(64);
      expect(unpackReaction(id, packed)).toBe(emoji);
      expect(unpackReaction("b".repeat(24), packed)).toBeNull();
    }
    expect(unpackReaction(id, packReaction(id, "hello"))).toBeNull();
  });

  it("counts them, the most used first", () => {
    const list = [{ user: "1", emoji: "👍" }, { user: "2", emoji: "😂" }, { user: "3", emoji: "😂" }];
    expect(groupReactions(list)).toEqual([{ emoji: "😂", users: ["2", "3"] }, { emoji: "👍", users: ["1"] }]);
  });
});

describe("drafts and forwards", () => {
  it("a draft is kept per chat until cleared", () => {
    setDraft("c1", "Kal milte");
    setDraft("c2", "   ");
    expect([getDraft("c1"), getDraft("c2")]).toEqual(["Kal milte", ""]);
    clearDrafts();
    expect(getDraft("c1")).toBe("");
  });

  it("a forward is taken once, by the chat it is for", () => {
    forwardTo({ conversationId: "c1", text: "x" });
    expect(takeForward("c2")).toBeNull();
    expect(takeForward("c1").text).toBe("x");
    expect(takeForward("c1")).toBeNull();
  });
});

describe("avatars", () => {
  it("initials and a steady colour from the name", () => {
    expect(initials("Aarav Mehta")).toBe("AM");
    expect(avatarColour("Riya")).toBe(avatarColour("Riya"));
  });
});
