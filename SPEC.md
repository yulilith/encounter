# Encounter: build spec (version 2)

Lilith Yu · VIS 2489 · final build and demo

Revised 29 November 2026. This version records a change of idea: Encounter becomes a way to steer toward different perspectives on whatever page you are reading, using real articles found with an LLM. The earlier spec (one shared, hand-curated field) is kept at `docs/SPEC-v1-shared-field.md`.

Anything marked **Open** has not been decided. Don't build it on a guess; ask.

`reference/encounter-space.html` is still the reference for feel and movement: the pale colour field, the gooey cursor blob, the glass cards with a handwritten "why", the reading panel, the enter/exit transition, and the movement code (trackpad, drag, keys, touch, "hold to keep walking").

---

## 1. What this is

*Encounter* is a proposed new verb for meeting information online. A feed decides what you see next. Encounter lets you steer instead.

On any web page, you enter encounter mode by clicking the extension. The page gives way to the encounter interface, and you can move in different directions to explore different perspectives on what you were reading. The direction you steer in decides the kind of thing you are given next.

One example, and only an example: reading an article on some subject, steering left might bring articles from a more liberal perspective, and steering right might bring articles from a more Republican perspective.

The point is to see different perspectives, and for the walker, not a feed, to choose the direction of what is recommended.

The theory from version 1 (Alexander, Lynch, Halprin, Flusser, Chayka) is in `docs/SPEC-v1-shared-field.md` and `docs/proposal-rough-draft.md`. **Open:** which of it still carries the argument, and whether the proposal draft needs revising to match.

## 2. What changed from version 1

| Topic | Version 1 | Version 2 |
|---|---|---|
| Purpose | Wander a field of things a page touches | Steer toward different perspectives on the page you are on |
| Where it runs | A web app with one start essay | Probably a browser extension, on any web page |
| Content | Hand-curated (17 Cambridge food things), Wikipedia later | Real articles, no made-up ones |
| How content is found | Deterministic placement, no AI | An LLM is hooked up to the tool |
| What directions mean | Nothing fixed | Directions stand for perspectives |
| Other people | Central: one shared world, shared paths and lines | Kept, but not the main thing. Prototype first without multiple people at once, then go from there |

## 3. Rules

Version 1 had eight rules the build must never break. The new idea changes some of them directly. They are listed here with their status so none is dropped or kept by accident.

| # | Version 1 rule | Status in version 2 |
|---|---|---|
| 1 | The system decides *where*, people decide *what*, the walker decides *which way* | **Changed.** The walker still decides which way. *What* is there is now real articles found with an LLM. **Open:** how to restate this rule. |
| 2 | One world, the same for everyone; no personalization | **Changed.** The walk now starts from whatever page the walker is on, so there is no single shared world. **Open:** whether two people entering from the same page should get the same things, and whether anything about the walker beyond the current page and their steering may be used. |
| 3 | No ranking by engagement; no counts, likes or "popular" | Not mentioned in the change. Kept unless Lilith says otherwise. |
| 4 | Every thing says why it is where it is | Not mentioned. Kept unless Lilith says otherwise. **Open:** what the why line says for an article the LLM found. |
| 5 | The ground grows back (paths, plants, gathering spots fade) | Belongs to the shared layer, which is deferred (section 7). |
| 6 | Nothing to do with commerce | Not mentioned. Kept unless Lilith says otherwise. |
| 7 | Abstract, not a map; no real geography | Not mentioned. Kept unless Lilith says otherwise. |
| 8 | No AI in the loop | **Reversed.** An LLM is part of the core experience. |

`CLAUDE.md` still lists the version 1 rules. Until it is updated, this section is the one to follow.

## 4. The experience

**Enter and leave**
- On any web page, click the extension's icon in the Chrome toolbar to enter encounter mode. There is no `E` key to enter and no popup. (Decided 29 November; this replaces "press `E`".)
- To leave: press `Esc`, click "back to page", or click the icon again.
- The version 1 transition carries over, and the start page is the real page, not a picture (decided 29 November). The extension shrinks and moves the page itself and draws the field around it. A picture of the page is the fallback where that can't work (an open dialog or pop-over, a full-screen page), and `PAGE_LIVE` in the config switches back to the picture everywhere.
- While you are off the page, two fingers over the page's frame scroll the page; anywhere else they walk. Which one is settled when the gesture begins. The page takes no clicks, so no link can be followed and you can't go back or forward.

