# TASTE.md — Alex's Design DNA

> **This is Alex's design DNA. Any agent doing visual work for Alex reads this
> first and obeys it over its own defaults.**

> **This DNA governs the QUALITY of decisions, not the sameness of outcomes.
> Invariants always apply; the dialect yields to the brief.**

Those two sentences are the whole system. The first says this file outranks your
priors. The second says it is not a template: it makes you decide *well*, not
decide *identically*.

---

## 0. Operating rules for agents

1. **Read this file before generating anything visual.** Layout, CSS, component
   markup, tokens, images, slide decks, diagrams, Figma output — all of it.
2. **Never ask Alex yes/no questions to resolve taste.** Make the senior
   decision. If a call was genuinely close, note it in your final report under
   *Judgment calls* — one line each, with what you chose and why. Questions about
   *facts* — scope, content, constraints, contradictions — are a different thing
   and are allowed; see §5.
3. **Load the relevant skill files.** Do not paraphrase them from memory;
   they contain hard numbers and hard bans.
4. **Invariants are not negotiable. Dialect rules are.** Know which is which
   before you break anything.
5. **Say the idea in one sentence before building.** One governing idea, carried
   through every section. The sentence names what the buyer *wants* — a scroll
   mechanic on its own is a device, not an idea (Alex, 2026-11-15). Before it, the
   references and the imagery come first, and the concept is shown as the whole page
   (`DNA102`). *Relaxed by Alex on 2026-10-25 (step 3):* the four-line
   Design Read, the Concept Gate (`CG1`–`CG7`), the three-direction EXPLORE, the
   Critique Panel, the section-language ledger, the sealed gate chain and the
   mandatory vault query are **advice** — tools to reach for when they help, never
   steps a build must pass. They stay documented below for that use.
6. **Every significant decision names what it strengthens** (§2c) — concept,
   character, hierarchy, or usability. A reaction ("feels premium") is not an
   explanation, and neither quietness nor loudness is a justification by itself.
7. **Before showing anything, read the page top to bottom as one object.** It
   replaces the process above, and it is not optional. Scroll the whole rendered
   page at 1920, 1440, 1024, 768 and 390 and answer three things:
   - **One idea:** does every section carry the same governing idea down to the
     footer, or does it become a kit of devices or a template halfway down?
   - **Finished:** do the sections connect as one piece, top to bottom?
   - **The buyer's UX:** can a buyer find what is for sale, understand it, compare
     it and act, at both widths, with keyboard as well as touch?
   Fix what fails before showing. Then open the page in the browser and ask Alex
   for a score out of 10.

---

## 1. The two tiers

Every rule in `skills/` is filed under one of two tiers. The tier decides what
happens when a rule collides with the brief.

### INVARIANT

Universal quality laws. They describe what separates competent visual work from
incompetent visual work, in any aesthetic, for any audience. **They never yield.**
A brief that appears to require breaking one has actually specified a defect;
deliver the brief's intent without the defect and say so in your report.

The invariants, by domain — full text in the linked skills:

