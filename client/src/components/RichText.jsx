import { parseRichText } from "../lib/richText.js";

// A message's text with clickable links and WhatsApp's marks (*bold*,
// _italic_, ~struck~, `code`).
const RichText = ({ children }) =>
  parseRichText(children).map((piece, i) => {
    switch (piece.type) {
      case "link":
        return (
          <a key={i} href={piece.text} target="_blank" rel="noopener noreferrer nofollow" className="text-current decoration-current decoration-1">
            {piece.text}
          </a>
        );
      case "bold":
        return <strong key={i}>{piece.text}</strong>;
      case "italic":
        return <em key={i}>{piece.text}</em>;
      case "struck":
        return <s key={i}>{piece.text}</s>;
      case "code":
        return (
          <code key={i} className="rounded bg-current/10 px-1 text-[0.9em]">
            {piece.text}
          </code>
        );
      default:
        return piece.text;
    }
  });

export default RichText;