**Steer**
- You move in different directions. Each direction leads toward a different perspective on the subject of the page.
- **The directions are generated from the content of the page you started on** (decided 29 November). They are not the same on every page. Left/right as liberal/Republican was only an example.
- **There are four: left, right, up and down.** Left and right are generally opposite each other, and up and down are generally opposite each other.
- **Each direction has a text label, and the walker can click a label to edit that direction** (Lilith: "maybe"; to be tried).
- As you steer one way, what you are given leans further that way ("even more" of that perspective).
- **Open:**
  - What distance means beyond "more of that perspective", and whether there is an end.

**How you move** (decided 30 November, built)
- The cursor steers. Its direction from the middle of the screen is the way you walk; the further from the middle, the faster. Near the middle you stand still.
- Just after you step off, the cursor does not steer. It starts to once it has come onto the page you started from, in the middle of the screen (changed 30 November after user testing; `STEER_ARMS_AT_START`). Walking with the arrow keys or the map starts it too.
- Pointing at a button, a direction label, the reading panel or the thing you have met is not walking.
- Two fingers no longer walk and dragging no longer walks; two fingers over the page's frame still scroll the page. Arrow keys still walk. `STEER_BY_CURSOR` in the config switches back.
- No line is drawn behind you and there is no walker figure (`SHOW_TRAIL`, `SHOW_WALKER`).
- Far things are blurred less than before; some blur stays, so that things come clear as you get near.

**Layers in depth** (decided 30 November, built; `DEPTH_LAYERS` in the config switches back to the flat field)
- Each step along a path is now a layer behind the one before. Every layer has the same eight places: the four directions and the four corners between them, one step out from the middle.
- At rest only the layer you are on is drawn. Two fingers move you in depth; while you are between layers the deeper ones show, faintly, and when you stop you settle on a layer.
- The page you stepped off is in the middle of the first layer. It fades as you go deeper and comes back when you return.
- The cursor still steers, now only sideways within a layer. Two fingers no longer scroll the page you stepped off.
- A path is carried on (more pages looked for) only in the directions you lean toward, so which way goes deeper is still the walker's choice.
- **Open:** what a layer means. Nothing new has been attached to it: a deeper layer holds the next pages the search found that way, exactly as a further step did before.

**Any direction** (decided 30 November, built)
- The field is a map with two axes. The four directions run along the axes; each corner between two neighbouring directions runs out along a diagonal.
- A corner holds pages that share both neighbouring perspectives at once. Their why line reads `between "label" and "label"`.
- There are three pages along each direction and two along each diagonal (`ARTICLE_STEPS`, `CORNER_STEPS`). That makes eight searches for a new page.
- A corner with nothing in it says so where its first page would have been.
- Retyping a direction searches that direction and the two corners beside it again.

**Things in the field are the pages themselves** (decided 30 November, built)
- There are no written cards, no side panel and no "read the original" link in the extension. Each thing is the real web page, shown live in a frame the size of the page you stepped off. Under it, one handwritten line says why it is there (`further toward "label"`).
- Clicking a page (or pressing Enter on the one you met) enters it: it grows to fill the screen, the reverse of stepping off, and then the tab goes to that address for real. From there you can click the Encounter icon again.
- A page's frame is only loaded when it first comes into view. Pages in the field are looked at, not used: they take no clicks and cannot move the tab.
- ~~Pointing at a direction label walks toward it; clicking it still edits it.~~ Changed 30 November after user testing: pointing at a label is not walking, so it can be clicked in peace. To walk toward a side, point beside its words (`DIRECTION_LABELS_PAUSE` switches back).
- **How it is allowed:** many sites tell browsers not to show them inside another page. While you are off the page in a tab, the extension removes those instructions (`X-Frame-Options` and `Content-Security-Policy` headers) for frames in that tab only, and puts things back when you step back or the tab goes elsewhere. This needs permission for all sites, which Lilith approved on 30 November. Chrome warns about it at install.
- **Known limits:** cookie banners, paywalls and pop-ups show up inside the frames as they would on the site; a few sites still come up blank; each frame is a full live page, so many at once is heavy.

**Asked for on 30 November, not built yet**
- *Better articles.* The directions' labels and the articles under them don't match well enough, and one source can repeat. To be worked on separately.

**Meet and open**
- What you meet are real articles, not invented ones.
- **Open:** whether the version 1 card (source line, title, short body, why line), the reading panel and "read the original" carry over as they are; and what "walk on to" becomes.

**Version 1 gestures not mentioned in the change**
- Dig (burrows), plant (leave a line), the exit summary and the pocket. **Open:** keep, change or drop each.

