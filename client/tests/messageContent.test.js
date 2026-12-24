import { describe, it, expect } from "vitest";
import { deletedText, describeCall, describeMessage, encodeText, parseAttachmentContent, parseCallContent, parseText, quoteOf } from "../src/lib/messageContent.js";
import { formatDuration, formatFileSize } from "../src/lib/attachments.js";

const content = (file = {}, extra = {}) =>
  JSON.stringify({ caption: "Goa!", file: { key: "a2V5", iv: "aXY=", mime: "image/jpeg", width: 800, height: 600, ...file }, ...extra });

describe("parseAttachmentContent", () => {
  it("reads the caption and the file details", () => {
    expect(parseAttachmentContent(content({ name: "IMG.jpg", size: 1234, duration: 0 }))).toEqual({
      caption: "Goa!",
      replyTo: null,
      forwarded: false,
      file: { key: "a2V5", iv: "aXY=", mime: "image/jpeg", name: "IMG.jpg", size: 1234, width: 800, height: 600, duration: 0, peaks: "" },
    });
  });

  it("returns null for anything that is not an attachment message", () => {
    expect(parseAttachmentContent("just text")).toBeNull();
    expect(parseAttachmentContent("{}")).toBeNull();
    expect(parseAttachmentContent(JSON.stringify({ file: { key: 1, iv: "x" } }))).toBeNull();
    expect(parseAttachmentContent("null")).toBeNull();
  });

  it("copes with missing or odd details", () => {
    const parsed = parseAttachmentContent(JSON.stringify({ file: { key: "k", iv: "i", name: 5, size: "x" } }));
    expect(parsed.caption).toBe("");
    expect(parsed.file).toMatchObject({ name: "", size: 0, width: 0, duration: 0, mime: "" });
  });
});

describe("describeMessage", () => {
  it("text stays text; photos and videos show the caption, files the name", () => {
    expect(describeMessage("text", "namaste")).toBe("namaste");
    expect(describeMessage("image", content())).toBe("Photo: Goa!");
    expect(describeMessage("image", content({}, { caption: "" }))).toBe("Photo");
    expect(describeMessage("video", content({ mime: "video/mp4" }))).toBe("Video: Goa!");
    expect(describeMessage("file", content({ name: "report.pdf" }))).toBe("File: report.pdf");
    expect(describeMessage("file", content({}, { caption: "" }))).toBe("File");
    expect(describeMessage("image", "broken")).toBe("Photo");
    expect(describeMessage("audio", content({ mime: "audio/webm", duration: 12.4 }))).toBe("Voice message (0:12)");
    expect(describeMessage("audio", "broken")).toBe("Voice message");
  });
});

describe("replies and forwards", () => {
  const replyTo = { id: "m1", sender: "u2", kind: "text", text: "Kab?" };

  it("plain text stays plain; a reply or forward survives the round trip", () => {
    expect(encodeText("namaste")).toBe("namaste");
    expect(parseText("namaste")).toEqual({ text: "namaste", replyTo: null, forwarded: false });
    expect(parseText(encodeText("Kal", { replyTo }))).toEqual({ text: "Kal", replyTo, forwarded: false });
    expect(parseText(encodeText("Kal", { forwarded: true }))).toEqual({ text: "Kal", replyTo: null, forwarded: true });
    expect(describeMessage("text", encodeText("Kal", { replyTo }))).toBe("Kal");
  });

  it("text that only looks like JSON, or a broken quote, is shown safely", () => {
    expect(parseText('{"text":"x"}').text).toBe('{"text":"x"}');
    expect(parseText(encodeText("Kal", { replyTo: { id: 5 } })).replyTo).toBeNull();
  });

  it("quotes a short extract without cutting an emoji in half", () => {
    const quote = quoteOf({ _id: "m1", sender: "u2", messageType: "text" }, "🙂".repeat(300));
    expect(quote.text.isWellFormed()).toBe(true);
    expect(quote.text.length).toBeLessThanOrEqual(120);
    expect(quoteOf({ _id: "m2", sender: "u2", messageType: "image" }, content()).text).toBe("Photo: Goa!");
  });

  it("says who deleted a message", () => {
    expect(deletedText({ sender: "me", deletedBy: "me" }, "me")).toBe("You deleted this message");
    expect(deletedText({ sender: "u2", deletedBy: "u2" }, "me")).toBe("This message was deleted");
    expect(deletedText({ sender: "u2", deletedBy: "admin" }, "me")).toBe("An admin deleted this message");
  });
});

describe("size and duration labels", () => {
  it("formats file sizes and video lengths", () => {
    expect(formatFileSize(300)).toBe("1 KB");
    expect(formatFileSize(850 * 1024)).toBe("850 KB");
    expect(formatFileSize(1.4 * 1024 * 1024)).toBe("1.4 MB");
    expect(formatDuration(42)).toBe("0:42");
    expect(formatDuration(725.4)).toBe("12:05");
  });
});

describe("call records", () => {
  const record = (outcome, extra = {}) => JSON.stringify({ media: "audio", outcome, duration: 151, ...extra });

  it("parses only known outcomes", () => {
    expect(parseCallContent(record("completed"))).toEqual({ media: "audio", outcome: "completed", duration: 151 });
    expect(parseCallContent(record("exploded"))).toBeNull();
    expect(parseCallContent("not json")).toBeNull();
    expect(parseCallContent(record("missed", { media: "hologram" })).media).toBe("audio");
  });

  it("reads from the caller's side", () => {
    expect(describeCall(parseCallContent(record("completed")), true)).toEqual({ text: "Outgoing voice call · 2:31", missed: false });
    expect(describeCall(parseCallContent(record("missed")), true).text).toBe("Outgoing voice call · No answer");
    expect(describeCall(parseCallContent(record("declined", { media: "video" })), true).text).toBe("Outgoing video call · Declined");
    expect(describeCall(parseCallContent(record("busy")), true).text).toBe("Outgoing voice call · Busy");
  });

  it("reads from the other side: missed, cancelled and busy are all missed calls", () => {
    expect(describeCall(parseCallContent(record("completed")), false)).toEqual({ text: "Incoming voice call · 2:31", missed: false });
    for (const outcome of ["missed", "cancelled", "busy"]) {
      expect(describeCall(parseCallContent(record(outcome, { media: "video" })), false)).toEqual({ text: "Missed video call", missed: true });
    }
    expect(describeCall(parseCallContent(record("declined")), false).text).toBe("Declined voice call");
  });

  it("chat list and notifications use the same words", () => {
    expect(describeMessage("call", record("missed"))).toBe("Missed voice call");
    expect(describeMessage("call", record("missed"), { isMine: true })).toBe("Outgoing voice call · No answer");
    expect(describeMessage("call", "broken")).toBe("Call");
  });
});
