# OpenChat: full context (for saving into an AI assistant's memory)

State as of **2026-10-08**. Everything below comes from the code, `docs/` and measured test runs. Where something was **not measured**, it says so.
How to use: paste this whole file into Claude and say "save this as my project memory". A shorter, general write-up is in `docs/PROJECT_OVERVIEW.md`; the plan is `docs/PROJECT_PLAN.md`, the security review `docs/SECURITY.md`, deploy steps `docs/DEPLOY.md`, launch audit `docs/LAUNCH_AUDIT.md`.

---

## 1. Identity

- **Name:** OpenChat. **Live:** https://openchat-6cl5.onrender.com. **Repo:** GitHub `prashantdevelopment/OpenChat`, branch `main`.
- **Author:** Prashant Kumar, solo developer, building it to learn full-stack properly (frontend, backend, REST, database, real-time, cryptography, WebRTC, auth, security, UI craft).
- **Built:** 15 Aug 2026 to 2 Oct 2026 (7 weeks), 115 commits, 91 planned steps in 15 phases (A to N).
- **One line:** a free, private, end-to-end encrypted chat app for people across India: messages, photos, voice notes and calls are locked on the user's device, so only the other person can read them, not even the server.
- **Status:** live, in a **testing phase**. Sign-ups are capped (`MAX_USERS`, default 150 in code). The user has announced "first 100 users" in promo videos, so `MAX_USERS=100` should be set on Render to match (an env var, no code change).

## 2. Why it exists

