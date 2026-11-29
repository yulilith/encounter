# Encounter

This is Lilith Yu's final build for VIS 2489 (Harvard GSD): an interaction design build and demo of a proposed new verb, *encounter*.

- **SPEC.md** is the source of truth for what to build. Read it fully before you change anything.
- **reference/encounter-space.html** is the current single-file prototype. Port its movement, enter/exit transition, meet logic, reading panel and look. Don't redesign them.
- **docs/proposal-rough-draft.md** is the written argument the build has to demonstrate. Use it for tone and wording in the interface.

## Rules that are never broken (SPEC.md section 2)
- The system decides *where* things are, people decide *what* is there, and the walker decides *which way* to go.
- One shared world, the same for everyone. No personalization.
- No ranking by engagement, and no counts, likes or "popular" anywhere.
- Every thing says why it is where it is.
- Paths, plants and gathering spots fade without use.
- Nothing related to commerce, no real geography, and no AI choosing content.

## Working style
- Build the "Must" milestones in SPEC.md section 10 in order. Show a short plan before each one.
- Keep tuning numbers (radii, decay rates, thresholds) as named constants in one config file.
- Ask before adding a dependency that isn't named in SPEC.md section 8.
- For secrets, don't commit Supabase keys; use `.env.local` and provide `.env.example`.