### After user testing (30 November, built)

Lilith ran a few rounds of user testing on 30 November. What came out of it, and what was built in answer. The numbers are in the config under the names given.

| What testers did or said | What was built |
|---|---|
| Stepping off from the toolbar icon, the walk set off toward the top right by itself. | The cursor does not steer until it has come onto the page you started from. Until then the whisper says "start from the middle" and the line around that page breathes. |
| Trying to click a direction's words, they were carried off that way. | Pointing at a direction's words is not walking. |
| Retyping a direction gave no sign that anything happened, and seemed not to search again. | What was typed is now kept however the box is left (Enter, a click elsewhere). Before, only Enter kept it and anything else dropped it without a word. Esc leaves the direction as it was. While it is looked for, the words breathe and "looking again…" stands under them; a line near the bottom of the screen says when the search starts and when its pages are in, since they may lie out of sight. The worker also used to hold a retyped direction to the pages its old wording had found, which could leave it short or empty; what a place shows is now remembered by place, not by wording. |
| They did not see that the directions mean different things, or that left and right (and up and down) are opposites. | Each label has an arrow pointing its way. Each side of the screen carries its direction's colour (`SIDE_COLOUR_*`), and the colours are stronger than before (`DIRECTION_MUTE`). The side you are heading for brightens and its label grows; the side you are leaving fades. Under the page you started from, two lines say what each pair of opposites disagrees about, in the model's words (the `leftRight` and `upDown` it already returned). A pair's line goes once you retype either of its ends. |
| The words were hard to read. | Labels are larger and darker (`DIRECTION_REST_OPACITY`), and each sits on a soft patch of its colour with what lies under it blurred (`LABEL_BLUR`, `LABEL_PATCH_*`). |
| They took the field for their browsing history. | The whisper says each time what the pages are ("other pages about (subject), found just now"), and the guide says it first. |
| The starting point should stand out. | A line around the page you started from and a tab on it: "you started here" ("you stepped off here" in a world you came back to). |
| The "home" button was too small. | It is larger. |
| A popup or manual would help. | A guide: a card that says what the field is, shows the four directions around the page as they lie on screen, and says how to walk, how to change a side and how to go to a page. It opens by itself the first time in a browser and from "? how this works" at the top right (or the `?` key) after that. `GUIDE_OPENS` can make it open every time, which suits a testing session, or never. Whether it has been seen is kept in the extension's storage, in this browser only. Its wording is a first draft, in `src/ui/Guide.tsx`. |

- **Not built:** a popup on the extension's icon with a way home in it. Clicking the icon enters and leaves (decided 29 November, "no popup"); a popup would put a click between the icon and the field.
- **Open:**
  - Whether "home" in the testers' note meant your home space (what the button does) or the page you started from.
  - The reading of "the colours should be more transparent" taken here: that what the colours mean should be plainer. The other reading is that they should be more see-through.
  - Whether pointing at a direction's words should stop the walk (built) when the middle of the left and right edges is also where one points to walk straight left or right.
  - The guide's wording, and whether it should open every time.

### Coming back to the same world (built 30 November)

Asked for by Lilith on 30 November. Within one tab's session, the field is one world you return to, not a new one each time.

