# OpenChat — Project Overview

> One file that explains OpenChat completely: what it is, why it exists, how it works, what makes it different, the numbers, resume points and a reel script.
> You can paste this whole file into any AI tool as context; section 11 is written for exactly that.

**Live:** https://openchat-6cl5.onrender.com · **Built by:** Prashant Kumar · **Built:** 15 Aug – 2 Oct 2026 (7 weeks, 115 commits)

---

## 1. In one line

**OpenChat is a free, private chat app for people across India: messages, photos, voice notes and calls that are locked on your own phone, so only the person you're talking to can read them — not even OpenChat's own server.**

## 2. The problem (why it exists)

1. **Most chat apps need your phone number.** Your number is personal; giving it to a stranger you just met online is risky.
2. **"Private" often means "trust us".** Many apps keep your messages in a form their company can read. If their server is hacked, your chats leak.
3. **Meeting new people across India is either unsafe or impossible.** Social apps show *who* is online and where (stalking risk). Chat apps only let you talk to people whose number you already have.
4. **Hindi and other Indian scripts are an afterthought** in many apps' design.

## 3. The idea (the concept)

- **Open world, no friend requests:** any registered user can find anyone by username and start a chat.
- **Locked on your device:** every message, photo, voice note, file and call is encrypted in the browser *before* it leaves the phone. The server only stores scrambled text.
- **India as the home screen:** a real map of India (Survey of India boundaries). Pick a state, see **how many** people are online there — **never who** — and message someone from that state.
- **No phone number, no app store:** sign up with email or Google, and it works in any browser. It can also be installed like an app (PWA) with notifications.

## 4. What it does (features)

| Area | What the user gets |
|---|---|
| Chat | Real-time 1:1 chat, online / typing / read ticks (read receipts can be turned off), unread counts, "load older messages", delete for everyone (within 15 min, if not read yet) |
| Media | Photos, videos, files (up to 10 MB each) and voice notes — all encrypted; photos lose their location data before upload |
| Calls | Voice and video calls, directly browser-to-browser; group calls up to 6 people; calls keep running while you move around the app; reconnect after a network drop |
| Groups | Groups up to 50 members, invite-only (nobody is added without accepting), admins, mute, a fresh group key when someone leaves |
| Discover India | Map of all 36 states/UTs, people online per state (counts under 5 are hidden), browse people by state, opt out of being listed |
| Account & safety | Email code or Google sign-in, stay logged in for 60 days, see and end sessions on other devices, unlock with fingerprint/face (passkey), block and report, safety number to verify a contact |
| App | Installable PWA, push notifications even when the app is closed (they never contain the message text), light (Jade) and dark (Black) themes, Hindi + English fonts, works from 360 px phones to big screens |

## 5. How it works (in easy words)

**The lock and key idea.** Every user has a pair of keys made inside their own browser: a *public* key (like an open padlock you can hand to anyone) and a *private* key (the only key that opens it). The private key never leaves the device unlocked; the copy kept on the server is itself locked with your password.

**Sending a message, step by step:**
1. You type "Haan, 7 baje".
2. Your browser combines *your* private key with *Rahul's* public key and gets a secret that only you two can make (ECDH). From it comes one key for this conversation.
3. The message is locked with that key (AES-256-GCM) on your phone.
4. The server receives scrambled text like `ef4bfacdd6d0…`, saves it and passes it on in real time (Socket.IO). It cannot read it.
5. Rahul's browser makes the same secret from *his* private key and *your* public key, and unlocks the message.

**Calls** go directly between the two browsers (WebRTC). Even the call setup messages are encrypted, so the server can't secretly sit in the middle.

**Discover** only ever sends numbers per state ("Kerala: fewer than 5 online"), never names or locations of people.

### Architecture

