# Encounter

This is Lilith Yu's final build for VIS 2489 (Harvard GSD): an interaction design build and demo of a proposed new verb, *encounter*.

The idea changed on 29 November 2026. Encounter is now a way to steer toward different perspectives on whatever web page you are reading, with real articles found with an LLM. It is a Chrome extension, entered by clicking its toolbar icon.

- **SPEC.md** (version 2) is the source of truth for what to build. Read it fully before you change anything.
- **docs/SPEC-v1-shared-field.md** is the earlier spec (one shared, hand-curated field). It is kept for reference only. Don't build from it.
- **reference/encounter-space.html** is the single-file prototype. It is still the reference for movement, the enter/exit transition, meet logic, the reading panel and the look. Don't redesign them.
- **docs/proposal-rough-draft.md** is the written argument from before the change. Whether it is revised is Lilith's call (SPEC.md section 10).

## Layout (11 December 2026)
- The garden is the main build: `index.html` and `src/places/`. It is the extension's new tab page.
- The earlier field (`field.html`, `src/main.tsx`, `src/ui`, `src/engine`, `src/world`) is an archive. Don't build on it.
- `places.html` only redirects old addresses to the main page.

## Open points
- SPEC.md marks undecided things **Open**. They are Lilith's design decisions. Don't build on a guess and don't fill them in; ask.

## Rules (SPEC.md section 3)
- The walker decides *which way* to go. A feed never decides what comes next.
- Articles are real. No made-up articles, and every link must lead to a page that exists.
- An LLM is part of the core experience. What exactly it does is Open.
- Kept from version 1 unless Lilith says otherwise:
  - No ranking by engagement, and no counts, likes or "popular" anywhere.
  - Every thing says why it is where it is.
  - Nothing related to commerce.
  - No real geography.
- No longer rules as written (their restatement is Open): "one shared world, no personalization" and "people decide what is there".
- Other people are kept but are not the main thing. The first prototype is for one person. "Paths, plants and gathering spots fade without use" belongs to that shared layer and waits with it.

## Working style
- The version 2 milestone list is not set yet (SPEC.md section 9). Lilith sets it. Once it exists, build the "Must" milestones in order and show a short plan before each one.
- Version 1 milestones 5 (dig) and 6 (exit summary) are on hold. Don't build them unless asked.
- Keep tuning numbers (radii, decay rates, thresholds) as named constants in one config file.
- Ask before adding a dependency that isn't named in SPEC.md section 6.
- For secrets, don't commit any keys (LLM, search, Supabase), and don't ship a key inside the extension. Use `.env.local` and provide `.env.example`.
