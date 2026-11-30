# Encounter: proposal, revised for version 2 (draft)

Revision of `proposal-rough-draft.md` to match SPEC.md version 2. Paragraphs 2, 3 and 4 are unchanged. See "What changed" at the end.

Most of what we do with information online comes down to two gestures. We search, typing what we already want and receiving a ranked list. Or we scroll, and a feed decides what comes next. Both inherit the logic of the office and the database: a query, a result, a folder, a file. Both were built by companies whose business is efficiency and attention, and both treat information as something to retrieve or deliver, never something to meet. Kyle Chayka calls the result "the culture of presets," in which algorithms make "so many decisions for us" that "you can't stray outside of the lines" (introduction). What these gestures leave out is coming across something you did not know to look for, and choosing for yourself which way to go from there.

Searching was not always this narrow. Vilém Flusser calls it "the paradigm of all our gestures" (147), but the searching he describes is open: a gesture "in which one does not know in advance what one is looking for" (147). He saw a new kind emerging, guided by proximity, by what feels near and matters to me, and turning into "a gesture in search of others" (157). It would move "from digging down for reasons to reaching out broadly for attractive possibilities" (159). Flusser even uses my verb: "I encounter others spontaneously in the course of researching my environment" (157). The search box went the other way, and so did the feed.

My position is that the problem is structural, not only commercial. Christopher Alexander argued that planned cities fail because designers organize them as trees, where every unit sits inside exactly one larger unit. Cities that grew over time are semilattices: "wherever two units overlap, the area of overlap is itself a recognizable entity" (part I). His example is a Berkeley corner where people waiting for the light read the headlines on a drugstore's newsrack. That small scene belongs to the street, the shop and the crowd at once. Search results, feeds and folders are trees. Each thing gets one slot, so the overlaps where encounters happen are designed away.

I propose encounter as a new verb. It comes from the Latin in- and contra, "facing": to meet something that is not you, and that meets you back. Unlike search, it does not start from a known target. Unlike a feed, it is not delivered. You move toward it, and you choose the direction.

The project is a Chrome extension. On any web page, you click its icon and the page you were reading shrinks into a field drawn around it. Four directions are named from what the page is about, and each stands for a different perspective on it. The cursor steers, and the further you walk one way, the further what you meet leans that way. What you meet are real pages, each with one handwritten line saying why it is there. The corners between two directions hold pages that share both perspectives, Alexander's overlap, made walkable. Nothing is ranked by clicks.

A language model names the directions and finds the pages, so I have to answer Chayka's objection to my own project. The model finds what is there. It never decides what comes next. The walker does, by steering, and can retype any direction they do not want.

Here my project departs from Alexander and Flusser. Alexander admits that "the semilattice is hard to keep before the mind's eye," and his answer is for designers to think harder. Mine is that no one has to hold the whole structure: you only see what is near you as you walk. Flusser's new search still begins with the searcher reaching out. Encounter gives some of that agency back to the world, which is placed so that it can meet you.

Wandering only works if you cannot get completely lost. Kevin Lynch argued that surprise "must occur in an over-all framework," because "complete chaos without hint of connection is never pleasurable" (6). So the page you started from stays at the centre of the field, and a label at each edge names where that direction leads. Lawrence Halprin asks "what you control through the score and what you leave to chance" (7). Encounter is an open score: begin on any page, steer any way, and slow down to meet what is there.

Encounter is not meant to replace search. It asks whether reading online can work more like walking through a city, where curiosity has somewhere to go.

## References

Unchanged from `proposal-rough-draft.md`.

## What changed, and what is still yours to decide

- **Paragraph 1, last sentence.** "in a place other people also pass through" became "and choosing for yourself which way to go from there", because other people are no longer the main thing.
- **Project paragraph.** Rewritten from SPEC.md section 4: extension, four directions named from the page, cursor steering, real pages, the why line, corners. The Cambridgeport demo and "toward you / toward others" are gone. There is no worked example yet; one real page with its four directions would help here.
- **New paragraph on the LLM.** Not in the old draft. It takes the rule "the walker decides which way; a feed never decides what comes next" and uses it to answer Chayka. Whether you want to raise this objection at all is your call.
- **Lynch.** "Landmarks at its edges and strands you can follow" became the start page at the centre and a label at each edge.
- **Halprin.** "Leave one line for the next person" is removed, since leaving lines belongs to the shared layer that is on hold.
- **Ending.** The exhibition paragraph about visitors' traces wearing paths is removed for the same reason. If the shared layer comes back before the exhibition, it can return.
- **Still open in SPEC.md:** which of the five sources still carries the argument. This draft keeps all five.