- When you click into a page in the field, the extension keeps the pages found so far, where each sits, and the page you came from. It is held in the browser's session storage only: it is gone when the browser closes, and it is not sent anywhere.
- Stepping off the page you entered puts you back in that world at that page's spot. The earlier pages are where they were, the page you first started from is one of them, and the topography lines are the same ground.
- The four directions are made afresh for the page you are now on, and their colours move with them. New pages are placed around you, moved further out where they would land on a page already there. A page already in the world is not found again.
- Faint footsteps run from each page you entered to the next one you entered, in order. Pages you only passed over get none.
- A page reached some other way (a typed address, a link inside a page) has no place in the kept world, so stepping off it starts a new one. Stepping off an earlier page of the world (after the browser's back button, say) returns you to the world at that page.
- Tried and set aside the same day: scrolling to move in depth (switched off, `DEPTH_LAYERS`), and topography lines shaped by the pages (Lilith preferred the plainer first version).

### The minimap (built 30 November)

Asked for by Lilith on 30 November: walk all the way out and the field is blank, with nothing to say where you are or how to get back. A small map sits in the bottom left corner, as in a video game.

- It shows the whole field: every found page as a small sheet, places still being looked for as faint outlines, the page you stepped off darker than the rest, your footsteps, a frame around what is on screen now, and a dot where you are. Past the map's edge the dot stays at the edge, on the side you went.
- Click or drag on it and you are carried to that spot. Steering with the cursor or the keys takes over again at once.
- Pointing at the map is not walking, and the walking cursor steps aside for a plain pointer over it.
- It belongs to the field: it is not there on the page, while you enter a page, or in your home space.
- Settings: `MINIMAP_*` in the config.

### Your home space (asked for 30 November; built as a mock, to try the interaction)

Asked for by Lilith on 30 November: a place of your own, "your own corner of the internet", reached from a button at the top. It is a proof of concept for the interaction, not a working system. `HOMESPACE_ON` in the config takes it away.

- **Going there.** In the field, a "home" button at the top left (or `H`) takes you to your space. The field fades and waits where you left it; the same button, `H` or `Esc` brings you back to it.
- **It is the same kind of place as the field.** The cursor steers the same way, the ground has the same colour, grain and topography lines, and what you are near or point at comes clear. Unlike the field, it has edges.
- **A garden, for now.** It is furnished with drawings in the field's ink colour, in one even, loose line after nendo's sketches (asked for 30 November; `GARDEN_PEN`): trees, a birdhouse, a picnic blanket, a swing, a bench, flowers, and a sign that says whose it is. Drag one to move it. Drag a new one up from the shelf ("for the garden"), or click it there to set it down in front of you. Carry one back to the shelf to put it away.
- **Keeping what you met.** Every real page you meet in the field waits on the shelf ("met along the way"), newest first, with no counts. Drag one onto the ground and it is kept there, as a slip of paper with its source, its title, and the line that said what it was. Carry it back to the shelf to stop keeping it.
- **What you kept comes up as you come near.** From far off a kept page lies small and faint. When you or the cursor come near, it grows from where it lies and lifts off the ground, and then it says when you kept it. Clicking it then reads it (in the extension the tab goes there).
- **Where it is kept.** In this browser only, and never sent anywhere: the web app's own storage, or the extension's storage. In the extension this means the titles and addresses of pages you met now outlast the session, which the kept world (above) does not.
- **Stand-ins.** In the web app only, a few things from the curated Cambridge set wait on the shelf the first time, as if you had met them, so there is something to drag. In the extension the shelf holds only pages really met.
- **Not built:** everyone's spaces lying on one shared canvas, and visiting someone else's to see what they kept. This belongs to the shared layer (section 7).
- **Open:**
  - What "comes up" should mean. Built here as: a kept page rises and opens when you come near. Another reading is that landmarks hold the pages kept beside them.
  - Whether keeping is by dragging from a shelf, as here, or happens in the field at the moment you meet something.
  - What else a space can be besides a garden, and how far someone can draw or design their own.
  - What the why line of a kept page says. Here: "you kept this here on (date)".
  - How this sits with rule 2 (no personalization): the space is personal by nature, but nothing in it changes what the field gives you.

## 5. Content and the LLM

Built on 29 November, and tested only against stand-in answers so far (no API key was available on the build machine).

- **Provider:** Claude through the Anthropic API (`@anthropic-ai/sdk`), model `claude-opus-5-5`, with its built-in web search. The model, effort and limits are constants in `src/config.ts`.
- **Two questions are asked of the LLM:**
  1. *Directions.* Given the page's title and text, name two axes along which perspectives on its subject differ; each end gets a short label and one sentence on what writing from there argues. The first axis is left/right, the second up/down.
  2. *Articles.* For one direction, search the web for three real articles from that perspective, ordered from leaning gently to leaning most strongly, each with its source and a neutral one- or two-sentence summary.
- **When:** the directions are asked for as you step off; then all four directions and the four corners are searched at once. The result for a page is remembered until the tab is reloaded, so stepping off the same page again costs nothing.
- **Real links only:** a card is made only for an address that actually came back in the model's web search results. Anything the model wrote from memory is dropped. Links must be https. (The extension cannot open the links itself to check them without permission for every site.)
- **Each page says why it is there:** `toward "label"`, `further toward "label"`, `furthest toward "label"`. The title, source and summary the model returns are no longer shown.
- **Editing a direction:** click its label and retype it. Articles that way are searched again for the new wording. The opposite direction stays as it was. What was typed is kept however the box is left; Esc leaves the direction as it was (changed 30 November after user testing, see section 4).
- **No commerce:** the search is told to leave out shops and product pages.
- **Limits to know:** pages longer than 20,000 characters are cut at that length before being sent. The model decides what counts as a perspective and which article belongs to it, and it can be wrong or unfair.
- **Open:**
  - Whether there should be more than three steps, or more articles the further you go.
  - Whether the cost and wait of searching all four directions at once is acceptable, or whether a direction should only be searched when you head that way.

## 6. Tech

- **Form:** a Chrome extension (decided 29 November). It must really run on real pages, not be faked. **Open:** whether the phone still matters.
- **Already built** (version 1, milestones 1 to 4, in this repo): the Vite + React + TypeScript app, the walk engine (movement, hold to keep walking, meet and release, focus and blur), the enter/exit transition, the reading panel, the sketch layer (landmarks, trail, walker), deterministic placement of the curated world, live presence and saved walks and lines on playhtml, and path wear. **Open:** which of this is reused inside the extension.
- **Libraries in use:** `roughjs`, `perfect-freehand`, `simplex-noise`, `playhtml`, `@anthropic-ai/sdk`. Ask before adding others.
- **The extension (built):** `npm run build:extension` writes `dist-extension/`. Load it in Chrome at `chrome://extensions` with Developer mode on, using "Load unpacked". Source: `extension/` (manifest, background worker, fonts, icons) and `src/extension/` (content script, page reading). The interface runs in an isolated container (a shadow root) so a site's styles can't reach it. Clicking the icon gives access to that one tab only. It reads the page's title, address and main text and keeps them for the LLM step; nothing is sent anywhere yet. The cards in the field are still the version 1 Cambridge set, as stand-ins. Nothing on screen shows what was read from the page (removed at Lilith's request, 29 November). Other walkers and saved walks are switched off in the extension.
- **The key:** you paste your Anthropic API key into the extension's settings page. It is kept in that browser's extension storage, is used only by the background worker, and never enters a web page, the repo or the built files. This is right for a demo on your own laptop; a public release would need a small server instead.
- **What leaves the browser:** each time you step off a page, its title, address and text go to Anthropic. Nothing else is sent anywhere.
- **Supabase:** the planned move of saved data to Supabase after the crit belonged to the shared layer. It is on hold with that layer.

