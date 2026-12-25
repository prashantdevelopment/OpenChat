import { INDIAN_STATES } from "../../../shared/indian-states.js";

// How a person is named on screen: their name, Instagram-style, with the
// @username as the small line under it. Accounts from before names existed
// have none, so the username stands in.
export const displayName = (user) => user?.name || user?.username || "";

export const handle = (user) => (user?.username ? `@${user.username}` : "");

// "kerala" -> "Kerala"; undefined for no (or an unknown) state.
export const stateName = (code) => INDIAN_STATES.find((state) => state.code === code)?.name;

// A colour of their own for everyone without a photo, and for their name in a
// group. The same name always gets the same one. fill: behind white letters
// (4.5:1 or more); ink: as text on a light and on a dark bubble.
const COLOURS = [
  { fill: "#0E6E5C", ink: ["#0E6E5C", "#66D3BD"] },
  { fill: "#74418F", ink: ["#74418F", "#D9ABF2"] },
  { fill: "#3F6B1E", ink: ["#3F6B1E", "#A3D67E"] },
  { fill: "#8F2F73", ink: ["#8F2F73", "#F2A6DA"] },
  { fill: "#4C5C6B", ink: ["#4C5C6B", "#B4C6D8"] },
  { fill: "#8C4A22", ink: ["#8C4A22", "#EDB08A"] },
  { fill: "#0F5B66", ink: ["#0F5B66", "#7FCBD6"] },
  { fill: "#5B4A8A", ink: ["#5B4A8A", "#C3B4F0"] },
  { fill: "#5E5A3C", ink: ["#5E5A3C", "#CBC7A4"] },
  { fill: "#6B4A3A", ink: ["#6B4A3A", "#DDB5A1"] },
];
const colourOf = (name = "") => COLOURS[[...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) >>> 0, 7) % COLOURS.length];
export const avatarColour = (name) => colourOf(name).fill;
export const nameColour = (name) => `light-dark(${colourOf(name).ink.join(", ")})`;

// Up to two letters: "Riya Nair" -> "RN". One in other scripts, where a letter
// is wider: "प्रिया शर्मा" -> "प्रि" (whole letters, not half ones).
export const initials = (name = "") => {
  const words = name.trim().split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  const first = (word) => [...new Intl.Segmenter().segment(word)][0].segment.toLocaleUpperCase();
  if (words.length === 0) return "?";
  return words.length === 1 || !/^\p{Script=Latin}/u.test(words[0]) ? first(words[0]) : first(words[0]) + first(words.at(-1));
};