1. Most chat apps need a phone number; giving it to strangers met online is risky.
2. "Private" often means "trust us": many servers can read messages, and a hacked server leaks chats.
3. Meeting new people across India is unsafe (apps that show who is online and where) or impossible (apps that need the other person's number).
4. Hindi and other Indian scripts are an afterthought in many apps.

**Concept:** open world (anyone can find anyone by username, no friend requests), encryption by default, India as the home screen (map of states: counts only, never who), no phone number, works in any browser or installed as a PWA.

## 3. What a user can do

- **Chat:** real-time 1:1 chat, online / typing / read ticks (read receipts can be turned off), unread counts, load older messages, delete for everyone (sender only, within 15 minutes, only if not read).
- **Media:** photos, videos, files (10 MB each), voice notes; all encrypted before upload. Photos are redrawn in the browser so camera and GPS metadata are dropped.
- **Calls:** voice and video, direct browser to browser (WebRTC), group calls up to 6 people (mesh), calls continue while navigating the app, reconnect after network loss (ICE restart). TURN relay (Cloudflare) for networks where direct connection fails.
- **Groups:** up to 50 members, invite-only (nobody is added without accepting), admins, mute, new group key when someone leaves, delete group.
- **Discover India:** SVG map of 36 states and union territories (Survey of India boundaries). Shows how many people are online per state (counts under 5 are hidden), never who. Browse people from a state, message them. Users can opt out of being listed.
- **Accounts:** email + 6-digit email code, or Google sign-in; stay logged in 60 days; see and end sessions on other devices; unlock with fingerprint/face (WebAuthn passkey with PRF); block and report; safety number (60 digits) to verify a contact; key-change warnings.
- **App:** installable PWA, Web Push notifications even when the app is closed (never contain message text), light "Jade" and dark "Black" themes, Hindi + English typography, works from 360 px phones up; a "Trying to reconnect" banner only when truly offline; phone keyboard shrinks the chat so the top bar stays visible.

## 4. How it works

### Encryption (Web Crypto API, no crypto library)
1. At sign-up the browser makes an **ECDH P-256 key pair**. The private key is wrapped with **AES-256-GCM** under a key from the user's **encryption password via PBKDF2-SHA-256 (600,000 rounds, 16-byte salt)**; the server enforces at least 100,000 rounds and stores only the locked blob. Unlocked, the key is non-extractable and kept in IndexedDB.
2. Two people derive one **conversation key**: ECDH(my private, their public) → **HKDF-SHA-256** (info = version + conversation id) → AES-256-GCM key. Each message gets a fresh random 96-bit IV; the sender id is authenticated data, so the server can't change who sent it.
3. **Files:** a fresh AES-256-GCM key per file; that key travels inside the encrypted message.
4. **Groups:** a random AES-256-GCM group key per "epoch", made in a member's browser; each member gets a copy locked with a key derived by ECDH between locker and recipient (HKDF, bound to group, epoch, recipient). New epoch when someone leaves; the server rejects messages with an old epoch.
5. **Calls:** WebRTC media is DTLS-SRTP; offer/answer/candidates are encrypted with the conversation key, so the server can't swap the DTLS fingerprint.
6. **Safety number:** SHA-512 over both public keys (sorted, domain-separated), shown as 60 digits. First key seen per contact is pinned on the device; a changed key blocks the composer and calls until verified.
7. **Passkey unlock (optional):** WebAuthn PRF gives a secret from device hardware; HKDF turns it into a key that locks a second copy of the private key. The server never sees the secret.

### Sending a message
type → browser derives the conversation key → encrypts → Socket.IO sends ciphertext → server checks the session and membership, stores ciphertext in MongoDB, relays it → the other browser decrypts. The server only ever sees ciphertext plus routing metadata.

### Architecture
```
Browser (React 19 + Vite + Web Crypto)
  ├─ REST /api  (httpOnly, SameSite=Strict session cookie)
  ├─ Socket.IO  (real-time: messages, typing, read, presence, call signalling)
  └─ WebRTC     (direct, encrypted media between browsers)
Express 5 server: Route → Controller → Service → Model
  ├─ MongoDB (Mongoose 9)  ← only ciphertext for messages
  ├─ Cloudinary            ← encrypted files (unreadable bytes)
  ├─ Web Push (VAPID) · Brevo (email codes) · Google OAuth · Cloudflare TURN
```
- **Identity** comes only from the verified server session (`req.user.userId`, `socket.userId`), never from request bodies. Permissions are checked on every request and socket event; outsiders get 403/404.
- One `AppError` class + a central error handler (`{ success: false, message }`). Input is validated on the server (ObjectId checks, type checks, allowlists, size limits).
- Server code: `server/src/{routes,controllers,services,models,middleware,storage,config,utils}` plus `socket.js`, `calls.js`, `groupCalls.js`, `presence.js`, `statePresence.js`, `session.js`, `rateLimit.js`, `clientApp.js`, `lifecycle.js`.
- In production the **same server serves the built React app** (one address, so the SameSite=Strict cookie works) with a strict **Content-Security-Policy**.
- **Models (11):** user, conversation (1:1 and groups), message, block, report, session, upload, emailCode, groupInvite, groupKeyEpoch, pushSubscription.
- **Client pages:** Landing, Login, Register, GoogleSignup, Unlock, Chat (list + conversation), Discover, Profile, Settings, NotFound. Calls are an overlay, not a page.

## 5. Technologies

| Layer | Used |
|---|---|
| Client | React 19.2, Vite 8, React Router 8, Tailwind CSS v4, Base UI (`@base-ui/react`), `class-variance-authority`, lucide-react, axios, socket.io-client, **GSAP 3.15** and **Motion 13** (animation), Lenis (smooth scroll), self-hosted fonts: Hanken Grotesk, JetBrains Mono, Noto Sans Devanagari |
| Server | Node 24, Express 5.2, Mongoose 9, Socket.IO 4, bcrypt, jsonwebtoken, helmet, cookie-parser, cors, dotenv, `web-push` 3.6, Cloudinary SDK |
| Database | MongoDB (Atlas free M0, Singapore) |
| Browser APIs | Web Crypto, IndexedDB, WebRTC, WebAuthn (PRF), Service Worker, Web Push, MediaRecorder, Canvas |
| Services | Render (free web service, Singapore), Cloudinary (files), Brevo (email API, free 300/day), Google OAuth 2.0 (authorization code + PKCE S256 + state + nonce), Cloudflare Realtime TURN (free to 1,000 GB/month), VAPID web push |
| Testing | Vitest + supertest (server), Vitest (client), Playwright (`playwright-core`, installed Edge) for browser E2E, axe for accessibility |
| Tooling | ESLint 10, npm workspaces (`client`, `server`), Render Blueprint (`render.yaml`) |
| Language | JavaScript only (no TypeScript) |

**Look:** "Jade" light theme (page `#F5F8F7`, text `#0E1A17`, jade `#0F766E`) and "J3 Black" dark theme (page `#000000`, accent `#2DD4BF`, own bubbles `#0F766E`); headings Hanken Grotesk bold; light by default with a dark toggle; app icon = white chat bubble on a jade tile. (Previous look "Ink & Paper" was replaced because it resembled Claude's brand.)

## 6. Performance and quality: what was measured

| Metric | Value | Source |
|---|---|---|
| Lighthouse (live, mobile, 2026-09-30) | **Accessibility 100, SEO 100, Best Practices 96, Performance 78** (landing page, throttled phone: largest paint 3.2 s, blocking time 0.5 s) | `docs/LAUNCH_AUDIT.md` |
| Production bundle (gzip) | main JS 58.3 kB, vendor 142.8 kB, React 60.2 kB, CSS 23.5 kB, Discover page chunk 4.4 kB | build output, 2026-10-02 |
| Accessibility | axe: no contrast issues in light or dark; keyboard and screen-reader tested | E2E `e2e-a11y` |
| Layout | no sideways scroll or overflow at 360, 390, 414, 768, 1024, 1440 px on every page; inputs 16 px+ (no iPhone zoom) | `e2e-audit` (110 checks) |
| Slow network | works on Slow 3G with loading states; offline banner and auto-reconnect | launch audit |
| Dependencies | `npm audit`: 0 vulnerabilities (server and client) | 2026-10-01 |
| Automated tests | **566 server + 88 client tests; 79 Playwright E2E suites**, all green in the last full regression (2026-10-02) | regression runs |
| Security review | OWASP Top 10:2025 / ASVS 5.0: 10 findings, 7 fixed, 2 accepted, 1 studied (forward secrecy) | `docs/SECURITY.md` |
| Launch audit | 34/34 applicable checks passed (after 4 fixes) | `docs/LAUNCH_AUDIT.md` |
| Size | about 5,800 lines server + 12,100 lines client; 58 REST endpoints in 11 route files | counted 2026-10-02 |

**Rate limits (in memory, per process):** all `/api`: 600 per minute per IP; login 30 per 15 min per IP; sign-up 10 per hour per IP; email codes 10 per hour per IP; password change 5 per 15 min per user; search 60 per minute; new chat 30 per minute; uploads 30 per minute; group invites 30 per 10 min; push test 5 per 10 min. Plus limits on socket events.

**Not measured (be honest about these):** no load test, no concurrent-user capacity figure, no message latency or throughput numbers, no real-phone test of the keyboard fix and push on iPhone, no multi-instance test. The app runs on **one** free Render instance (a free instance can sleep when idle and wake slowly: general behaviour of that plan, not measured here), so rate limits, presence and ringing calls live in one process's memory and a restart ends calls going on. Sessions are in MongoDB and survive restarts.

## 7. What is different from other apps

- vs **WhatsApp / Signal:** they are also end-to-end encrypted; OpenChat's difference is the **combination**: no phone number, meet new people safely by state, runs in the browser with nothing to install, India-first (map, Hindi + English).
- vs **Telegram / Instagram DMs / social and dating apps:** chats are encrypted by default (not only in "secret chats"); location shows only as aggregate counts per state (small counts hidden), never people.
- Built to be understood: every feature has two-user + outsider tests and mutation checks (code broken on purpose to prove the test fails).

**Honest limits:** the server sees metadata (who talks to whom, when, sizes, kinds, IP); no forward secrecy (a stolen password plus database could unlock old messages; studied, with Argon2id as the cheap next step); a malicious server could hand out a fake key on first contact (safety number and key-change detection are the defence); a compromised device or XSS can use the unlocked key; one server instance; account cap.

## 8. How it was built (process)

Plan first (`docs/PROJECT_PLAN.md`, `docs/blueprint.html`), then **one step at a time**: build, test (server tests on a test DB, browser E2E with two users + an outsider, mutation checks, screenshots), cleanup, mark done, then the user commits. A **full regression** (lint, client tests, production build, server tests, every E2E suite one at a time) runs at the end of every phase.
Phases: A stabilize core · B core product flow · C end-to-end encryption (before UI) · D design + app UI · E real-time features · F encrypted media · G calls · H India presence and discovery · I landing and motion · I2 premium redesign + PWA · J safety, security, launch · K auth, names, notifications, groups · L photos, unsend, clean deletes · M account cap + Jade/Black theme · N phone fixes (Discover back button, keyboard in chat).
Tests use only `openchat_test` / `openchat_e2e_test` databases; browser suites run on ports 5001/5174 so the user's dev servers (5000/5173) stay untouched; real keys (VAPID, TURN, Brevo, Google) are blanked in tests.

## 9. Config and deploy (names only, never values)

Server env: `PORT`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `NODE_ENV`, `STORAGE_DRIVER` (`local` | `cloudinary`), `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET`, `TRUST_PROXY` (Render: 1), `RATE_LIMITS` (never `off` in production), `CLOUDFLARE_TURN_KEY_ID/API_TOKEN`, `GOOGLE_CLIENT_ID/SECRET`, `BREVO_API_KEY`, `EMAIL_FROM`, `VAPID_PUBLIC_KEY/PRIVATE_KEY`, `MAX_USERS`. Secrets live only in `server/.env` locally and in Render's dashboard; never in `client/.env`, git, or chat.
Deploy: Render Blueprint (`render.yaml`): build `npm ci --include=dev && VITE_API_URL= npm run build`, start `npm start`, health check `/api/health`, region Singapore, free plan. Atlas M0 has no automatic backups (export now and then). Pending to go live with closed-app notifications: add the VAPID keys on Render.

## 10. Promo and writing assets that exist

In `brag-output/` (git-ignored): 29.5 s explainer in landscape and vertical (GSAP + Playwright + ffmpeg, "Connections" concept). In `brag-output-2026-10-02-173523/`: three short vertical clips (built from scratch, pinned video on a profile, first 100 users). Resume bullets, a reel script and a copy-paste brief are in `docs/PROJECT_OVERVIEW.md`.

## 11. How Prashant likes to work (for the assistant)

- Talks in **Hinglish**; wants teaching-style explanations (what, why, where the logic lives, data flow). Code, comments and docs stay in English.
- **Never run `git commit` or push:** give a commit checkpoint (files, tests, suggested message); Prashant commits.
- Secrets only in server env; never print values; never ask him to paste secrets in chat.
- Keep the existing architecture (JavaScript, Route → Controller → Service → Model, AppError + central handler). Plan-driven, one step at a time, tests with two users + an outsider, full regression per phase.
- Wants code short and clean (ponytail: no dead code, no speculative abstraction) without losing design quality, accessibility or tests.
- His reusable agent kit (rules, 56 skills, templates) lives at `C:\Users\impra\Desktop\agent\`, copied into each project's root.