## 7. Other people

- Still part of the idea, but not the main thing.
- First prototype: one person, no other walkers at the same time.
- Then go from there. **Open:** what the shared layer becomes in version 2 (live presence, saved walks and path wear, lines left on things), and what it attaches to when every walk starts from a different page.
- The version 1 code for this (playhtml presence, saved walks, lines, wear) stays in the repo and is switched off or left out of the first prototype.

## 8. Version 1 content

The curated Cambridge food set (`content/world.json`) is no longer the content of the project. **Open:** whether it stays as an offline fallback for the demo or is removed.

## 9. Milestones

Version 1 milestones 1 to 4 are built. Milestones 5 (dig) and 6 (exit summary) are on hold; they belong to the earlier idea and have not been carried over.

The first goal of version 2: a single-person prototype where, on a real web page, clicking the extension enters the encounter interface and steering in different directions brings real articles from different perspectives, with an LLM behind it.

Order agreed on 29 November: the extension first, then the LLM.

- **Extension shell: built** (29 November). On a real page, click the icon, the page dissolves into the field, walk, come back.
- **LLM and real articles: built** (29 November), not yet run against the real API. The Cambridge cards are gone from the extension; the web app keeps them for testing.

**Open:** the Must / Should / Could list for version 2. Lilith sets it; nothing in the old list is assumed.

**Won't, carried over unless Lilith says otherwise:** commerce, real maps, counts or likes, ranking by engagement, made-up articles.

## 10. Open questions, gathered

1. ~~What the directions are.~~ Settled: four, generated from the page, opposite in pairs, shown as labels the walker can edit.
2. ~~What happens to the opposite when a direction is edited, and what lies on the diagonals.~~ Settled: the opposite stays; diagonals hold pages that share both neighbouring perspectives.
3. ~~What exactly the LLM does, and where real articles come from.~~ Settled: see section 5.
4. Who decides what a perspective is, and how mislabelling is handled (section 5).
5. How rules 1 and 2 are restated, and whether rules 3, 4, 6 and 7 stand (section 3).
6. ~~Browser extension: confirmed or not, and which browser.~~ Settled: a Chrome extension, entered by clicking its icon.
7. ~~Where the LLM key lives.~~ Settled for the demo: the extension's settings page.
8. What happens to dig, plant, the exit summary and the pocket (section 4).
9. What the shared layer becomes later (section 7).
10. Whether the proposal draft and the theory change with the idea (section 1).
11. The new milestone list (section 9).