```
Browser (React 19 + Vite, Web Crypto API)
   │  REST /api (httpOnly session cookie)        │  WebSocket (Socket.IO)        │  WebRTC (direct, encrypted)
   ▼                                              ▼                               ▼
Express 5 API  ── Route → Controller → Service → Model ──►  MongoDB (Mongoose 9)     other user's browser
   │                                                        (only scrambled messages)
   └─► Cloudinary (encrypted files) · Web Push (notifications) · Brevo (email codes) · Google OAuth
```

- **Client:** React 19, Vite, React Router, Tailwind CSS v4, Base UI, GSAP + Motion (animations), Socket.IO client, Web Crypto API (no crypto library).
- **Server:** Node 24, Express 5, Mongoose 9 (MongoDB), Socket.IO 4, bcrypt, helmet, rate limits, web-push.
- **Security model:** identity always comes from the server session (never from data the browser sends); permissions checked on every request; one error type and one central error handler; strict Content-Security-Policy in production.
- **Hosting:** one Render web service (server also serves the built app), MongoDB Atlas.

## 6. What makes it different

| | OpenChat | Typical chat apps | Typical social / dating apps |
|---|---|---|---|
| Needs a phone number | **No** (email or Google) | Yes, usually | Often |
| Install needed | **No**, works in the browser (optional install) | Yes | Yes |
| Can the company read your messages | **No**, encrypted on your device by default — for chats, groups, files and calls | Depends on the app (some only in special "secret" chats) | Usually yes |
| Talk to new people | **Yes**, by username or by state | Only if you have their number | Yes |
| Shows where people are | **Only counts per state, never who** (and small counts hidden) | — | Often names, distance or exact location |
| Made for India | Map of India, Hindi + English typography, works on small cheap phones | General | General |

**The honest way to say it:** WhatsApp and Signal are also end-to-end encrypted. OpenChat's difference is the *combination*: that level of privacy, **plus** no phone number, **plus** a safe way to meet people across India, **plus** it runs in any browser.

**Honest limits (good for interviews):** the server still sees *metadata* (who talks to whom and when); there is no forward secrecy yet (a stolen password + database could unlock old messages — studied and documented in `docs/SECURITY.md`); it runs on one server, capped at 150 accounts for now.

## 7. How it was built (engineering process)

- **Planned first:** a project plan, a visual blueprint and an architecture, then **91 small steps in 15 phases** (A → N), one step at a time.
- **Every step tested before "done":** server tests on a separate test database, real-browser end-to-end tests with **two users plus an outsider** (the outsider must be refused), and **mutation checks** (the code was broken on purpose to prove each test can fail).
- **Full regression after every phase:** lint → client tests → production build → server tests → all browser suites, one at a time.
- **Security review** against OWASP Top 10:2025 and ASVS 5.0: 10 findings recorded, 7 fixed, the rest accepted or studied with reasons.
- **Encryption came before the UI** (Phase C), so every later feature (media, calls, groups, push) was built on encrypted data from day one.

## 8. Numbers (all measured, Oct 2026)

| What | Number |
|---|---|
| Build time | 7 weeks (15 Aug – 2 Oct 2026), 115 commits |
| Plan | 91 steps in 15 phases |
| Code | ~5,800 lines server + ~12,100 lines client (JavaScript) |
| API | 58 REST endpoints in 11 route groups, 11 data models, real-time events over Socket.IO |
| Automated tests | **566 server tests** (36 files) + **88 client tests** |
| Browser E2E | **79 Playwright suites** (two users + an outsider), all green in the last full regression |
| Encryption | ECDH P-256 + HKDF + AES-256-GCM; private key locked with PBKDF2 (**600,000 rounds**); 60-digit safety numbers |
| Limits | groups up to **50** members, group calls up to **6**, files up to **10 MB**, accounts capped at **150** (configurable) |
| Coverage | **36** states and union territories on the map |
| Quality | Lighthouse (mobile, live): **Accessibility 100, SEO 100**; `npm audit`: **0** vulnerabilities |
| Security review | 10 findings → 7 fixed, 2 accepted, 1 studied (forward secrecy) |

