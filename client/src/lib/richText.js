// Turns a message's text into pieces to draw: links become clickable, and
// WhatsApp-style marks work: *bold*, _italic_, ~struck~, `code`.
// Only http(s) links, never javascript: or others. A pure function.
const TOKEN =
  /(https?:\/\/[^\s<>"]+)|`([^`\n]+)`|(?<![\p{L}\p{N}*])\*(\S(?:[^*\n]*\S)?)\*(?![\p{L}\p{N}*])|(?<![\p{L}\p{N}_])_(\S(?:[^_\n]*\S)?)_(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}~])~(\S(?:[^~\n]*\S)?)~(?![\p{L}\p{N}~])/gu;

export const parseRichText = (text) => {
  const pieces = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    let [whole, url, code, bold, italic, struck] = match;
    if (url) {
      // "(see https://a.in/x)." : the closing bracket and full stop aren't part of it.
      url = url.replace(/[.,!?;:'"]+$/, "");
      if (url.endsWith(")") && !url.includes("(")) url = url.slice(0, -1).replace(/[.,!?;:'"]+$/, "");
      if (!URL.canParse(url)) continue;
      whole = url;
    }
    if (match.index > last) pieces.push({ type: "text", text: text.slice(last, match.index) });
    pieces.push(url ? { type: "link", text: url } : code ? { type: "code", text: code } : bold ? { type: "bold", text: bold } : italic ? { type: "italic", text: italic } : { type: "struck", text: struck });
    last = match.index + whole.length;
  }
  if (last < text.length) pieces.push({ type: "text", text: text.slice(last) });
  return pieces;
};

// One to three emoji and nothing else: shown large, without a bubble.
export const isJumboEmoji = (text) => {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 40 || !/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200D|\uFE0F|\s)+$/u.test(trimmed)) return false;
  return [...new Intl.Segmenter().segment(trimmed.replace(/\s+/g, ""))].length <= 3;
};
