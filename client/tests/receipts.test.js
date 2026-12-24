import { describe, it, expect } from "vitest";
import { canDeleteForAll, canEdit, mergeReceipts, receiptStatus } from "../src/lib/receipts.js";

const message = { createdAt: "2026-09-26T10:00:00.000Z" };

describe("receiptStatus", () => {
  it("is 'sent' until the other app received it", () => {
    expect(receiptStatus(message, undefined)).toBe("sent");
    expect(receiptStatus(message, { deliveredAt: null, readAt: null })).toBe("sent");
    expect(receiptStatus(message, { deliveredAt: "2026-09-26T09:59:59.000Z", readAt: null })).toBe("sent");
  });

  it("is 'delivered' once received, 'read' once read after sending", () => {
    expect(receiptStatus(message, { deliveredAt: "2026-09-26T10:00:05.000Z", readAt: null })).toBe("delivered");
    expect(receiptStatus(message, { deliveredAt: "2026-09-26T10:01:00.000Z", readAt: "2026-09-26T09:00:00.000Z" })).toBe("delivered");
    expect(receiptStatus(message, { deliveredAt: "2026-09-26T10:01:00.000Z", readAt: "2026-09-26T10:01:00.000Z" })).toBe("read");
  });
});

describe("mergeReceipts", () => {
  it("only moves times forward", () => {
    const current = { deliveredAt: "2026-09-26T10:05:00.000Z", readAt: "2026-09-26T10:04:00.000Z" };
    expect(mergeReceipts(current, { deliveredAt: "2026-09-26T10:01:00.000Z" })).toEqual(current);
    expect(mergeReceipts(current, { deliveredAt: "2026-09-26T10:09:00.000Z", readAt: "2026-09-26T10:09:00.000Z" }))
      .toEqual({ deliveredAt: "2026-09-26T10:09:00.000Z", readAt: "2026-09-26T10:09:00.000Z" });
    expect(mergeReceipts(undefined, { deliveredAt: "2026-09-26T10:01:00.000Z" })).toEqual({ deliveredAt: "2026-09-26T10:01:00.000Z", readAt: null });
  });
});

describe("what can still be done with a message", () => {
  const mine = { ...message, sender: "me", messageType: "text" };
  const after = (minutes) => new Date(message.createdAt).getTime() + minutes * 60 * 1000;

  it("deletes my own for everyone for 2 days; a group's admin also others'", () => {
    expect(canDeleteForAll(mine, "me", { now: after(2 * 24 * 60) })).toBe(true);
    expect(canDeleteForAll(mine, "me", { now: after(2 * 24 * 60 + 1) })).toBe(false);
    expect(canDeleteForAll(mine, "you", { now: after(1) })).toBe(false);
    expect(canDeleteForAll(mine, "you", { now: after(1), isAdmin: true })).toBe(true);
    expect(canDeleteForAll({ ...mine, messageType: "call" }, "me", { now: after(1) })).toBe(false);
  });

  it("edits only my own text, for 15 minutes", () => {
    expect(canEdit(mine, "me", after(15))).toBe(true);
    expect(canEdit(mine, "me", after(16))).toBe(false);
    expect(canEdit(mine, "you", after(1))).toBe(false);
    expect(canEdit({ ...mine, messageType: "image" }, "me", after(1))).toBe(false);
  });
});
