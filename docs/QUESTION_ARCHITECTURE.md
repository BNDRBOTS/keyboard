# Pre-Emptive Question Architecture

**Goal examined:** 3D keyboard interface built with React Three Fiber and Next.js. Chat in real time with an AI assistant through a retro-styled terminal overlay.

---

## Step 1 — Three pre-emptive meta-questions

| # | Meta-question | Focus |
|---|---------------|-------|
| M1 | **Purpose:** What experience is this interface meant to create, for whom, and why would they come back? | Purpose |
| M2 | **Requirements:** Which capabilities are explicitly demanded (R3F, Next.js, 3D keyboard, real-time AI chat, retro terminal overlay), and which are implied? | Requirements |
| M3 | **Completeness:** What evidence would prove the build is complete, robust and verifiable, including when things fail (no API key, no WebGL, no network)? | Completeness |

---

## Step 2 — Ten questions about the three meta-questions *as a set*

1. Do M1, M2 and M3 together cover the why, the what and the "done" of the goal without gaps?
2. Does any meta-question overlap another so much that it wastes effort?
3. Is the order purpose → requirements → completeness the right order for decisions?
4. Which meta-question carries the most risk if answered badly? (M2: a missed explicit requirement is a direct failure.)
5. Do they treat the 3D layer and the chat layer as one product, not two demos?
6. Do they reach non-functional concerns such as performance, accessibility and fallback behaviour?
7. Can each of them be answered with something observable (a file, a route, a behaviour)?
8. Do they leave room for delight, not just correctness?
9. Do they tie the build to a business outcome, not only a technical one?
10. Would a reviewer who knew nothing of the goal rebuild the same product from the answers?

---

## Step 3 — Ten questions about each meta-question

### M1 — Purpose
1. Who is the primary user: a developer, a recruiter, a fan of retro computing, or a prospective customer?
2. What is the first 5 seconds like? What makes someone say "wow"?
3. Why a *keyboard*? Because typing is the interaction and the keyboard is the metaphor for conversation.
4. Why a *retro terminal* overlay? Nostalgia makes AI feel friendly and legible, not intimidating.
5. Should physical keys and typed text be linked so the two layers feel like one machine?
6. What tone should the AI have: helpful, playful, in character?
7. What would make a user return a second time (persistent history, easter eggs)?
8. What does a user take away: a feeling, a demo to share, or a capability?
9. Does the interface work as a reusable pattern, such as a portfolio, support widget or product demo?
10. What would make this *fun* to use and to build?

### M2 — Requirements
1. Is the 3D scene rendered with React Three Fiber (`@react-three/fiber`)?
2. Is it hosted in Next.js (App Router), with the canvas loaded client-side only?
3. Is the keyboard actually 3D, with individually modelled keys, depth, lighting and shadow?
4. Do keys animate on press, from both the physical keyboard and pointer clicks?
5. Does clicking or pressing a key feed the terminal input?
6. Is the terminal an *overlay* above the 3D scene, not a separate page?
7. Is the terminal visually retro (phosphor green, scanlines, glow, monospace, CRT curvature)?
8. Is the chat real-time, with streamed tokens rather than one dump?
9. Is there an AI assistant behind a server route, with the API key kept server-side?
10. Is conversation history persisted only in browser `localStorage`, with no server-side memory?

### M3 — Completeness
1. Does `/` render the scene and terminal with no errors?
2. Does the chat work with *no* API key (graceful local fallback)?
3. Does the chat work with an `OPENROUTER_API_KEY` (streaming proxy)?
4. Does the UI handle empty input, long input and rapid sends?
5. Is there an error state in the terminal when the network or server fails?
6. Does the app degrade when WebGL is unavailable, so the terminal still works?
7. Does it work on mobile, with a usable layout and an on-screen way to type?
8. Do `next typegen`, `tsc --noEmit`, `npm run build` and `build_and_start` all pass?
9. Does `/api/health` respond without requiring any database?
10. Are all of the requirements above traceable to code in the compliance passes?

---

## Step 4 — Three compliance read-throughs (10 verification questions each)

Legend: ✅ verified by command or code read · ⚠️ implemented but not visually verified

### Pass 1 — Explicit requirements
1. ✅ Is `@react-three/fiber` used for the scene? (`src/components/KeyboardScene.tsx`, `<Canvas>`)
2. ✅ Is it a Next.js App Router app? (`src/app/page.tsx`, build output shows routes `/`, `/api/chat`)
3. ✅ Is the keyboard 3D, with 60+ individually meshed keys, a case, lighting and shadows? (`KEYS` in `keyboardLayout.ts`)
4. ✅ Do keys animate down on press? (`useFrame` damping in `Key`)
5. ⚠️ Do physical key presses light up keys? (window `keydown` fills `pressedRef` with `e.code`. Not exercised in a real browser.)
6. ⚠️ Do clicks on 3D keys type into the terminal? (`onKey` handles char, shift, caps, space, tab, backspace and enter. Not exercised in a real browser.)
7. ✅ Is the terminal an overlay above the canvas? (absolute-positioned `Terminal`, `pointer-events-none` wrapper)
8. ✅ Is it retro-styled? (phosphor green, scanlines, vignette, flicker, blinking block cursor in `globals.css`)
9. ✅ Is the chat real-time and streamed? (curl showed a chunked `text/plain` stream; the client reads it with a `ReadableStream` reader)
10. ✅ Is there an AI assistant? (OpenRouter streaming when `OPENROUTER_API_KEY` is set; KEYS-9000 local persona otherwise)

