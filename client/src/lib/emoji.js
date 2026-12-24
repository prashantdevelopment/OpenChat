// The emoji picker's list: the ones people send most, by group. The emoji
// themselves are drawn by the device, so nothing is downloaded.
const list = (text) => text.trim().split(/\s+/);

export const EMOJI_GROUPS = [
  {
    label: "Smileys",
    icon: "😀",
    emoji: list(`😀 😃 😄 😁 😆 😅 😂 🤣 🥲 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 😞 😔 😟 😕 🙁
      😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😱 😨 😰 😥 😓 🫣 🤗 🫡 🤔 🫢 🤭 🤫 🤥 😶 😐 😑 😬 🫠 🙄 😯 😦 😧 😮 😲 🥱 😴 🤤 😪 😵 🤐 🥴 🤢 🤮 🤧 😷 🤒 🤕
      🤑 🤠 😈 👿 👻 💀 👽 🤖 💩 😺 😸 😹 😻 😼 😽 🙀 😿 😾`),
  },
  {
    label: "People",
    icon: "👋",
    emoji: list(`👋 🤚 🖐️ ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 👂 👃 🧠 👀 👁️ 👅 👄
      👶 🧒 👦 👧 🧑 👨 👩 🧓 👴 👵 👮 🧑‍⚕️ 🧑‍🎓 🧑‍🏫 🧑‍🌾 🧑‍🍳 🧑‍💻 🤷 🤦 🙋 🙆 🙅 💁 🙇 💃 🕺 🚶 🏃 🧘 👫 👬 👭 💏 💑 👪`),
  },
  {
    label: "Hearts",
    icon: "❤️",
    emoji: list(`❤️ 🧡 💛 💚 🩵 💙 💜 🤎 🖤 🩶 🤍 🩷 💔 ❤️‍🔥 ❤️‍🩹 💕 💞 💓 💗 💖 💘 💝 💟 💯 💢 💥 💫 💦 💨 💬 💭 💤 ✨ ⭐ 🌟 🔥 ✅ ❌ ❓ ❗ ‼️ ⚠️ 🚫 ♻️ 🔴 🟠 🟢 🔵 🟣 ⚫ ⚪`),
  },
  {
    label: "Nature",
    icon: "🌺",
    emoji: list(`🐶 🐱 🐭 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🦜 🦚 🦅 🦉 🐺 🐴 🐝 🦋 🐌 🐞 🐢 🐍 🐙 🐠 🐬 🐳 🐊 🐅 🐘 🐪 🐄 🐐 🐓 🐾
      🌵 🌴 🌳 🌱 🌿 ☘️ 🍀 🍁 🍂 🌾 💐 🌷 🪷 🌹 🥀 🌺 🌸 🌼 🌻 🌞 🌝 🌚 🌙 🌍 ☀️ ⛅ 🌧️ ⛈️ 🌈 ❄️ ⛄ 🌊`),
  },
  {
    label: "Food",
    icon: "☕",
    emoji: list(`🍎 🍊 🍋 🍌 🍉 🍇 🍓 🥭 🍍 🥥 🍅 🍆 🥑 🌶️ 🥒 🧅 🥔 🍞 🫓 🧀 🥚 🍳 🍗 🍔 🍟 🍕 🌭 🥪 🌮 🌯 🥗 🍝 🍜 🍲 🍛 🍚 🥟 🍢 🍦 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 🍯 🍿 ☕ 🍵 🧋 🥤 🧃 🥛 🍺 🍻 🥂 🍷 🍽️`),
  },
  {
    label: "Fun and travel",
    icon: "🎉",
    emoji: list(`🎉 🎊 🎈 🎁 🪔 🎆 🎇 🪁 🏏 ⚽ 🏀 🏸 🎾 🏆 🥇 🎮 🎲 🎯 🎨 🎬 🎤 🎧 🎵 🎶 🎸 🥁 📷 🚗 🛺 🚌 🚆 🚲 🛵 🏍️ ✈️ 🚀 🚢 🏠 🏢 🏫 🏥 🛕 🕌 ⛪ 🗺️ 🏖️ 🏔️ 🌃`),
  },
  {
    label: "Things",
    icon: "💡",
    emoji: list(`📱 💻 ⌚ 📺 🔋 🔌 💡 🔦 💸 💵 💰 💳 🛒 🛍️ 👕 👗 👟 👓 💍 👑 🎒 📚 📖 ✏️ 📝 📅 📌 📎 ✂️ 🔒 🔑 🔨 🧹 🛏️ 🚿 💊 💉 📞 ✉️ 📦 📰 🔔 🔕 ⏰ ⏳ 🔍 🇮🇳 🏁 🚩`),
  },
];

const RECENT_KEY = "openchat-emoji";
const RECENT_COUNT = 16;
export const recentEmoji = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT_KEY));
    return Array.isArray(saved) ? saved.filter((emoji) => typeof emoji === "string").slice(0, RECENT_COUNT) : [];
  } catch {
    return [];
  }
};
export const rememberEmoji = (emoji) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([emoji, ...recentEmoji().filter((item) => item !== emoji)].slice(0, RECENT_COUNT)));
  } catch {
    // Not remembered, nothing else to do.
  }
};