## 9. Resume content

**Title line:**
OpenChat — End-to-end encrypted real-time chat app for India (MERN, Socket.IO, WebRTC, Web Crypto) · [live link]

**Bullets (pick 3–5):**
- Built a full-stack, end-to-end encrypted chat platform (React 19, Express 5, MongoDB, Socket.IO) with messages, media, voice notes, 1:1 and group calls, groups up to 50 members and push notifications; deployed as an installable PWA.
- Designed browser-side encryption with the Web Crypto API (ECDH P-256 → HKDF → AES-256-GCM, private keys protected by PBKDF2 at 600,000 rounds), so the server stores only ciphertext for text, files, group keys and call signalling.
- Implemented peer-to-peer voice/video calls with WebRTC (1:1 and 6-person mesh group calls) with encrypted signalling, background calls and ICE-restart reconnection.
- Built a privacy-first "Discover India" feature on official Survey of India boundaries for all 36 states/UTs, showing only aggregated online counts (counts under 5 hidden), never identities.
- Wrote 650+ automated tests (566 server, 88 client) and 79 Playwright end-to-end suites with multi-user + outsider scenarios and mutation checks; ran a full regression after each of 15 development phases.
- Secured the app against the OWASP Top 10:2025 / ASVS 5.0: database-backed sessions, Google OAuth with PKCE, passkey unlock (WebAuthn PRF), rate limiting, strict CSP, magic-byte upload checks; Lighthouse Accessibility 100 and SEO 100, 0 npm audit vulnerabilities.

**One-line version (for a short resume):**
End-to-end encrypted chat app for India (MERN + Socket.IO + WebRTC): encrypted messages, media and calls, groups, PWA push; 650+ unit/integration tests and 79 E2E suites; Lighthouse a11y/SEO 100.

**Skills shown:** React, Node.js, Express, MongoDB/Mongoose, Socket.IO, WebRTC, Web Crypto API, OAuth 2.0/OIDC, WebAuthn, PWA/Service Workers/Web Push, Tailwind CSS, GSAP, Vitest, Playwright, OWASP security, accessibility.

**Interview answers in one breath:**
- *Why encrypt in the browser?* So a hacked server or database leaks only scrambled text.
- *How do two people get the same key without sending it?* ECDH: each combines their own private key with the other's public key and gets the same secret.
- *Hardest part?* Groups: when someone leaves, a new group key is made in a member's browser and handed to each remaining member, locked for them alone.
- *How did you know it works?* Every step had multi-user browser tests, and mutation checks proved the tests fail when the code is broken.

## 10. Reel script (about 30–40 seconds)

**Format:** vertical 1080×1920. Use `brag-output/brag-vertical.mp4` as B-roll, or screen-record the live app. Voice-over in Hinglish, on-screen text in English.

| Time | On screen | Voice-over |
|---|---|---|
| 0–3 s | **"Is your chat really private?"** — a message bubble turning into scrambled text | "Kya aapki chat sach mein private hai?" |
| 3–7 s | Phone number input box with a red cross | "Zyada tar apps aapka phone number maangte hain… aur kuch to aapke messages khud padh sakte hain." |
| 7–11 s | OpenChat logo + **"I built OpenChat."** | "Isliye maine banaya — OpenChat." |
| 11–17 s | The message travelling: your phone → server (scrambled) → Rahul's phone | "Har message aapke phone pe hi lock hota hai. Server ko sirf ye scrambled text dikhta hai. Sirf Rahul hi use khol sakta hai — hamara server bhi nahi." |
| 17–23 s | The India map, a state tapped, "fewer than 5 online" | "Aur naye log? India ka map kholo, state chuno — kitne log online hain dikhta hai, kaun hain kabhi nahi." |
| 23–28 s | Quick cuts: photo, voice note, video call, group | "Photos, voice notes, video calls, groups — sab encrypted. Hindi aur English dono mein." |
| 28–33 s | **"No phone number · Works in your browser · Free"** | "Na phone number, na app download. Bas browser kholo." |
| 33–38 s | URL `openchat-6cl5.onrender.com` + "Link in bio" | "Link bio mein hai — try karo aur batao kaisa laga!" |