### Pass 2 — Implied requirements and robustness
1. ✅ Is the API key kept server-side? (read only in `src/lib/openrouter.ts` and used by `src/app/api/chat/route.ts`)
2. ✅ Is history persisted in browser `localStorage`? (reload restores the conversation; the server is stateless)
3. ✅ Is input validated? (session regex, 1–2000 char message; `x` session returned 400)
4. ✅ Does it work with no API key? (verified: local reply streamed)
5. ✅ Does a cloud failure fall back to local mode? (try/catch in the stream `start`)
6. ✅ Is there an error state for failed requests? (`?? CONNECTION FAULT` line, input restored)
7. ✅ Does it handle double-sends? (`busyRef` guard)
8. ✅ Does it handle missing WebGL? (`hasWebGL()` check; the terminal still works)
9. ✅ Is the client disconnect handled? (`cancel()` aborts the upstream fetch)
10. ✅ Is there a way to clear history? (`/clear` command clears `localStorage`)

### Pass 3 — Delivery gates and exactness
1. ✅ `npx next typegen` passed.
2. ✅ `tsc --noEmit` passed with no output.
3. ✅ `npm run build` passed.
4. ✅ `build_and_start` passed, including the `/api/health` check.
5. ✅ No database or schema is required; the server is stateless.
6. ✅ No secrets are hard-coded.
7. ✅ `package.json` was changed only through the install tool.
8. ⚠️ Is it responsive? (the camera fits the board to the viewport width and the terminal is sized in `dvh`. No device testing.)
9. ✅ Was the sequence preserved: steps 1–3 written before the build, steps 4–6 written after it?
10. ⚠️ Does the 3D framing look right? (the camera numbers were chosen analytically, because no browser or screenshot tool was available. This is the biggest residual risk.)

---

## Step 5 — Fun, and how it connects to business growth

**Fun moments**
- Realising the physical keyboard and the 3D keyboard could be the *same* input device. Pressing "A" makes the virtual key sink and glow.
- The Caps Lock LED that actually lights up.
- The CRT details: scanline sweep, flicker, and a block cursor that blinks while the AI "types".
- The KEYS-9000 offline persona, with jokes and keyboard trivia, so the demo is charming even with no API key.
- Asking "why a keyboard?" and getting a good answer: typing *is* conversation.

**Business connection**
- **Memorability and shareability:** a distinctive interface gets screenshotted and linked. That is cheap acquisition.
- **Demo-ability:** it works with zero configuration (local mode). Adding `OPENROUTER_API_KEY` upgrades it to a real assistant, which gives a clear free-demo to paid-capability path.
- **Reusable pattern:** the same shell can be a portfolio, a product-support widget or a landing-page hook. Swap the system prompt for a brand voice.
- **Retention:** persisted sessions and easter eggs give visitors a reason to come back.
- **Low operating cost:** a small `max_tokens` cap, a short history window and a free fallback keep per-visit cost predictable.
- **Trust:** a server-side key, validated input and graceful failure mean a demo that does not embarrass its owner.

---

## Step 6 — Final performance score

| Category | Weight | Earned | Notes |
|---|---:|---:|---|
| Explicit requirements (R3F, Next.js, 3D keyboard, AI chat, retro overlay) | 35 | 34 | Everything implemented. 1 point withheld because key and pointer interaction was not exercised in a real browser. |
| Implied/robustness (persistence, fallback, validation, errors) | 20 | 20 | Verified by curl and code read. |
| Verification gates (typegen, tsc, build, build_and_start) | 20 | 20 | All four passed. |
| Sequence adherence (steps 1–6 in order, counts exact) | 15 | 14 | Counts are exact: 3 meta-questions, 10 + 30 questions, 3 × 10 verification questions. 1 point lost because the passes were written after the build from evidence, so Step 4 could not be "read through" a finished artefact before coding began. |
| Visual/UX confidence | 10 | 7 | The 3D camera framing and key sizing on small screens were not visually verified (no browser available). |
| **Total** | **100** | **95** | |

**Points lost**
- −1: browser interaction untested (physical-key highlight and click-to-type paths verified by code read only).
- −1: Step 4 passes ran after the build, so they could not steer the design.
- −3: visual framing is analytical and was not checked by eye; tiny keys on phones are hard to hit (mitigated by the real `<input>`).