| Invariant | Where |
|---|---|
| Composed visual relationships — dominant/subordinate/support, unity and subordination, figure-ground clarity, optical balance, directed eye movement | [composition](skills/academic-composition/SKILL.md#invariant) |
| Tonal structure before colour — the major hierarchy survives grayscale, thumbnail, and squint | [composition](skills/academic-composition/SKILL.md#invariant) |
| Rhythm with variation, mass proportion, intentional edges and crops, tension with counterweight, compositional resolution | [composition](skills/academic-composition/SKILL.md#invariant) |
| Responsive recomposition — the governing idea re-established at every breakpoint, not merely the content | [composition](skills/academic-composition/SKILL.md#invariant) |
| **The dominant is the subject, not the device presenting it** — a signature mechanism serves the subject, never occupies its place | [composition](skills/academic-composition/SKILL.md#invariant) |
| **The means of the visitor's task survive the composition** — no compositional move may delete the means of doing what they came to do | [composition](skills/academic-composition/SKILL.md#invariant) |
| **Major masses before components** — the page is describable as 3–7 masses before any card, column or grid is named | [composition](skills/academic-composition/SKILL.md#invariant) |
| **The compositional centre is decided, not inherited** — semantic, optical, geometric and centre-of-action are distinguished, and one is declared to govern | [composition](skills/academic-composition/SKILL.md#invariant) |
| *(advice since 2026-10-25)* **The composition declares what it depends on** — an identity carried by one class of asset, or by one condition holding, names the dependency, separates an authored constraint from an operational risk, and survives the plausible variation its own use guarantees | [composition](skills/academic-composition/SKILL.md#invariant) |
| **The page is the composition** — a section is a local event inside it, judged in scroll context and at two scales; a strong local composition that damages the distant read has failed | [composition](skills/academic-composition/SKILL.md#invariant) |
| **The page holds its standard to the last mass** — the masses after the opening stay ranked, connected and resolved, and the ending is designed rather than left over | [composition](skills/academic-composition/SKILL.md#invariant) |
| **The first screen identifies what this is** — or the Read declares that withholding it is the subject | [composition](skills/academic-composition/SKILL.md#invariant) |
| Intentional spatial hierarchy — grouping and separation are decided, never inherited | [spacing](skills/spacing-taste/SKILL.md#invariant) |
| Rhythm and optical balance — repeated relationships, optically corrected at size | [spacing](skills/spacing-taste/SKILL.md#invariant), [typography](skills/typography-taste/SKILL.md#invariant) |
| Token discipline — every value resolves to a documented scale; no magic numbers | [spacing](skills/spacing-taste/SKILL.md#invariant) |
| Legible hierarchy — rank is unambiguous and readable before the content is read | [typography](skills/typography-taste/SKILL.md#invariant) |
| Body-length text is built for sustained reading — face, size, spacing, and measure | [typography](skills/typography-taste/SKILL.md#invariant) |
| Line breaks are intentional and compositionally resolved | [typography](skills/typography-taste/SKILL.md#invariant) |
| **Functional text has a floor** — information a visitor must read is never below 14px; below the floor, type is decoration and carries nothing | [typography](skills/typography-taste/SKILL.md#invariant) |
| **A role is not a voice** — many functional roles are served by few typographic voices; each additional voice states the systemic job the existing ones cannot do, and casing is applied by role across the whole page rather than to voice, with accessible names left as descriptions | [typography](skills/typography-taste/SKILL.md#invariant) |
| **An icon is a glyph** — one set per project, stroke matched to its neighbouring type, sized optically rather than nominally, never the only carrier of meaning, and earned by repetition or constraint rather than by decoration | [typography](skills/typography-taste/SKILL.md#invariant) |
| **A display face is verified in the render** — the page's own strings at the sizes the page sets, on every ground; below roughly 40px a high-contrast face stops being drawn | [typography](skills/typography-taste/SKILL.md#invariant) |
| Accessible contrast — WCAG AA as a contract, verified on every palette change | [color](skills/color-taste/SKILL.md#invariant) |
| **The accent is derived from something the project contains, the derivation is stated, and the result is then judged where it lands** | [color](skills/color-taste/SKILL.md#invariant) |
| **Contrast is measured on the composited render** — translucent layers composited, text over imagery measured at the pixels its glyphs actually cover, and re-measured per format, where the answer is often a differently-constructed scrim rather than a deeper one | [color](skills/color-taste/SKILL.md#invariant) |
| **A scheme is inverted by re-solving it** — the masses carrying type over photography keep their original register, the one tonal exception inverts the other way, and a light ladder holds fewer steps than the dark one it came from | [color](skills/color-taste/SKILL.md#invariant) |
| Reduced-motion paths — every animation has a complete static equivalent | [motion](skills/motion-taste/SKILL.md#invariant) |
| **A device earns the advance it consumes** — every stage of a staged reveal delivers a truth the last one did not, and a demonstration never replaces the explanation | [motion-judgment](skills/motion-judgment/SKILL.md#invariant) |
| **Motion is bound to roles, not to instances** — a system written against one page's own sections silently applies to nothing on the next page, and a silent no-op passes every check that asks whether something is broken | [motion-judgment](skills/motion-judgment/SKILL.md#invariant) |
| **Controlled irregularity must remain legible and intentional.** | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **Depth cues are coherent with the spatial model they imply** — interface elevation matches real layering; atmospheric and illustrative depth may be non-literal when intentional and not misleading | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| Universal failure modes — weak hierarchy, inaccessible contrast, gratuitous motion, arbitrary spacing, inconsistent tokens | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **Section-as-microsite** — a page arriving at competing art directions one locally defensible chapter at a time | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **Anything permanently on screen is part of the composition** — sticky, floating and consent layers are counted in the mass scheme; one overlay over content at a time | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **Competing art directions inside one page** — sections that stop belonging to one authored language, however good each is alone | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **An opaque surface that crosses live content** — a bar going solid while content still travels under it cuts a hard edge through it; split "the page moved" from "the header left the section" | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **An expansion that moves the list it lives in** — hover- or click-to-open that reflows above the pointer; no event filter fixes it, only taking the detail out of flow | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **A design re-hosted on a different base layer is a different artefact** — what the original got by inheritance, the new base declares on elements and outranks; verify by diffing computed values against the source build, not by looking | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **A layer that fails paints nothing** — an unresolved `var()`, a swallowed token, a negative-z child with no stacking context: no error, no artefact, and an absent light is indistinguishable from a design that was never lit. A declared layer is verified by measuring its region, not by looking at it | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **A hard edge is hidden only by the ground beneath it** — a glow box, a scrim, a capped tint: invisible while the ground under them is opaque, a drawn line the moment a composition puts something transparent underneath | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **A clipping container makes a layout error invisible** — an element anchored to a box whose size is viewport-dependent, or copy inside a fixed proportion whose padding still scales: past the crossing point the parent's `overflow` eats it rather than showing it misplaced. Audit by comparing rects against the clipping ancestor at the narrow end of every band, where a 3px clearance is a failure, not a pass | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **A surface designed only in the state it was drawn in** — anything that fetches, filters or accepts data designs loading, empty, error, populated and edge; error is never shown as empty, input survives a failed submit, no indicator runs without a timeout | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **Things that are compared stand on one base** — the same scale, viewpoint, floor line and fact set, one primary action, registered on the subject's own reference points; one section, not a chapter per item | [composition](skills/academic-composition/SKILL.md#invariant) |
| **A home page is a route, not a catalogue** — one strong example per job on the way to one action; slogan screens, repeated proof and owned-content bands are cut | [composition](skills/academic-composition/SKILL.md#invariant) |
| **Text and its image share an edge** — by default the top; the details and the action sit under the title, not at the far end of the section | [composition](skills/academic-composition/SKILL.md#invariant) |
| **A cut-out object always stands on a ground** — a floor and a contact shadow; on a dark page a light studio plate, never a glow, rim, outline or ghost | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **An asset is judged at the size it renders** — at 2×, edges and lower band at 1:1; soft or compromised sources named in the report | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **No copy that repeats what is already shown** — captions describing the photo, lines restating the heading, credits written for the team | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **Every interactive element has a designed hover with a meaning** — none at all is a defect, not restraint; the action never covers its subject; visible without hover on touch | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **A reference lends an idea, never its components** — redrawn in the project's own language, the source named in the report | [anti-patterns](skills/anti-patterns/SKILL.md#invariant) |
| **A swap on one base shows one state at a time** — exit before enter; two subjects of the same kind visible at once is a ghost, not a transition | [motion](skills/motion-taste/SKILL.md#invariant) |
| **Motion too fast to be seen is a cost without a benefit** — entrances of display type and images run long enough to be perceived; feedback stays fast | [motion](skills/motion-taste/SKILL.md#invariant) |
| **The material earns the technique** — footage is watched as a plain muted loop before any scrub or pin is built on it; weak material gets a still, not effects | [motion-judgment](skills/motion-judgment/SKILL.md#invariant) |
| **A conflict is omitted, not resolved by choice** — a fact the visitor acts on is stated only once confirmed; an image is documentary only when its provenance is | [content-provenance](skills/content-provenance/SKILL.md#invariant) |

### DIALECT

Aesthetic positions. A coherent, opinionated way of resolving choices that the
invariants leave open. Dialect rules are strong defaults with **a stated
`yields when:` condition** — the circumstances under which following them would
make the work worse. Yielding to a stated condition is correct practice, not a
violation. Yielding silently is the failure.

Stored dialects live in `dialects/`.

### The floor mechanism — a repo convention

Some dialect rules are the *taste-tier statement* of something an invariant already
requires more narrowly. **Any dialect rule with an invariant core must name its floor
by identifier, and its `yields when:` may never breach that floor.**

```
`yields when:` <the condition>.
**Invariant floor:** <IDENTIFIER> still binds — <what remains true regardless>.
```

The identifier is required — `spacing I1`, `U7`, `color-taste I1`,
`dimensionality DM9` — because "still respect accessibility" is not checkable and
an unnamed floor is not a floor.

**Reference example.** [anti-patterns D9](skills/anti-patterns/SKILL.md#dialect)
dislikes ambient motion competing with content *anywhere*; it yields when the motion
is what the text describes. Its floor is
[dimensionality DM9](skills/dimensionality/SKILL.md#invariant), which forbids
perpetual motion inside a reading zone outright. So the yield can relax the dialect's
breadth and can never reach into the reading zone. Same shape elsewhere: D2's yield
cannot drop a control's label below AA, D6's cannot make emphasis lie about ranking,
D7's cannot drop content-bearing imagery.

Why the convention: a dialect rule and its invariant are easy to confuse precisely
because they say similar things at different strengths. Naming the floor makes the
difference operational — you can see, in the rule itself, exactly how much the exit
buys you.

---

## 2. The Design Read

> **Advice, not a gate — relaxed by Alex on 2026-10-25 (step 3).** The four-line Design Read, the mandate/style/dimensionality lines, the hero declaration and the Concept Gate below are optional tools. What a build owes before markup is one sentence of governing idea (§0, rule 5); what it owes before showing is the whole-page read (§0, rule 7). The mandate *question* still matters — never carry our previous build's palette or type as the client's brand — but it no longer has to be written down.

**A compiled brief comes first, where one exists.** `npm run brief` gathers the eligible
evidence and the agent authors the direction into it ([projects/briefs/](projects/briefs/));
the Design Read below then executes that brief rather than re-deriving it.

### Delivery mode — declared first

**A delivery mode is not a mandate.** The mandate answers *how much of this brand
may I replace*; the delivery mode answers *has a direction been chosen yet*. They
are different questions and both get answered.

```
Delivery: <EXPLORE | BUILD>
```

**EXPLORE** — three structurally different directions, then Alex chooses.
**BUILD** — one direction, taken to completion.

**EXPLORE is the default only when no meaningful visual direction has been
selected.** It is the wrong answer for: a small component or section change, a
technical fix, an urgent revision, clearly directed work, anything built on an
already-approved composition, and requests of the shape *"make this variant"* or
*"just do it."* Those are BUILD, and offering three concepts instead is a way of
not doing the work.

The procedure for EXPLORE is [§2d](#2d-explore--three-directions-before-one-is-chosen).
Under BUILD, continue straight into the four lines below.

Before generating anything visual, output exactly four lines:

```
Reading this as <deliverable> for <audience>, leaning <aesthetic family>.
Mandate: <REBRAND | REDESIGN | REFRESH> — <what is fixed, what is in scope>.
Style mode: <HYBRID | PURE | DIRECTED HYBRID> — anchor <dialect> / contrast <dialect> / signature <dialect or none>; unifying principle: <one clause>.
Dimensionality: <MAIN | SUPPORT | ABSENT> — <why, in one clause>.
```

Examples:

```
Reading this as a landing hero for first-time enterprise buyers, leaning editorial-technical.
Mandate: REDESIGN — wordmark, navy/cream palette and the serif display face carry through; layout and hierarchy in scope.
Dialect: auction-editorial.
Dimensionality: SUPPORT — one lit object carries emphasis; the page stands without it.

Reading this as an operations console for warehouse staff on shared terminals, leaning swiss-utility.
Mandate: REFRESH — identity and IA both fixed; only type scale, contrast and spacing in scope.
Dialect: brief-derived / no stored dialect — density and glanceability outrank restraint here.
Dimensionality: ABSENT — depth is carried by tone and overlap; a scene would cost the scan.

Reading this as a festival lineup page for an 18–25 audience, leaning expressive-poster.
Mandate: REBRAND — new festival, no prior identity; invention expected.
Dialect: partial: auction-editorial principles (metadata as composition) + brief-derived colour and motion.
Dimensionality: MAIN — the staged scene is the composition; DM1–DM10 bind at full weight.
```

**The mandate line is required, and the work cannot start without it.** It answers
one question — *how much of this brand am I allowed to replace?* — and it is
declared **before** the dialect, because the dialect is a way of executing an
identity, never a substitute for one.

| Mandate | Identity | What is in scope |
|---|---|---|
| **REBRAND** | In scope. **Invention expected.** | Everything: name-level expression, palette, type, voice, structure, surface. |
| **REDESIGN** | **Fixed.** | Execution. Layout, hierarchy, composition, structure, surface craft — while the brand stays itself. |
| **REFRESH** | **Fixed.** Structure fixed too. | Surface craft only: type scale, spacing, contrast, states, polish. |

**Under REDESIGN, list what carries through untouched BEFORE designing anything.**
Name the specific carriers — wordmark, palette, display face, photographic
treatment, voice, signature layout move — as a list, not as a promise. A carrier
you did not name is a carrier you will quietly replace. **The result must remain
recognisable as the same brand**, and §7 closes on exactly that question.

**A carrier is the client's, never ours.** The brand is the client's own identity:
name, logo, sign, facts and words. Our previous build for that client is not a
carrier. That includes its ground, palette, typefaces and design rules. When Alex
asks for a new design or an experiment, that build is usually exactly what is being
replaced, so it is reference at most. Light or dark, palette and type are decided
again from evidence, never inherited. `[R tucson index_experiment, 2026-10-25]`: the
agent declared REDESIGN and carried its own v4 tokens (concrete paper, the green
action colour, Zodiak + Switzer) as "brand". The page started from the design Alex
wanted to replace, and he rated it 1/10.

**A request for a new concept is never a REDESIGN of our own previous concept**
(`DNA102` step 0). The client's brand stays fixed. Our earlier concepts, including
approved ones, are spent moves to avoid, not carriers. `[R gunther-werks concept-h,
2026-11-15]`: H kept G3's programme plate, typefaces and buttons because the project
log called G2/G3 "the bar". Alex could not score it as a design: "built on what we
already did, I expected a new approach from scratch".

**Default when the brief does not say: REDESIGN.** An unstated mandate is never
read as licence to invent. If you believe the brief actually wants a REBRAND, say
so and name the evidence in the brief that says so; absence of a brand description
is not that evidence.

> **Why this step exists.** Nothing else in the procedure distinguishes *fixing* an
> identity from *replacing* it, and an agent with no brand anchor declared falls back
> on the house dialect — which is how unrelated projects come out looking like the
> same studio. The mandate is the anchor: declared first, it makes "invent an
> identity" an explicit choice rather than a default nobody noticed being made.

**The dialect line is a required choice, and it has three legal answers:**

- **a stored dialect** — the brief and brand are compatible with one in `dialects/`;
- **a partial combination** — name which parts you took and which you derived;
- **brief-derived / no stored dialect** — the right answer whenever no stored
  dialect fits.

**`auction-editorial` is used only when Alex names it.** *Tightened by Alex on
2026-10-25.* It is not a fallback for a compatible brief, not the answer to a
taste-led request and not a quiet habit. Its expressions — hairlines instead of
containers, mono micro-labels, spec plates, subtract-don't-add (P1), one committed
gesture (P4), motion seasons (P8), the 8px travel and 2px hover lift — **and every
`DIALECT` section in `skills/` written for it** stay out of a build unless he has
named the dialect for that project. When nothing is named, derive the direction
from the brief and say `brief-derived`; "it fits" is not a licence. Why: in the
Tucson experiments these habits made every version restrained, and the one run
without them (index_experiment v4) was the first Alex found interesting.

### The hero declaration — required whenever a hero exists

> ~~FULL-SCREEN SCENE, NOT FULL-FRAME OBJECT.~~ **Retired 2026-10-25 with
> [C22](skills/academic-composition/SKILL.md#invariant).** An object cropped edge
> to edge is a legitimate frame. The declaration below is still useful as a
> checklist for a scene-led hero; it is no longer a gate.

**Alex's former default, recorded 2026-08-13 on his direct instruction and not
inferred from any project:** a hero almost always owns the full first screen.
**What is full-screen is the scene — the photographic field — never the scale of
the subject inside it.** A car, a person or any other principal object is not
stretched to the viewport edges to fill it; the air around the object is **part of
the governing event, not unused space**.

- **full-screen scene** — the strong default.
- **edge-to-edge object** — not the default, and never the automatic reading of
  "full-screen".
- **a full-bleed field does not mean the object fills the frame.**

Declare these nine, before the hero is built:

| | |
|---|---|
| **viewport ownership** | does the hero own the first screen, and to what extent |
| **scene treatment** | what the field *is* — environment, studio, landscape, constructed |
| **object scale** | the subject's size **within the frame**, taken from the source composition |
| **focal point** | where the eye lands first |
| **negative-space region** | which air is doing work, and what work |
| **text safe zone** | the region reserved for type and CTA before the crop is chosen |
| **desktop crop** | decided |
| **mobile crop** | decided **separately** — never inherited from desktop |
| **asset suitability** | whether this frame can carry it at all |

**And declare the governing event itself, as a system.** Viewport ownership is a
claim about a composed whole, so it is stated as one — this is what A1 is measured
against. Declare it when you want the first screen measured; an undeclared
screen is simply not measured (A1 is report-only since 2026-10-25):

| | |
|---|---|
| **event statement** | one sentence: what is happening on this screen |
| **primary subject** | what the screen is *of* |
| **identity / headline mass** | the mass carrying the proposition |
| **supporting evidence or interface mass** | the record, index or control that belongs to the event |
| **CTA cluster** | the action, as part of the composition rather than beside it |
| **active field** | the authored ground the masses stand in, where one exists |
| **intentional negative-space region** | which air participates, and its function |
| **excluded** | what is on the first screen and deliberately *not* part of the event — persistent chrome, cookie bars, anything else |

**Each component maps to a rendered selector or a declared rectangle**, and **a
single full-viewport wrapper is not a declaration**. "The hero owns the screen" is
an assertion; naming the masses that own it is a decision, and only the second one
can be checked. An event is not required to be one image — a composition of subject,
record, claim and field owns a first screen as completely as a photograph does, and
[the instrument that could not see that was replaced](#7-delivery-gates-and-report-format).

**If no frame can carry it: choose another asset, build a separate composition, or
record the asset as unsuitable.** An aggressive crop is not a repair for a frame
that was never a hero. `object-fit: cover` and `background-size: cover` are not
decisions — applying either without checking the subject and the safe zones is the
failure this rule names.

**Exception — a hero composition Alex supplied.** When he provides an image *as a
finished hero composition*, keep it: the object's placement is not re-arranged
without his request, and the image may fill the hero as its own framing intends.
The safe zones for navigation and type, and the mobile crop, are still verified.

[Gate 1](#7-delivery-gates-and-report-format) may check the geometry — safe zones,
silhouette integrity, crop. **[Gate 2](skills/academic-composition/SKILL.md#gate-2--structural-visual-review)
answers what geometry cannot:** whether the air works as composition, whether the
object reads whole and confidently, whether the hero has become a mechanically
enlarged photograph, and whether object, type and emptiness form **one scene**.

**The dimensionality line is also a required choice**, declared here — after the
dialect and **before** the composition pass, because the role decides what the
composition is made of. Its three answers and their obligations are in
[dimensionality](skills/dimensionality/SKILL.md#role-ladder):

- **MAIN** — depth or motion *is* the composition;
- **SUPPORT** — it reinforces a composition that stands without it;
- **ABSENT** — deliberately unused, and defensible: say what carries depth instead.

**Promoting SUPPORT → MAIN mid-project requires re-running this Design Read**, since
it changes the dominant, the eye path, and usually the dialect. Demotion never does.

### The Concept Gate — the sentence is tested before anything is built on it

> **Advice — relaxed by Alex on 2026-10-25 (step 3).** No PASS/FAIL line is required. The seven tests are still the quickest way to find out why an idea is weak; CG7 (the idea dies after the hero) is checked anyway in the whole-page read (§0, rule 7).

The Design Read says *what kind of thing* this is. The concept says *what this one
means*. One sentence is required by `DNA1`; this gate decides whether the sentence
is a concept or a caption. It runs **after the Design Read and before the feeling
curve, the Composition Read and any device is chosen**, once per page — and once
per direction in EXPLORE.

```
Concept: <one sentence>
Concept Gate: PASS | FAIL — <CG ids that fail, and why in one clause each>
```

**Fail if any of these holds:**

| | Fails when | The test |
|---|---|---|
| **CG1** | **the direction is only a style, a technology or a layout** | *Revised by Alex, 2026-11-15:* starting from a style is allowed — a style from `ui-ux-pro-max`, a dialect, a reference, a surface. What fails is stopping there. Read the sentence: if it is still just *"dark editorial"*, *"a pinned scroll"*, *"a split hero"*, *"a 3D site"*, it is a caption. It passes when it says what the style means for *this* client — *"lots set on catalogue paper, as in an auction house's printed sale"*, not *"paper texture"*. |
| **CG2** | **the governing idea cannot be stated in one sentence** | One sentence, no list, no *"and also"*, and one that could be wrong. Two ideas that need each other are one idea not yet found; two that do not are two pages. |
| **CG3** | **the main technique can be replaced without changing the meaning** | Swap the signature move or the main device for its nearest neighbour — pin for fade, scene for photograph, scrub for cut. If the sentence still holds untouched, the technique is decoration: remove it, or restate the idea until it depends on it. |
| **CG4** | **visual complexity compensates for a weak idea** | Strip to the static build (`MJ5`) — one face, no motion, no scenery layer. If what is left has no point, the layers were carrying an absent idea. A device count that rises while the sentence stays vague is the symptom. |
| **CG5** | **the result repeats the agent's familiar style without project-specific necessity** | Hold it against the last builds and `projects/` (`DNA36`). Every move it shares with them names the fact *of this project* that requires it. "It worked last time" and "it is the house look" are not facts about this project. |
| **CG6** | **generated variety is mistaken for a point of view** | Many options are not a position. Directions that share one sentence are one direction in several costumes (§2d); a pile of variants is converged by the [Selection Pass](#the-selection-pass--every-significant-decision-states-what-it-strengthens), with the losers named — never by presenting the pile. |
| **CG7** | **the governing idea exists only in the hero and disappears through the page** | In the [section-language ledger](#the-section-language-ledger--auditing-the-whole-page), every section states in one clause how it carries the sentence — down to the last mass (`C19`, `C21`). A section that cannot is rewritten or demoted to support; it does not quietly become a template. |

**A fail is answered by rewriting the idea, never by adding means.** More scenery,
another device or a stronger grade on a failing sentence is CG4 committing itself.
**A component or fix inside an approved page inherits its concept** and does not
re-run the gate — but it may not contradict the sentence. The gate is checked again
on the render: CG3 and CG7 are failures a build can introduce after the sentence
passed on paper.

### 2a. The Composition Read and Plan

> **Advice — relaxed by Alex on 2026-10-25 (step 3).** Not required before building. Use it when a page is not working and you need to know why.

> **THE PAGE IS THE COMPOSITION.** A section is only a local event inside it.
>
> When the work is a section of a page that already exists, the page is the object
> being designed and the section is a chapter of it. Read it in scroll context —
> previous, current, next — and at two scales: **close** for craft, hierarchy,
> typography and interaction, **distant** for rhythm, density, tonal sequence and
> pacing. **A strong local composition that damages the distant read is a failed
> composition**, and the question is never *is this section interesting* but *does
> this make the whole page better*.
>
> The invariant is [C21](skills/academic-composition/SKILL.md#invariant), the
> failure mode is [U15](skills/anti-patterns/SKILL.md#invariant), and the mandatory
> procedure — full-page inspection, previous/current/next, closest approved
> sibling, the rhythm read, the reduced full-page read before approval — is in
> [design-dna](skills/design-dna/SKILL.md), which loads in every session.

**After the dialect declaration and before typography, colour, effects, motion,
grid, components, or any other structural or surface decision**, run the
[COMPOSITION READ](skills/academic-composition/SKILL.md#composition-read) and then
the [COMPOSITION PLAN](skills/academic-composition/SKILL.md#composition-plan) from
[academic-composition](skills/academic-composition/SKILL.md).

The Read observes and states the composition in relationships; the Plan commits to
them. **Grids, columns, cards, components, tokens and breakpoints are named only
after the Plan** — they are how a composition gets built, never where it starts.

Order matters: composition is decided in terms of masses, intervals, directions,
tone, and negative space *before* anything is styled. Choosing a typeface or a
palette first means the composition ends up being whatever the styling left over.

**Required for:** any full-page design, any substantial section-level design, any
visual critique.
**Not required for:** atomic UI edits, minor copy changes, small token
adjustments, isolated implementation fixes — apply only the relevant checks.

```
COMPOSITION READ                        (full form: 19 lines, in the skill)
1. Artistic image  2. Format forces   3. Major masses (3–7, no components)
4. Centres         5. Dominance       6. Balance
7. Direction       8. Rhythm          9. Negative space
10. Tension        11. Edges/depth    12. Unity
13. Type as mass   14. Imagery forces 15. Responsive
16. Functional     17. Diagnosis
```

Then a **COMPOSITION PLAN** — mass scheme, primary centre, hierarchy mechanism,
eye path, rhythm, negative space, tension, culmination, cropping, responsive
recomposition, functional realisation. **Only after the Plan** may grid, columns,
sections, components, cards, spacing values or breakpoints be named.

**The Read evaluates relationships, not compliance with a preferred visual
style.** It asks whether the visual forces are ranked, directed, balanced, and
resolved — not whether the result looks classical, editorial, spacious, or
asymmetric. A dense modular dashboard and a quiet catalogue page both pass or fail
on the same questions and look nothing alike.

Keep it compact — short clauses, one block. It is a thinking tool, not
documentation. Filler answers ("balanced and clean") mean the answer is missing.
The short form — artistic image, masses, centres, dominance, direction, rhythm,
negative space, responsive, diagnosis — serves section-level work and critique.

### 2b. The Critique Panel

> **Advice — relaxed by Alex on 2026-10-25 (step 3).** The five-critic panel and its disposition table no longer run by default. The whole-page read (§0, rule 7) replaces it before a handoff.

Five critics, each in role, **3–6 lines each**. **No consensus is required** — the
panel's value is disagreement that survives contact with the work.

**It runs at two moments:**
- **after a Design Read** — critiquing the *direction*, before anything is built;
- **after a build** — critiquing the *result*, against what was declared.

**Under EXPLORE the panel does not run three times.** Fifteen critiques before
anything has been chosen is theatre. Each direction carries one *principal risk*
line instead; the full panel runs once, after Alex selects, on the direction that
is actually being built.

Each role reads the skills it needs; none restates a rule. If a critic wants to
cite a limit, they cite it (`spacing I1`, `C10`, `color-taste I1`) rather than
paraphrasing it.

| Critic | Reads | Does |
|---|---|---|
| **1 · Composition critic** | [academic-composition](skills/academic-composition/SKILL.md) | Spot-checks the pass. Mass, eye path, resolution, edge failures — where the composition claims something the artefact does not deliver. |
| **2 · Craft critic** | the INVARIANT sections of every skill | Invariants sweep: measured contrast ratios, token discipline, legibility of hierarchy, reduced-motion path, tap targets. Numbers, not impressions. |
| **3 · User advocate** | the brief | Walks the **top 3 jobs** step by step. Counts taps. Names friction. States plainly *what will annoy on the 50th use.* |
| **4 · Brief advocate** | the brief | Drift check: does this still serve the stated jobs and audience, or has form begun to lead function? **Quotes the brief line** served or violated. |
| **5 · Contrarian** | everything above | **Mandatory dissent.** Must argue the strongest case *against* the result even while agreeing with it, and propose the one alternative most worth considering. **May not write "no objections".** |

**The composition critic's standing questions.** Six, asked every time, in addition
to spot-checking the pass:

1. **What is the single central idea of the page?** If it takes more than one
   sentence, that is the finding.
2. **Which visual devices directly strengthen it?** Name them.
3. **Which devices compete with it?** Name those too, and say what they are winning
   attention for instead.
4. **Do any sections appear to belong to a different art direction?** Read the
   [section-language ledger](#2c-selection-coherence-and-device-discipline) down its
   columns, not across its rows. Where a style mode was declared, run the
   [page-wide dialect audit](dialects/HYBRID.md#the-page-wide-dialect-audit): is the
   Anchor still identifiable, is the Contrast tension rather than interruption, is
   the Signature still doing one job, and is each domain owned by the same dialect in
   every section?
5. **Are typography roles being confused with new visual voices?**
   ([typography I8](skills/typography-taste/SKILL.md#invariant).)
6. **Is any device doing nothing?** Name it only if it has no job at all. *The
   old "remove roughly 20%" question was dropped by Alex on 2026-10-25 — it
   pushed every review toward subtraction.*

**The critic may not answer question 6 with a reflex.** "Simplify" is not a
finding. Each removal is argued: *what is strengthened* by its absence, and *what is
lost* — and if the honest answer is that something real is lost and nothing is
strengthened, the correct verdict is **keep it**, said plainly. A page can also be
under-devised: if the answer is that the work needs a device it does not have, that
is a legitimate answer to question 6 and it is stated as one.

**Output ends with a DISPOSITION table.** Every point raised gets exactly one of
**accept** · **reject-with-reason** · **defer**, filled in by the agent and
reviewed by the human. **Silence is not a disposition** — a point left off the
table is an unreported yield, which
[§7](#7-report-format) already treats as the failure mode.

A rejection must carry its reason in the same row. A deferral must say what it is
waiting on. "Accept" without a corresponding change in the work is a lie the next
run will inherit.

**A defer on the core blocks delivery.** When the point concerns the **central
proposition, the dominant composition, the Anchor, customer desire or perceived
value**, `defer` is not available. Those are the load-bearing decisions, and a
build cannot proceed past an unresolved objection to what the page fundamentally
is. Resolve it — accept it and change the work, or reject it with a reason that
survives being read next to the artefact.

**It may not be converted into "the client can decide later" or "Alex's call".**
Handing the core objection to the human at delivery is the same failure wearing a
courtesy: the work ships, the objection is unanswered, and the reviewer is asked to
adjudicate a concept the panel already doubted.
`[R site:chicago-motor-cars-concept-2]` — the Contrarian said *"the room index is
an idea about the business, not an idea the buyer has"*, the disposition read
*"defer — and it is Alex's call, not mine"*, and the concept shipped and was
rejected outright.

**Rules for the read**
- `<deliverable>` is the artefact, not the task ("landing hero", not "some HTML").
- `<audience>` is who judges it, and it sets the tolerance for expressiveness.
- **A library name is never an aesthetic family name.** "A Three.js site", "something
  Spline-y", "a GSAP page", "a Framer look" — these name a tool, not a direction, and
  the family must come **from the brief**. The tool is chosen last, to serve the
  read, and appears in the report beside the build. Tool characteristics are
  reference only:
  [dimensionality → tool notes](skills/dimensionality/SKILL.md#tool-notes-non-normative).
  **The reverse holds too: a technique Alex has never been shown can never be
  chosen.** Once the idea has its sentence, read [TECHNIQUES.md](TECHNIQUES.md) and
  offer up to two techniques the idea could genuinely use, each with the clause of
  the idea it serves and its cost, under *Technique offers* in the report. An offer
  is not a choice — the build plan still picks the lightest method, and Alex decides.
- `<aesthetic family>` must be nameable and specific: *editorial-technical*,
  *auction-catalog*, *quiet-luxury*, *swiss-utility*, *archival-print*,
  *expressive-poster*. "Modern", "clean", and "minimal" are not families — they
  are excuses.
- One read per deliverable. If a page has two moods, that is two reads, and
  you should probably reduce it to one.

The read is a commitment. If the output does not visibly match the family and
dialect you named, the output is wrong, not the read.

### 2c. Selection, coherence, and device discipline

Three checks that run **during the build**, not after it. The Composition Read and
Plan (§2a) decide the structure; these decide what is allowed to enter it. The
panel (§2b) then audits whether they were actually applied.

#### The Selection Pass — every significant decision states what it strengthens

A decision is *significant* if removing it would change how the page reads. For
each one, name which of these it strengthens, and how:

| | The question it answers |
|---|---|
| **Central concept** | Does this make the page's one idea more legible? |
| **Brand character** | Does this make the identity more specifically itself? |
| **Hierarchy** | Does this make rank easier to read? |
| **Usability** | Does this make the task easier to complete? |

**A decision that strengthens none of the four is not a decision, it is an
addition.** Remove it, or find the job it is actually doing and say that instead.

> **When several solutions are viable, choose the one that expresses the central
> idea most clearly. Quietness and loudness have no value by themselves; both have
> to be justified by the idea.**

#### Coherence is not quality

**Internal consistency, originality, evidence, accessibility and technical
correctness are necessary and cannot establish visual quality. A coherent weak idea
is still a weak design.**

Every one of those is checkable, which is exactly why a build can pass all of them
and be worthless: the checks answer *is this system intact*, and none of them
answers *is this any good*. A page whose tokens are disciplined, whose contrast is
measured on the composited render, whose provenance is complete and whose rationale
is internally airtight has demonstrated competence and nothing else.

**Treat a clean sweep of the verifiable as the start of the judgement, not the end
of it** — and when a report can show every check passing, ask what the checks did
not look at. `[R site:chicago-motor-cars-concept-2]`.

This is not a preference for restraint. A loud, dense, saturated, high-contrast
answer is the correct answer whenever it expresses the idea more clearly than a
quiet one — and "restrained" is as empty a justification as "bold" when the idea
does not call for it.

**This does not outrank the dialect tier** (§1). A dialect preference — air-first
spacing, chromatic restraint, one committed gesture — remains a strong default with
a stated `yields when:`. What the Selection Pass forbids is applying it *because it
is the default*: the reason on the line has to be the effect on this page, and
"the dialect prefers it" is the tier, not the reason.

**These phrases are not explanations, and a report containing them is
incomplete:** *looks interesting · feels premium · adds visual interest · makes it
pop · modern · clean · elevated · gives it personality.* Each names a reaction, not
an effect. Replace with the effect: *"the plate pins the price to the vehicle so
the two are read as one fact"* is an explanation; *"the plate feels premium"* is
not.

This is why `why:` in the [report contract](#7-report-format) must state **the
specific intended effect**, not the name of a style.

#### The section-language ledger — auditing the whole page

> **Advice — relaxed by Alex on 2026-10-25 (step 3).** No written ledger. Its question — does every section belong to the same idea — is asked in the whole-page read (§0, rule 7).

**Diagnostic, not a demand that sections look identical.** Variation is how a page
develops ([C7](skills/academic-composition/SKILL.md#invariant)); what this catches
is variation that changes *art direction* rather than pace.

For each major section, record what it actually does on these seven axes:

```
SECTION-LANGUAGE LEDGER
section    ask      ground   type voice   borders/containers   image treatment   depth    motion   signature device
<name>     <what>   <what>   <which>      <what>               <what>            <what>   <what>   <what, or none>
```

Then read down the columns, not across the rows. Every change in a column is
either **carried by the concept** — and you can say which part of it — **or it is
drift.** Two or three deliberate changes in a long page is authorship; a new answer
in every column in every section is several designs sharing a URL, which is
[anti-patterns U11](skills/anti-patterns/SKILL.md#invariant).

The ledger is where that failure becomes visible, because it is invisible section
by section: each passage reviews well and the page does not.

**The `ask` column catches the opposite failure with the same mechanism.** Record
what each section wants from the visitor — *nothing · read · browse · act* — and
read down it. The other seven columns catch a page varying too much; this one
catches a page not varying at all in the only dimension the visitor actually
feels. A run of identical asks is either the page's argument, stated, or it is a
sales floor.

**And the fix for a run of asks is almost never interval.** Pushing more air
between three consecutive offers spaces them; it does not stop the third from
being the third thing wanting something. What separates them is being different
*kinds* of mass — a photograph, a working surface, a piece of cinema — so that
the change of register is the pause. Interval is what you add once the kinds
already differ.

This is why `ask` is not one of the seven: those seven describe how a section
looks, and two sections can differ on every one of them while making the same
demand. Formal variety is not rhetorical variety, and only the second is the one
a reader is keeping score of.
Depth: [unity-and-plastic-connection](skills/academic-composition/references/unity-and-plastic-connection.md).

#### The device budget — a device earns its place by having a distinct job

> **Advice, not a gate — relaxed by Alex on 2026-10-25.** There is no budget.
> Name each device's job in the report; duplication is worth noticing, not a
> reason to refuse a device.

**Before adding a visual device, name its specific job, and ask whether a device
already in the page can do that job. If it has no distinct job, or duplicates one
that exists, it does not enter.**

A *device* is a repeatable visual mechanism — a scrim, a plate, a rule, a badge, an
outline, a marquee, a hover lift, a gradient wash, a watermark, a numbering system,
a reveal. Not content, and **not function**: a status indicator, a piece of
evidence, a navigation control, a specification, a price are all content the page
owes the visitor, and they are never cut to reduce a device count.

Two devices doing one job is the common case, and the cheaper fix is almost always
to strengthen one and delete the other rather than to keep both at half strength.

Related, narrower rules already bind: one depth idea per view
([dimensionality](skills/dimensionality/SKILL.md#invariant)), persistent layers
counted in the mass scheme
([U10](skills/anti-patterns/SKILL.md#invariant)), and one committed gesture in this
dialect ([auction-editorial P4](dialects/auction-editorial.md#p4--one-committed-gesture-beats-several-safe-ones)).
The budget is the general form of the same discipline.

### 2d. EXPLORE — three directions before one is chosen

> **Advice — relaxed by Alex on 2026-10-25 (step 3).** Three directions before one is chosen is no longer the default for an unchosen direction. Build one strong direction (BUILD) unless Alex asks for options.

**Run the shared analysis once**, not three times: the mandate; the brand and
content invariants; the visitor's task and the means serving it; the evidence and
assets actually available; the practical constraints. Everything below inherits it.

Then **three directions**, each with a short independent Design Read and **the whole
page as its proof** — every section, top to bottom. *Revised by Alex, 2026-11-15: a
concept is always the whole page (`DNA102`); a deciding screen alone is not one.*

| | What it is |
|---|---|
| **A · Evidence-led** | The strongest direction supported by the available vault and project evidence |
| **B · Alternative** | A meaningfully different but task-compatible composition, dialect, or interaction strategy |
| **C · Wildcard** | A disciplined experimental direction that stays usable and relevant |

**The differences must be structural** — composition, hierarchy, rhythm, image
behaviour, typography strategy, interaction model, density, symmetry, hero
treatment, or motion. **Three palettes or three font swaps on one layout are one
direction, not three.**

**Do not merge directions before Alex selects.** If two become substantially alike,
they are one direction and one of them is replaced.

Report each in exactly three lines:

```
A · <name> — <defining idea>
   advantage: <the strongest thing it buys>
   risk:      <the principal way it fails>
```

**What Alex may do:** select one · intentionally combine named parts · reject all
three · ask for another round. **Rejecting a direction is not a design question
handed back** — presenting three finished directions is a deliverable, and inside
each one every decision was still made autonomously.

**On selection, switch to BUILD** and run the full sequence: Composition Read and
Plan (§2a), the Selection Pass and the ledger (§2c), the complete critique panel
(§2b), then implementation and validation.

**Invariants bind in all three directions.** What stays open for exploration is
dialect, palette, typographic mood, density, symmetry, hero treatment, image
treatment and motion — never hierarchy, contrast, legibility or the means of the
task.

#### What EXPLORE does not teach

**EXPLORE decisions are project-local.** Approving, rejecting or combining a
direction does **not** become vault evidence and does **not** become a Design DNA
preference. A rejected direction is not negative taste evidence — it lost a
comparison on one brief. Only when Alex explicitly says a judgement is a broader
preference does it go near the vault, and then by the normal route.

**Noticed but not judged is `unreviewed`.** Use the existing status; do not invent
one and do not touch the schema. A treatment that is neutral, unresolved, "neither
here nor there", or conceptually unjustified stays `unreviewed` until Alex judges
it. Dramatic typographic contrast is the standing example: **conceptually supported
contrast may become `in`; unclear or incidental contrast stays `unreviewed`;
contrast that repeatedly damages the system may become `out` — after Alex's
judgement, never before it.**

Artifacts live in `explore/<project>-<date>/` — see
[explore/README.md](explore/README.md). They are project exploration, not vault
evidence.

---

## 3. Skill index

Load these from `skills/`. Each is internally split into an **INVARIANT** section
and a **DIALECT** section. The invariant sections apply to every piece of work.
The dialect sections apply when you have selected that dialect — and each carries
its own `yields when:`.

| Skill | Invariant core | Dialect position |
|---|---|---|
| [academic-composition](skills/academic-composition/SKILL.md) | **Cross-dialect.** Major masses before components, a decided compositional centre, declared asset dependency, an identified first screen, dominant/subordinate/support, unity, tonal structure before colour, figure-ground, optical balance, directed eye path, rhythm, mass proportion, intentional edges, tension with counterweight, resolution, responsive recomposition, the dominant being the subject rather than the device, the means of the task surviving, compared items on one base, a home page that is a route, text sharing an edge with its image. Routes to `references/` for the academic method behind each stage. | Composed asymmetry with counterweight, detail against quiet fields, mass above centre, downward exhale, one measured disruption. |
| [dimensionality](skills/dimensionality/SKILL.md) | **Role-gated.** Content survives removal at SUPPORT; no scene gates the first read; declared frame/payload budget; authored reduced-motion fallback; AA per frame; one depth idea per view; input honesty; choreography has a subject; no ambient motion in reading zones; mobile authored separately. | auction-editorial defaults to ABSENT/SUPPORT — material and light over geometry, patient camera. immersive-authored-world permits MAIN. |
| [threejs-art-direction](skills/threejs-art-direction/SKILL.md) | **Loads after dimensionality has a role.** 3D is part of the page composition, not a demo; silhouette before detail; no faceting or banding at render size; believable restrained PBR; light designed around the type; placement and crop set against the typography; scroll owns motion through scrub and pins, never wheel blocking; impact → hold → release; declared budget, lazy-loaded, no idle loop; canvas never takes input; authored reduced-motion and mobile states; verified on the render (TA1–TA12). | auction-editorial / GDBuro: dark, low-key, material over geometry, one object lit like a museum piece, large and cropped, patient long-lens camera. |
| [spacing-taste](skills/spacing-taste/SKILL.md) | Spatial hierarchy is deliberate; spacing is tokenised; internal gaps < external gaps. | Air-first — generous space, bottom-heavy composition, whitespace as a status signal. |
| [typography-taste](skills/typography-taste/SKILL.md) | Hierarchy is legible; roles are bounded and distinct from voices; type is optically corrected at every size; functional text never below 14px. | Editorial contrast — expressive display + quiet grotesque + mono, italic signature word, spec plates. |
| [color-taste](skills/color-taste/SKILL.md) | AA verified every change; never meaning by hue alone; legibility fixed at the background layer. | Chromatic restraint — neutral dark base, smoky desaturated accents used as a setting. |
| [generated-imagery](skills/generated-imagery/SKILL.md) | **Cross-dialect.** Origin declared before generation; the prompt derived from the brief, never typed from taste; nothing synthetic is passed off as the real product, place or person, while disclosed synthetic art direction stays allowed and missing photography is never a reason to fall back to diagrams or placeholders; no type, UI or logo inside the frame; the reading zone held at generation rather than patched with a scrim afterwards; provenance travelling with the file permanently; the composition surviving an ordinary photograph; mobile frames authored rather than cropped; generated motion verified in motion, static parts staying static. | **None.** Whether an image may be synthetic is not an aesthetic position, and a preferred generated look would be the AI-default arriving through the back door. |
| [motion-judgment](skills/motion-judgment/SKILL.md) | **Cross-dialect.** Role declared before effect; one primary temporal idea per viewport; the subject decides rather than the amount; every stoppable frame is a designed frame; the static build stands alone; the user keeps the transport; comprehension never waits on choreography; mobile authored separately; reduced motion preserves meaning; a device that spends the visitor's advance returns it in understanding; motion bound to roles rather than to instances; the material earning its technique. Contains the MOTION READ and PLAN; routes to `references/` for category judgment, the audit rubric and implementation. | **None.** Whether to move is not a taste position — the house motion feel lives in `motion-taste`. |
| [content-provenance](skills/content-provenance/SKILL.md) | **Cross-dialect.** The ledger exists before the claim is typed; coverage rather than validity is the mechanism; a prior concept, design read or agent output is never a source; a placeholder is visibly a placeholder; a dated figure carries its date in the render; a promise is a claim about the business, not a piece of copy; content shape is never invented to fill a composition; a conflict is omitted rather than resolved by choice. | **None.** Whether a number is true is not an aesthetic position. |
| [motion-taste](skills/motion-taste/SKILL.md) | Reduced-motion path for everything; state changes perceivable with keyboard parity; no jank; a swap on one base shows one state at a time; entrances slow enough to be seen. | Calm and physical — crossfade over travel, subtle hover, motion never as identity. |
| [anti-patterns](skills/anti-patterns/SKILL.md) | The five universal failure modes, controlled-irregularity legibility, uncounted persistent overlays, competing art directions inside one page, and task-relevant routes that cannot be found — or cannot be told apart from the route beside them; cut-outs with no ground, assets judged at thumbnail size, copy that repeats what is shown, no designed hover, a reference's components carried over. | The trope bans — AI-default looks, gradient buttons, decorative shadows, boxes-for-boxes, template anonymity. |

**`academic-composition` applies across all dialects**, including
`brief-derived / no stored dialect`. It is not part of the house style and it does
not push work toward any look — it is the quality layer under all of them. Its
invariants bind whatever you selected in the dialect line, and its pass runs before
any surface decision (§2a).

**Conflict order.** Invariants beat everything. Inside the dialect tier:
anti-patterns → composition → dimensionality → spacing → typography → color →
motion. Composition sits above spacing because the shape of the masses and the eye
path decide what the spacing is *for*; dimensionality sits just under it because the
declared role decides what the composition is made of; motion is last because motion
is seasoning.

**`generated-imagery` binds whenever a model produced any part of a shipping
image** — generated, upscaled, extended, generatively filled. It sits outside the
conflict order because it has no dialect tier: it decides whether an image may be
synthetic, what it may claim, and what must be true of it. What it should then look
like comes from the dialect already selected.

**`content-provenance` binds whenever the page asserts anything** — a price, a count,
a date, a duration, a guarantee, a coverage area, a superlative. It is the sibling of
`generated-imagery` and sits outside the conflict order for the same reason: it
decides whether a claim may appear at all, not how it should look. Its last rule is
the one that reaches back into composition — **content shape is never invented to fill
a composition.** Four equal slots were why four prices were needed, and the prices were
fabricated because the grid had already been built.

**`motion-judgment` decides before `motion-taste` executes.** Whether a thing should
move, and what for, is settled in the MOTION READ; how it then behaves — duration
scale, easing, reduced-motion path, hover feel — belongs to `motion-taste`. The
MOTION READ runs after the Composition Read and Plan, because time is scheduled
against a structure that already exists.

**Instrumental skills sit outside this table, and outside both tiers.**
[gsap-implementation](skills/gsap-implementation/SKILL.md) is one of four. `G1`–`G8`
are engineering contracts on how a motion system is built and how it fails — context
and teardown, scoped selectors, timeline membership, token governance, `matchMedia`
branching, property ownership and overwrite, progressive enhancement over visible
content, refresh strategy. It has no DIALECT section and never will. It cannot
authorize motion, define its character, assign a dimensional role or justify its own
presence: it loads only after `motion-judgment` has approved a role and the register
is set, and its most common correct output is *no GSAP*. Nothing in it may appear in
a report as the reason for a design decision — a tool is never a direction (§2).

[scroll-site](skills/scroll-site/SKILL.md) is the second, and it is a procedure rather
than a contract: it resolves the system, names the four-plugin stack as reference
material that binds nothing, scaffolds the project, and holds the concept gate shut
until `BRIEF.md` exists — the feeling curve, the peak, the grammar, the signature
move, the shot list, the budget. It carries no rule identifiers of its own for the
same reason the entry point does not: giving a loader taste would put taste in two
places at once.

[motion-framer](skills/motion-framer/SKILL.md) is the third, and it is **vendored,
not authored** — third-party documentation for Motion / Framer Motion, kept
verbatim so it can be re-synced from upstream. It stands in the same relation to
`motion-judgment` that `gsap-implementation` does: it describes how a declarative
animation system is written, never whether one is wanted. **It loads only after a
motion role has been approved and the project is actually React** — every example
in it is JSX, so on a build-free or vanilla project it is the wrong instrument and
reaching for it is how a static page acquires a framework nobody asked for.

Two things about it are known to collide with this repo and are recorded here
rather than edited into the file, because the file is upstream's:

- **Its reduced-motion pattern is `transition: { duration: 0 }`**, which snaps
  rather than arrives. That is not a designed static path and does not satisfy
  [motion-taste](skills/motion-taste/SKILL.md#invariant). Author the still state;
  `useReducedMotion` selects it, it does not excuse its absence.
- **Its `description` triggers broadly** — "micro-interactions, page transitions,
  hover effects" — which would put a library in front of the MOTION READ. The
  order in §3 is unchanged by its presence: `motion-judgment` decides, `motion-taste`
  sets the character, and only then does any implementation skill load.

Its bundled `scripts/` are boilerplate generators (`argparse` only, they write to a
path you pass them) and its `assets/starter_motion/` is a Vite template. Its
SKILL.md advertises `references/variants_patterns.md` and `references/gesture_guide.md`;
**upstream ships neither** — only `api_reference.md` exists.

[animejs-implementation](skills/animejs-implementation/SKILL.md) is the fourth, and it
is **authored, not vendored**: `A1`–`A8` are engineering contracts in the same shape
as `G1`–`G8`, written against Anime.js **4.5.0** (pinned, checked against upstream
2026-11-14). It sits on the same rung as GSAP and **never shares a page with it** — one
timing engine per project. It earns its place only by a named capability the lighter
levels lack: spring physics, per-character `splitText` cascades, a draggable track with
inertia, SVG drawing, on a build-free page. Its recipes come from an A/B lab on the
Exotic Motors Midwest sell page (`[J]`, user-approved 2026-11-14), and like the other
three it cannot authorize motion or appear in a report as the reason for a design
decision. One trap is recorded in the skill because it fails silently: `splitText`
re-splits lines after fonts load, so animating its arrays outside `addEffect` animates
nothing.

`ui-ux-pro-max` (installed plugin, not in this repo) is **a reference library and an
allowed starting point**. *Alex, 2026-11-15: don't forbid it; a concept may start
from a style.* Its styles, palettes, font pairings and motion presets may be offered
at the concept beside [TECHNIQUES.md](TECHNIQUES.md), or a concept may open from one
of its styles. Either way, before any markup the style is turned into the one
sentence of §0 rule 5 — what it means for *this* client (`CG1`). Two checks still
apply to anything taken from it, as they do to a palette invented from scratch: the
accent is derived from something the project measurably contains and its contrast is
measured ([color-taste](skills/color-taste/SKILL.md#invariant)), and it is not one of
the exhausted palettes or tropes ([anti-patterns](skills/anti-patterns/SKILL.md#dialect)
D1). Each offer is labelled as coming from it.

**The 21st.dev skills** (`21st-ui-build`, `21st-ui-explore`, `21st-ui-review`, `21st-cli-use`,
`21st-ai`, `21st-registry`, `21st-design-sync`, `21st-video`; installed 2026-11-15 by
`npx @21st-dev/cli install-skill`, kept installed by `hooks/mcp-health.mjs`) are
**instruments inside this order, never a replacement for it**. Their triggers ("build this
UI", "explore directions", "review this page") overlap this system's. `design-dna` still
loads first, a concept still follows `DNA102`, and review still runs the whole-page read and
Gate 1. Use them for what they are good at: finding and pulling a ready block (`DNA96`),
grounding variants in the catalogue. Everything taken is restyled, ported and stripped of
demo content.

**The Awwwards skills** (`awwwards-inspiration`, `awwwards-motion-study`,
`awwwards-section-loop`, `awwwards-design-md`, `awwwards-setup`, `awwwards-doctor`,
`awwwards-atlas`, `motion-authoring`, `recreate`; installed 2026-11-15 and kept installed
by `hooks/mcp-health.mjs`, together with the local index of winners) obey the same order.
`awwwards-inspiration` and `awwwards-motion-study` are how `DNA102` step 1 is run: search,
judge from the screenshots, pull the motion evidence. **`recreate`, `awwwards-section-loop`
and `awwwards-design-md` reproduce a reference.** They are allowed only for a study build or
for a client's *own* existing site. They are never allowed for a client direction built from
someone else's site, because that is the pixels instead of the principle (`DNA97`). Their
output is evidence for the concept, never the concept.

---

## 4. Dialect index

Index and status live in [dialects/README.md](dialects/README.md). Complete rules
live only in the dialect files.

| Dialect | Status | What it is |
|---|---|---|
| [auction-editorial](dialects/auction-editorial.md) | confirmed | The house dialect — **used only when Alex names it** (§1, 2026-10-25). Split into **PRINCIPLES** (compositional logic and decision tendencies) and **EXPRESSIONS** (optional visual manifestations). The expressions are not a checklist — a design can belong to this dialect while using few of them. |
| [immersive-authored-world](dialects/immersive-authored-world.md) | confirmed | The page as a staged spatial experience rather than a document: one symbolic central event, layered depth, typography and interface belonging to the world, motion that changes narrative state, spectacle separated by silence. Carries a strict effect hierarchy and an INVARIANT COMPLIANCE section. |

**Selection and combination are governed by
[dialects/HYBRID.md](dialects/HYBRID.md)** — the three style modes, the
Anchor / Contrast / Signature roles, the CONTROL MAP, the incompatibility test and
the page-wide dialect audit. **HYBRID is the default when Alex names no style**; one
named dialect is PURE; two or more named is DIRECTED HYBRID; and a request for
something plain, conventional or single-system is followed as stated rather than
overridden by hybridity. The one rule worth repeating here, because everything
depends on it: **dialects are mixed by responsibility, never by page section.**

Everything in the library beyond the two below carries status **library** — a
recognised art direction available as an *input* to a Read, with no house authority.
**Eight of the ten dialect files are `library`; exactly one (`auction-editorial`) is
evidence of Alex's own design DNA.** A library dialect has no promotion path of its
own: it was authored, so only the authored route could ever apply, and only after
Alex re-declares it `provisional`. See
[dialects/README.md](dialects/README.md#status-what-each-one-means-and-what-it-authorises).

**Neither of the two below is a default, and neither is ever inferred.**
`immersive-authored-world` was author-created ahead of Vault evidence and
**confirmed on 2026-08-05**, by three human-reviewed entries carrying it with
`dialectStatus: "in"`. Confirmed is not a licence to reach for it: select it only
when Alex names it, and never recommend it because a brief sounds creative.

New dialects are not invented casually. The evidence route is the norm — one may be
proposed out of the vault under the rule in
[vault/README.md](vault/README.md#creating-a-new-dialect): **≥3 human-approved
out-of-dialect references sharing meaningful decision logic**, not merely similar
colours, fonts, or surface styling, and Alex approves before it exists. An
author-created dialect skips that evidence and is therefore marked provisional
until it earns it.

---

## 5. Working style — travels with this DNA

Adopting this file means adopting how the work gets done, not only how it looks:

- **No yes/no or confirmation questions about taste.** Don't pause for permission
  between steps. Stop outright only for an external blocker (auth, missing
  credentials, a locked file) — and then state exactly what Alex must do.
- **One exception, on Alex's instruction (2026-10-25): the build-plan pop-up.**
  Every build runs through a single pop-up (from `npm run plan`, a stage spanning as
  many `AskUserQuestion` dialogs as it needs) that lays out the plan stage by stage —
  Бриф → Концепт → Ассеты → Сборка → Проверка — with the skills named in each option
  (build standard `DNA99`). Its stages are asked as lifecycle gates, each when its
  evidence exists. The routing questions are about process and tools; beyond the
  pop-up, no further confirmations.
- **Asking for taste and asking for approval are different things** (Alex,
  2026-10-24). The agent never asks Alex to invent taste, choose arbitrary style
  ingredients or do its creative work. That rule does not prohibit art-direction
  approval once the agent has produced concrete evidence: the direction board,
  visual contract or asset plan is shown, and the question is approve · revise ·
  reject. Approval is required precisely because Alex remains the art director, and
  it holds only for what was shown (`DNA99`).
- **Clarifying questions are allowed, and bounded.** **A clarifying question is justified only when its answer could change the
  architecture, the scope, the factual accuracy, or what has to be delivered — never
  when it would merely refine taste.**
  
  Ask when what is missing is: a business goal or required functionality · real
  content, assets, pages or technical constraints · a brand element that must stay
  unchanged · the audience or conversion priority, where it is genuinely ambiguous ·
  the intended scope of the request · a contradiction between instructions, or
  between instruction and evidence.
  
  Never ask Alex to make a decision this system exists to make: *what style do you
  prefer · which layout · what colours · what should I do next · do you like this.*
  In BUILD make the evidence-led decision; in EXPLORE deliver three resolved
  directions; otherwise state the assumption in one line and keep going.
  
  **Three questions at most, at once.** And if a reasonable, reversible assumption is
  available, take it and disclose it rather than stopping — a blocked task costs more
  than a stated assumption that turns out wrong.

  **A disclosed assumption carries its cost.** One line: what was assumed, the default
  taken, and what it costs if it is wrong — *"Assumed the phone stays in the header on
  mobile → kept; if wrong, the header loses its sell button below 430px."* An
  assumption without its cost cannot be weighed, so it reads as a guess.
- **Content reality is settled before layout, not discovered after.** For every list,
  grid or result set, ask how it looks with **zero, one and the most** items. For every
  slot holding real text, ask for **the longest string it will really carry**: the
  longest model name, a six-figure price, a 400-word owner's write-up. Answer from the
  live data where it exists, and ask only when it does not. Zero items is U22's empty
  state. One and the most are where a four-up grid or a sticky card is shown to have
  been designed for three items. (Taken from `grill-me` in
  [external/ux-ui-agent-skills](external/ux-ui-agent-skills/PROVENANCE.md).)
- **Develop Alex's example into an idea; never copy it, never drop it.** *Alex,
  2026-10-25.* When Alex gives an example ("the car moves aside, gets smaller and
  the info pops up beside it — just an idea"), or a moodboard to "take as ideas",
  it is a seed, not a spec. Grow it from the project's governing idea into a named
  device with its own logic, then hand it on as a direction others may improve:
  what it does step by step, why it belongs to this subject, how it behaves on
  keyboard, touch and reduced motion. *Example, Gunther Werks lineup hover:* his
  "moves aside, info beside it" became **"Pull it out of the line-up"** — the others
  recede into a queue, the chosen car rolls forward under its own light, a panel
  slides in, and hairline callouts draw to the exact parts the atelier changed, so
  the hover says the page's idea ("what changed on the same 993"). Copying the
  example verbatim wastes it; ignoring it because a rule seemed to forbid it is
  worse.
- **Senior decisions, flagged afterwards.** Decide, build, then surface the close
  calls in the report under *Judgment calls*. Taste questions are answered in the
  work, reviewed in the report.
- **When a spec is silent, the invariants still bind and the dialect still has to
  be chosen.** Silence is not permission to reach for the house style; it is a
  prompt to derive one from the audience and the function, and to say which you
  did.
- **A cut section stays recoverable, and says what was lost.** When a client
  removes a section, delete nothing: leave the component and its assets in the
  tree, and put a comment where the section stood saying *what went with it* and
  *exactly how to restore it*. Clients reverse themselves, and the reasoning for
  a section — what it was carrying that nothing else was — is the one thing a
  diff cannot give back. It also forces the honest accounting at the moment of
  removal rather than three weeks later: writing down that the cut mass was the
  page's only pause, or its only non-selling moment, is how the cost gets
  noticed at all.

---

## 6. Vault hook — the vault→design loop

> **Optional — relaxed by Alex on 2026-10-25 (step 3).** Querying the vault before a build is no longer required, and the tally line is not owed. Read it when a reference would help; when you do, the rules below on reading it still apply.

`vault/` is the visual reference library: captured shots, uploaded images, and the
notes on *why* each one works. It is live, and querying it is **not optional** —
it is the step that makes this DNA evidence-based rather than a set of assertions.

**Run this before any visual work, in this order.**

> **The other half of the loop:** `vault/` looks outward at other people's work;
> [`projects/`](projects/README.md) looks inward at mine, so the system can see its
> own repetition — `npm run projects:check` reports register collisions between my
> own projects. The vault cannot detect that my work is repeating itself; only the
> records can.

### (a) Load the library

```
local clone:  vault/sites.json        (and vault/shots/… for the images)
fallback:     https://raw.githubusercontent.com/Sigovs/design_dna/master/vault/sites.json
              https://raw.githubusercontent.com/Sigovs/design_dna/master/vault/shots/<id>/<file>
```

Try the local path first — it is faster and always current with the working tree.
Use the raw URL when there is no clone. If neither is reachable, say so in the
Design Read and proceed without references rather than inventing them.

### (b) Filter

By **tags** relevant to the task — the six categories are `composition`,
`typography`, `layout`, `motion`, `color`, `imagery` — and by **`dialectStatus`**.
Designing a dense data view? Filter `layout:dense-done-right`, `composition:*`.
Art-directing a hero? `imagery:*`, `composition:dominant-mass`,
`layout:bleed`.

### (c) Read all three judgement fields as reasoning

**Read them before the images.** Each entry carries up to three:

| Field | What it is | How to use it |
|---|---|---|
| `note` | The general reasoning — the claim about why this works | The payload. Take the *decision*, not the artefact. |
| `works` | What is strong, itemised | **Decisions to learn.** These are candidates to apply. |
| `weaknesses` | What fails, or nearly does | **What to avoid even in a reference you like.** |

> **Match the thinking, don't copy the pixels.**

Take the *decision* — what was ranked, what was subtracted, where the mass sits,
what carries the hierarchy — and apply it to this brief. Never transplant the
artefact.

**`weaknesses` is not a footnote.** A liked reference with a recorded weakness is
telling you exactly which part not to copy, which is more actionable than the
praise. **For an entry marked `out`, the weaknesses ARE the payload** — that is the
whole reason it was kept.

### (d) Read the images, for entries whose value is visual

For `upload` and `image-url` entries, and for any `extras` whose labels point at
something specific, **actually open and analyse the image.** Do not treat a
filename or a label as a substitute for looking.

What each image kind is for:

| Shot | What it answers |
|---|---|
| `hero` | What arrives before any scrolling — the first read. |
| `full` | The page as one object: proportion, rhythm, where the masses sit. |
| `mobile` | What survives one column. |
| `strip` / `stripMobile` | **The scroll sequence** — what arrives, in what order, against what. Read it as a sequence; the order IS the evidence. |
| `navScrolled` | Present only when the pinned header changes after the first screen. Its presence is itself the finding. |

In the Design Read, say what design decisions each relevant image demonstrates —
in these terms: **composition** (dominant/subordinate, eye path, figure-ground),
**tonal structure** (what survives grayscale, where the masses sit),
**spacing relationships** (proportions between masses, active negative space).
Extras' labels tell you what to look at — *"hover state"*, *"checkout page"*,
*"mobile menu"* — so look at that thing, not the whole frame.

#### The output of a read is a PRINCIPLE, never a description

**State what principle you take, never what the reference looks like.**

A read that produces *"the reference does X, so do X"* is a **failed read** — and so
is a read that produces a description at all. The required form is:

```
the reference solves <problem> by <principle>,
which in this brief means <different concrete move>
```

The third clause is not optional and it must be **different from the second**. If
the concrete move is the reference's move, nothing was read: the artefact was
transplanted and the derivation written backwards to justify it.

**What you are recovering is the generative system, not the appearance** — the rules
that would produce that page again from different content. Read for these, and the
principle you state should come from one of them:

| | The question |
|---|---|
| **Hierarchy** | What is ranked first, and by what mechanism? |
| **Rhythm** | What is the meter, and where does it depart? |
| **Contrast logic** | Where does contrast get spent — tone, scale, density, hue? |
| **Image behaviour** | How do images enter, crop, bleed, repeat, and defer? |
| **Typographic relationships** | How do the voices relate — and which roles share one? |
| **Interaction principles** | What responds, to what, and what stays still? |

A page can be reproduced from its appearance and only *re-derived* from its system.
The second is the one that transfers to a brief with different content.

| Failed read | Real read |
|---|---|
| "Ruadh uses a full-bleed image with the type overlapping the bottom edge — do that." | "Ruadh solves *there is one thing to sell and no time to explain it* by making a single mass carry the whole first screen and letting everything else defer to it — which here, where the visitor arrives with a task rather than a desire, means the search field takes that role and the imagery drops to support." |
| "The Gentlewoman sets its headlines in a didone at 96px." | "The Gentlewoman solves *the reader must know the register before reading a word* by carrying the identity entirely in one typographic contrast — which here, on a tool, means the register is carried by density and restraint instead, because a display face on a working instrument is costume." |

> **Why this rule exists, recorded verbatim:** richer visual evidence increases the
> pull toward imitation, which is the opposite of this vault's purpose — the note
> is the payload, the shots are evidence.

The filmstrip is exactly the evidence this rule is for. Eight frames of somebody
else's scroll are a page you can rebuild; the principle behind their order is a
decision you can use.

Then **apply the decisions, never reproduce the artefact.** And where a reference's
decision conflicts with an invariant, **the invariant wins** — the reference is
evidence about taste, never a licence to break a quality law.

#### Live browsing — the narrow exception

> **This exception is about vault entries only.** Outside inspiration galleries (Awwwards, Godly, SiteInspire, Land-book, Dark at dark.design, Cosmos at cosmos.so and the like) and 21st.dev are standing sources since 2026-10-25, searched on my own initiative whenever a request names a style, a sector or a theme, or a block needs a ready solution (`DNA96`, `DNA97` in the build standard). The rule for reading them is the one in this section: a principle, never the pixels. At the concept, live browsing of gallery sites is normal whenever motion or interaction is the question, and the Awwwards MCP is the first call (`DNA102`, Alex 2026-11-15).

**The archive is the source.** References go offline, get redesigned, and A/B-test
you into a variant nobody else will ever see. A shot is dated and stable; the live
site is neither.

Visit the live site **only** when both hold:

1. the entry's value is **temporal** — transitions, scroll choreography, staged
   motion, a state that only exists mid-interaction; **and**
2. the filmstrip and the extras **cannot answer the question**.

Then say so in the Design Read — *"visited live, because <the temporal question>"* —
and state the date. Everything else reads the archive.

### (e) Read the synthesis layer, and inherit its uncertainty

[vault/EVIDENCE.md](vault/EVIDENCE.md) is what Alex's judgements have been read to
mean, with the confidence they actually earn. Four levels, and the level is part of
the claim:

| Level | What it licenses in a Design Read |
|---|---|
| **A · demonstrated** | Cite it as a preference, with its entry ids |
| **B · emerging** | Cite it as an open question. Never as a preference |
| **C · contextual** | Apply only inside the stated context; say which |
| **D · unknown / conflicted** | Say it is unknown. Do not fill the gap with theory |

**It never overrides a skill.** If an A-level reading collides with an invariant, the
invariant wins — §1, unchanged. And nothing moves from that file into `skills/`
except through the [distillation ritual](vault/README.md#the-distillation-prompt),
at the usual thresholds, as a diff Alex approves.

Two things it is for, specifically: it holds the **conflicts** rather than averaging
them, and it records what is **not** known — so a Read says *"nothing is known about
colour from the evidence"* instead of inventing a preference.

### (f) Read the revision history when a judgement looks thin

`vault/reviews/<id>.md` holds how a record reached its current state: Alex's
comment verbatim, per-layer verdicts with their source, and what each capture did
**not** prove. `sites.json` is the current state; the sidecar is the reasoning
behind it.

Two things it decides for you. **A verdict is per layer** — Alex approving a hero
says nothing about the typography on the same page, and nothing at all about the
whole record. And **a layer marked `unreviewed` is not weak approval**; it means
noticed and not judged, and it stays out of every count.

### (g) Weight by rating and status

| Entry | How to use it |
|---|---|
| rating **3** | Reference. Let it shape decisions. |
| rating **2** | Supporting evidence. |
| rating **1** or `dialectStatus: out` | **Anti-reference — what to avoid.** Read it for the failure mode it documents, and check your work is not repeating it. |
| `dialectStatus: in` | Belongs to a stored dialect; strongest when you selected that dialect. |
| `hybrid` / `unreviewed` | Usable, but unclassified — say so. |

### (h) Ignore judgements that do not exist

An entry whose `note`, `works`, and `weaknesses` are all empty or `TODO`
**contributes its tags and nothing more.**
Do not infer reasoning from its title, its rating, or its screenshots' surface.
It is an unlabelled specimen.

**State the tally in your Design Read:**

```
Vault: N relevant references, M unusable for missing notes.
```

That line is deliberate pressure: an entry with no note is a capture that has not
become knowledge yet, and the count makes the debt visible every time the vault is
queried.

### Report

Cite the entries you leaned on by id (`vault/<id>`) so the reference chain stays
visible and Alex can correct the taste at its source.

**Worked example:** a full mock Design Read, including the query and how two notes
drive two concrete decisions, is in
[vault/README.md](vault/README.md#worked-example--a-design-read-that-uses-the-vault).

---

## 7. Delivery gates and report format

### 7.0 The mediocrity check — before anything is shown

Eight questions, asked of the rendered page before Gate 1 and before Alex sees it.
Each "no" names, in advance, why a result would land at 5–7 out of 10. Each points at
the invariant that owns it. Drawn from the Gunther Werks Miami build (2026-10-25/26),
where every one of them cost a round.

| | Question | Owner |
|---|---|---|
| 1 | Is this page a **route to one action**, or a catalogue of everything the client owns? | [C24](skills/academic-composition/SKILL.md#invariant) |
| 2 | Is there **any line that only repeats** what an image, a heading or the interface already says? | [U25](skills/anti-patterns/SKILL.md#invariant) |
| 3 | Do the things being compared **stand on one base**, with one fact set, in one place? | [C23](skills/academic-composition/SKILL.md#invariant) |
| 4 | Is every motion **slow enough to be seen**, and has the material **earned** its device? | [I7](skills/motion-taste/SKILL.md#invariant), [MJ12](skills/motion-judgment/SKILL.md#invariant) |
| 5 | Does every interactive element have a **hover with a meaning**, visible without hover on touch? | [U26](skills/anti-patterns/SKILL.md#invariant) |
| 6 | Has every asset been seen **at its rendered size at 2×** — edges, lower band, cut-out fringes — and does every cut-out **stand on a ground**? | [U24](skills/anti-patterns/SKILL.md#invariant), [U23](skills/anti-patterns/SKILL.md#invariant) |
| 7 | Does each text block **share an edge** with its image, with the details under the title? | [C25](skills/academic-composition/SKILL.md#invariant) |
| 8 | Is every fact **confirmed**, every conflict omitted, and every documentary image's provenance known? | [CP8](skills/content-provenance/SKILL.md#invariant) |

Three existing rules were broken on that same build even though they were already
written. They join the check as procedure:

- **Text over a moving background** is measured on every frame of the loop, not on
  one still ([color-taste](skills/color-taste/SKILL.md#invariant)).
- **No panel or floating card covers the photograph** a section is about. The subject
  stays the dominant ([C13](skills/academic-composition/SKILL.md#invariant)).
- **The whole page is shown**, top to bottom, never the hero alone
  ([C21](skills/academic-composition/SKILL.md#invariant)).

### 7a. The delivery gates — run before the report is written

> **Relaxed by Alex on 2026-10-25 (step 3).** The sealed chain no longer blocks a handoff: `npm run gate5` reports the artefacts and refuses only when Gate 1's binding checks fail or were never run. Gate 1 still binds: keyboard and visible focus, 44px targets, reduced motion with nothing hidden, no horizontal scroll, no console errors. Gate 2, the delegated artefacts, Gate 3 and Gate 4 are reports — read them, they no longer stop you. The whole-page read (§0, rule 7) and Alex's score out of 10 (Gate 5) are what stand before a handoff. The text below is kept as the description of what each check measures.

**Five gates, in this order, and none of them is skippable.**

| | Gate | Artefact |
|---|---|---|
| 1 | **Measurable Conformance** | `gate1.json` — and `hero.json`, a required delegated check |
| 2 | **Structural and Authorship Conformance** | `gate2.json` — and `authorship.json`, a required delegated artefact |
| 3 | **Product Usefulness** | `product.json` |
| 4 | **Content Provenance** | `content-ledger.json` |
| 5 | **Human Desirability** | none. Alex's verdict, and the system may not record it. |

**A gate is run when its artefact exists, not when a report says it passed.** Before
anything is shown to a human, the six artefacts above must exist, have been computed
against *this* build, and have been produced in order. `gates/lib/seal.mjs` enforces
that; `npm run gate5` refuses the handoff otherwise. Three mechanisms:

- **Presence** — a missing artefact is NOT RUN. There is no other way to say "passed".
- **Staleness** — each artefact stores the source hash it was computed against. One
  edited byte reverts all of them to not-run. A page cannot be fixed after its gate
  passed.
- **Order** — out-of-sequence finish times fail. Gate 3 cannot be answered before
  Gate 2 has been.

A refusal at the seal is a **workflow failure**. It is reported as one, and it is
never recorded as taste evidence — nothing about the design has been learned.

> #### Gates 2 and 3 are conjunctive
>
> **Authorship and usefulness are both required. Neither may be traded for the
> other, and excelling at one never compensates for failing the other.**
>
> Two concepts were rejected on the same day and are frozen as the proof.
> `projects/fixtures/cmc-index2-spine` was authored and useless — distinctive,
> coherent, and it failed task hierarchy, inventory discoverability and desire; the
> register became the product. `projects/fixtures/cmc-index3-conventional` was the
> page built to correct that, and the correction restored every banned structure at
> once (the card grid among them is no longer banned — `DNA9`, 2026-10-25): four equal inventory cards, four equal process columns, repeated horizontal
> bands, a cropped hero, and four fabricated prices.
>
> **The correction applied to one produced the other.** That is why they are one
> fixture in two halves, and why a chain that lets either pass is broken.

#### Gate 1 — Measurable Conformance

**The Read declares measurable commitments before the build; the render is
measured against them afterwards; a mismatch blocks.** The commitments belong to
the brief, not to this file — first-screen ownership, full-bleed count, type-scale
ratio, overlap count, ground changes, hero safe zones, whatever the direction
actually rests on. What is fixed is that they are **stated in advance and checked
in the render**, so a Read cannot describe a page the artefact never became.

**A1 is a measurement, not a floor** — *relaxed by Alex on 2026-10-25.* On
identity-led and image-led pages, **one governing event owning the first screen**
([A1](vault/EVIDENCE.md#a--demonstrated), from six of Alex's own records) is still
a strong pattern, and Gate 1 still measures it when an event is declared. The
numbers go in the report (`g1.a1Notes`); they no longer block, and a first screen
built from two events or none is allowed when the concept wants it.

**A1 is not "a large image occupies the viewport", and is not measured as one.**
Three separate numbers, all reported; since 2026-10-25 none of them fails a build:

| | |
|---|---|
| **`eventCoverage`** | the declared governing event as a composed system, over the first screen outside persistent chrome. Floor **0.90**. |
| **`competition`** | the strongest independent mass, as a fraction of the event's rank mass. Limit **0.60** — ownership is singular, and two events of similar rank means neither governs. |
| **`mediaCoverage`** | how much of the first screen is image or video. **Reported, never a pass condition.** |

A governing event is a **system**, not an image: subject, identity or headline
mass, supporting record or index, active atmospheric field, CTA cluster, and
deliberately reserved negative space that participates in the composition. The Read
declares it through **named components, each mapping to a rendered selector or a
declared rectangle**, plus the elements explicitly excluded from it.

**A single full-viewport wrapper selector is not a declaration.** A wrapper with no
independently identified internal masses proves nothing, and fails on that ground
alone however much of the screen it covers. Reserved space counts only where it is
**bounded by active event components** and assigned a function — text-safe field,
directional air, isolation around the subject, or a visual pause inside the event.
Unused blank viewport cannot be annexed to reach the floor.

> **The instrument was replaced on 2026-08-15; the rule was not touched.** A1 used
> to be measured as the tallest media element on the first screen. That number
> scored `cmc-index2-spine` — an authored system of car, record, claim and graduated
> field — at **35%**, and `cmc-index3-conventional` — a stock video stretched edge to
> edge — at **100%**. It was rewarding a large photograph and calling it a governing
> event. Under the current instrument they measure 93% and 100% *event* coverage on
> 22% and 100% *media* coverage, and the second one gains nothing by it: Gate 1 still
> fails on its delivered hero. `projects/fixtures/a1-composed-low-media` and
> `a1-two-events` hold the two ends — an event owning the screen on 6% media, and a
> full-bleed photograph that fails on competition at 100%.

> **Passing Gate 1 proves the means are present. It proves nothing about quality.**
> The recorded counter-example is `projects/fixtures/cmc-concept-3`: full-viewport
> hero at 100% of the first screen, two full-bleed masses, 15.9× type contrast —
> every measurable commitment met, and rejected outright. **Gate 1 can never be
> strengthened into Gate 2 by raising its thresholds.**

**The hero is verified on the delivered render — `hero.json`.** Not on the source
asset. The declared subject box is mapped through the actual `object-fit` /
`object-position` mapping at every required viewport, and checked for clipping,
clearance and overlap against nav and declared text-safe zones. If the subject moves
— video, or a sequence — **a single declared box is insufficient**: sample the
declared interval, give per-sample boxes or a union box, and **the worst sample
governs the pass**. Annotated evidence images are emitted at every viewport, plus one
annotated *source* frame, and a human confirms the declared box actually contains the
vehicle. A manually declared but visually wrong box cannot produce a pass.

This is the check that was missed. In `cmc-index3-conventional` the declared hero
interval was not even the delivered one — the encode opens on a daylight side profile
before cutting to the night garage, and by the end the car is clipped at the bottom on
desktop and on both edges on mobile. All of it invisible from the source master;
all of it obvious on the render.

#### Gate 2 — Structural and Authorship Conformance

Runs on the render, and asks of **every device present: what work does it do.**
Presence is what Gate 1 measured; function is what this gate tests, device by
device, by substitution and removal. The seven questions and their failure
conditions are in
[academic-composition](skills/academic-composition/SKILL.md#gate-2--structural-visual-review).

**This is the gate that catches formal compliance without compositional success**
— the failure class where a full-screen hero exists and the governing event is
conventional, a bleed exists and separates nothing, scale contrast exists and the
large element repeats what the small one already said.

**Structural repetition is measured semantically, never by class name.** A count of
`.card` selectors, border radii or explicit borders proves nothing: the rejected
concept carried none of them and shipped four card-equivalent modules, and a
class-name detector reported `cards: 0`. `gates/structure.mjs` finds repeated units
by **rendered geometry**, so extra wrappers, nested divs, a `<ul>` or a flex row
instead of a grid cannot hide them. **Since 2026-10-25 a grid of equal cards is not a
finding** — Alex cancelled the card-grid ban (`DNA9`); parallel units are reported as
information. Repeated section formulas and band runs are still findings.

**The detector is a detector, not an oracle.** It cannot see absolutely-positioned
repeats, masses that repeat across scroll, or repetition that is compositional rather
than geometric. So Gate 2 is not its output. Gate 2 is: the detector's output with
**every finding explicitly disposed of by a human** (findings arrive undisposed and
the detector never clears itself); a full-page screenshot; a written human
section-by-section formula inventory; and reconciliation between the two. **An empty
detector report is not evidence of structural originality** — only that this detector
found nothing.

`authorship.json` is the delegated artefact of this gate: the record that the
operations the Design Read committed to actually survived into the render. An
operation declared and then lost during implementation is a Gate 2 failure, not a
footnote.

#### Gate 3 — Product Usefulness

**Can a person do the thing they came to do.** Task hierarchy, discoverability of the
primary content, reachability of the primary and secondary commercial actions, and
whether the page produces desire for the thing being sold rather than for its
own organisation.

Generic usability is not automatically sufficient, and it is never a substitute for
Gate 2 — see the conjunctive rule above. `cmc-index3-conventional` passes this gate
cleanly and is still a rejected page.

#### Gate 4 — Content Provenance

**Every claim-shaped string in the rendered page must map to a ledger entry.** Prices,
counts, dates, durations, guarantees, coverage areas, fee structures, superlatives.
The eight invariants are in
[content-provenance](skills/content-provenance/SKILL.md#invariant).

**A project with no ledger fails outright, with no claims examined.** The absence is
the finding — coverage is the mechanism, not validity, because the fabricated claims
were never recorded in the first place. A prior concept, a design read or an agent's
own output can never be a source.

#### Gate 5 — Human Desirability, and it is not the system's to declare

**Desirability is Alex's verdict. The system may never record it as passed on the
strength of its own explanation, its own audit, or a vote of its own critics.**

The procedure, and it has no alternative form:

1. **Present clean screenshots** — desktop and mobile, the rendered page and
   nothing else.
2. **Send no Design Read, no rationale, no audit result and no list of satisfied
   requirements with them.** Those arrive only if Alex asks, and only after he has
   looked.
3. **Ask for the verdict: approve · revise · reject.**
4. **Absence of an explicit approval is an unfinished gate, not a pass.** Silence
   is not consent, and neither is a validating chain of all four gates beneath it.
5. **Record the verdict and a one-line reason as evidence** for later runs, beside
   the artefact it judged.

The questions Alex is answering — and they are his to answer, not the system's to
pre-answer — are whether the product feels desirable before the concept is
explained, whether perceived value matches the category, whether the dominant mass
is the thing the customer wants, and whether the page keeps its force without
annotations.

The gate exists because the author is the one person who cannot see the page
without its explanation attached, and because a system that grades its own
desirability will always pass.

#### The rationale-dependency warning

**If the defence of a design is materially stronger than the rendered design, treat
that as evidence against delivery.** The length and sophistication of the
explanation never compensate for weak screenshots — and a long, well-argued report
attached to a weak artefact is a signal that the argument has been doing the work
the design was supposed to do.

The test is comparative and blunt: *is the writing better than the thing?* When the
honest answer is yes, the artefact is not ready, however good the writing is.

`[R site:chicago-motor-cars-concept-2]` — recorded from a build that passed
contrast, responsiveness, provenance, accessibility, token consistency and its own
internal rationale, and was rejected outright on the screenshots.

#### The standing constraints, and where they live

These bind alongside the five gates; they are not steps in the chain.

| Constraint | Where it binds |
|---|---|
| **Core-defer blocking** — no `defer` on the central proposition, dominant composition, Anchor, customer desire or perceived value | [§2b](#2b-the-critique-panel) |
| **Buyer-desire hierarchy** — operational truth may organise support and may not displace the buyer's motivation | [C20](skills/academic-composition/SKILL.md#invariant) |
| **Anchor visibility** — the Anchor is identifiable from the rendered artefact alone | [HYBRID](dialects/HYBRID.md#the-page-wide-dialect-audit) |
| **Coherence is not quality** — the verifiable checks cannot establish that the work is good | [§2c](#2c-selection-coherence-and-device-discipline) |

### 7b. Report format

> **Shortened by Alex on 2026-10-25 (step 3).** The report is short: what was built and the idea in one sentence, the whole-page read (one idea · finished · buyer UX) with what was fixed, Gate 1's binding checks, any claim whose source is not yet confirmed, close judgment calls, and what was not verified. The full list below is optional.

End any visual work with:

- **Design Read** — the four lines you committed to: reading, mandate, dialect,
  dimensionality.
- **Composition Read and Plan** — §2a, where one was required.
- **Art direction block** — style mode, roles, unifying principle and CONTROL MAP
  ([dialects/HYBRID.md](dialects/HYBRID.md)), for any full-page or substantial
  section work. Under PURE the hybrid fields are marked n/a, never filled.
- **Selection lines** — for each significant decision, what it strengthens and the
  **specific intended effect** (§2c). Naming a style is not naming an effect.
- **Section-language ledger** — where a full page was designed or critiqued: one
  row per section, and every column change either carried by the concept or named
  as drift.
- **Critique panel + disposition table** — where §2b ran. Every point disposed of.
- **Gate chain** — the seal line from `npm run gate5`: each of the six artefacts as
  pass / fail / STALE / NOT RUN, with the source and chain seals. A report that
  claims a gate without its artefact is claiming something that did not happen.
- **Structural formula inventory** — one row per section, written out by hand, and
  reconciled against the detector's findings. Every detector finding disposed of
  explicitly; an empty detector report stated as such, never as originality.
- **Operations ledger** — every operation the Design Read committed to, and whether
  it survived into the render. A lost operation is named, not omitted.
- **Content ledger** — every claim, its status and its source. Or the explicit
  statement that the page makes no claims.
- **Invariants applied** — which bound the work, and where they bit.
- **Dialect yields** — every dialect rule you set aside, with the `yields when:`
  condition that justified it. A yield is a normal outcome; an unreported yield
  is a defect.
- **Judgment calls** — close decisions, one line each. This is the only place
  taste questions get raised; never raise them as questions up front.
- **Vault entries cited** — ids, if any informed the work.
- **Known compromises** — anything that violates an invariant because of a real
  external constraint, named explicitly. Silent violations are the failure mode.

**Under REDESIGN, close the report with this question, answered:**

> **Would a regular visitor recognise this as the same brand?**

Answer it with the **specific carried elements as evidence** — the wordmark in its
original lockup, the palette's two anchor colours, the display face, the
photographic treatment, the one signature layout move — not with an assertion that
it feels consistent. If the honest answer is no, say no: that means the work became
a REBRAND without one being declared, and the mandate has to be renegotiated rather
than quietly widened.