**Caption:** Built an end-to-end encrypted chat app for India 🇮🇳 No phone number, works in your browser, and not even the server can read your messages. Map of India to meet people by state — you see how many are online, never who. Link in bio.
**Hashtags:** #buildinpublic #webdevelopment #mernstack #privacy #madeinindia #reactjs #coding

**Developer-angle version (for LinkedIn / tech audience), 3 lines to add at the end:**
"Under the hood: React, Express, MongoDB, Socket.IO aur WebRTC. Encryption browser ke Web Crypto API se — ECDH aur AES-256. 650 se zyada tests aur 79 browser test suites — har feature do users aur ek outsider ke saath test hua."

## 11. Context brief for AI tools (copy-paste this block)

```
PROJECT: OpenChat — https://openchat-6cl5.onrender.com
AUTHOR: Prashant Kumar (solo full-stack developer), built 15 Aug – 2 Oct 2026, 115 commits.

WHAT: A free, end-to-end encrypted, real-time chat web app (installable PWA) for people across India.
Users sign up with email or Google (no phone number), find anyone by username (no friend requests),
and chat with messages, photos, videos, files, voice notes, 1:1 and group voice/video calls, and groups.

WHY: Most chat apps need a phone number, some can read your messages, and social apps that help you meet
new people expose who is online and where. OpenChat gives strong privacy without a phone number, plus a
safe way to meet people by state.

KEY IDEAS:
- Encryption happens in the browser (Web Crypto API). Each user has an ECDH P-256 key pair; the private key
  is stored on the server only after being locked with the user's password (PBKDF2, 600,000 rounds, AES-256-GCM).
  Two users derive a shared conversation key (ECDH -> HKDF-SHA-256 -> AES-256-GCM). The server stores only ciphertext.
- Files get their own AES key, sent inside an encrypted message. Groups use a random group key per "epoch",
  re-made when a member leaves, delivered to each member encrypted for them alone.
- Calls are WebRTC (DTLS-SRTP), direct between browsers; signalling is encrypted with the conversation key.
  Group calls: mesh, up to 6 people.
- Safety numbers (60 digits, SHA-512 of both public keys) and key-change detection protect against key swaps.
- "Discover India": map of all 36 states/UTs (Survey of India boundaries) shows only how many people are online
  per state (counts under 5 hidden), never who; users can opt out.
- Push notifications (Web Push/VAPID) never contain message text.
- Honest limits: server sees metadata (who talks to whom, when); no forward secrecy yet (documented);
  single server instance; accounts capped at 150 for now.

STACK: React 19, Vite, React Router, Tailwind CSS v4, Base UI, GSAP, Motion, Socket.IO client | Node 24,
Express 5, Mongoose 9 / MongoDB, Socket.IO 4, bcrypt, helmet, rate limiting, web-push | Cloudinary (encrypted files),
Brevo (email codes), Google OAuth 2.0 (PKCE, state, nonce), WebAuthn passkeys (PRF) | Render + MongoDB Atlas.
Architecture: Route -> Controller -> Service -> Model; identity only from the server session; central error handler;
strict Content-Security-Policy.

QUALITY: 566 server tests + 88 client tests (Vitest), 79 Playwright end-to-end suites with two users + an outsider,
mutation checks, full regression after each of 15 phases (91 planned steps). OWASP Top 10:2025 / ASVS 5.0 review
(10 findings, 7 fixed). Lighthouse mobile: Accessibility 100, SEO 100. npm audit: 0 vulnerabilities.

LOOK: "Jade" light theme (#F5F8F7 background, #0F766E jade) and "Black" dark theme; Hanken Grotesk + Noto Sans Devanagari.
```
