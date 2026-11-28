# Spokely — expert ethics review of accent, claims, and copy

**Status:** pre-launch review (not legal advice)  
**Reviewer:** applied linguist / ethics reviewer (accent, native-speakerism, AI language tools)  
**Date:** 29 November 2026  
**Scope:** landing page, studio onboarding, FAQ, research page, privacy page, preset copy, reference-voice disclosure, demo/sample content, EN and ZH.  
**Snapshot:** reviewed live at `http://localhost:3000` (`/`, `/studio`, `/research`, `/privacy`) and source at 04:01–04:04 CST. Source hashes are in Appendix A. Other agents were editing copy during the review; the quoted strings were re-verified at 04:04, but line numbers and hashes may drift. Re-check before acting.

**Method:** close reading of both locales; comparison of each public claim against the repo's own research notes (`research/01`–`04`), the reference list, the annotation prompt, the clitic-fusion code, TTS code, and privacy implementation; live-app checks with Playwright in EN and ZH; severity assignment based on likelihood and seriousness of misleading a user or causing cultural/privacy harm.

**What this review is not:** a listener study, an expert annotation-accuracy study, a legal opinion, or a user test. I did not modify code. Where a finding needs a code change (default preset, copy/export spacing), I say so explicitly.

---

## 0. Bottom line

1. **The product's ethical instincts are better than its hero copy.** "A rehearsal aid, not a grade", "no accent score", token preservation, the uncertainty marker, the open-source/privacy posture, and the research page's caveats are real strengths. They should be protected, not traded away for a bigger claim.
2. **"Native-like" is not defensible as the landing-page positioning.** It is an outcome/identity claim the product cannot measure (it never hears the user), it is contested by evidence the repo itself cites (Levis 2024; Wang 2023; Xue 2026; Thomson & Derwing 2026), and it collides with the adjacent promise "No accent erasure". The Chinese wording is stronger than the English and will be read as "sound like a native speaker".
3. **Keep "native-like flow" only as a labelled style option inside the Natural flow preset, with its evidence grade and a same-viewport qualifier.** Do not put it in the H1 or hero subtitle. Recommended replacement: *"A natural, connected flow — in your own accent."* Fallback headline: *"Give your script a rhythm, not an accent."*
4. **The "I'ma" fusion is the most serious cultural/register problem.** "I'ma" is a marked AAVE/hip-hop orthographic form meaning "I'm going to", not a neutral contraction of "I'm a". It is displayed on the landing hero and the empty studio, it is on by default because the default preset is Natural flow, and the product gives no register warning. This is eye-dialect styling of a dialect the product does not otherwise acknowledge. Remove it from the hero/demo/default; use a neutral tie (`I'm‿a`) or gate it and label it.
5. **The research page is unusually honest for a beta, but it is doing two jobs at once: disclosing uncertainty and licensing the hero.** The "5 counter-findings" now match the five cards, which is good; but the page still omits the two findings most relevant to this product's voice and stance (TTS accent bias; the accent-reduction critique), and the caveat lives on `/research` while the unqualified claim lives on `/`. That is the "marketing disguised as science" risk in one sentence.
6. **Thirteen P0 items must close before launch (one conditional on an EU/UK launch).** The largest are: hero native-like claim, the stress-timing myth, the "melody, not sounds" claim, the mission headline, the absolute "any room" preset promise, the FAQ's false "nothing changes but spacing" claim, "research-backed" presets, demo-script efficacy claims, the "I'ma" default, the default-preset mismatch, and three privacy claims that are false or incomplete as written.

---

## 1. What is already defensible (protect this)

- **No accent score.** The product marks prosody and explicitly refuses to grade accentedness (FAQ; research principle 07). This is the right line and is rare in this market.
- **Token preservation as a design invariant.** The engine labels indices and validates reconstruction; "your words stay yours" is a genuine architectural commitment, not just copy.
- **Uncertainty features.** Low-confidence markers and "Try another reading" are exactly the right response to Wang & Sun 2026's "confidently wrong" finding.
- **"A rehearsal aid, not a grade"** on the hero card and "AI first draft, not a grade" in the studio. Keep these; they do a lot of ethical work.
- **Privacy transparency.** Naming DeepSeek and Xiaomi MiMo, admitting localStorage, saying "no server-side database", and telling users not to paste confidential material is better than most beta products.
- **Research page caveats.** "Spokely is a design hypothesis built on prosody research, not a proven treatment" is the correct frame. The counter-evidence section, especially the Quamer, Maindidze & Randall, Wang & Sun, and Thomson & Derwing/Levis cards, is substantive.
- **Open source + self-host path.** This is a meaningful consent alternative for users who cannot send scripts to third parties.
- **"Your ear has the final say."** Keep this sentence; it is the right distribution of epistemic authority.

The recommendations below are about making the public claims match these strengths, not about weakening the product.

---

## 2. Severity index

Severity key: **P0** = must fix before public launch (false, unverifiable, or harmful claim; consent/privacy gap; default cultural harm). **P1** = should fix before or at launch (likely to mislead, missing disclosure, accessibility barrier, localization asymmetry). **P2** = polish/clarity/consistency.

**Counts:** 13 P0 (P0-13 is conditional on an EU/UK launch), 22 P1, 20 P2.

| ID | Finding | Where | Severity |
|---|---|---|---|
| P0-01 | Hero "Native-like rhythm" / "像母语者一样自然" | `src/lib/copy.ts` hero | P0 |
| P0-02 | Natural flow ZH tagline "像母语者一样自然" | `src/lib/score/presets.ts` | P0 |
| P0-03 | "English is stress-timed, not syllable-timed" | `src/lib/copy.ts` gap facts | P0 |
| P0-04 | "The melody — not the individual sounds — tells the listener what matters" | `src/lib/copy.ts` gap | P0 |
| P0-05 | "Accent is not a tax on credibility." | `src/lib/copy.ts` mission | P0 |
| P0-06 | "Be understood the first time, in any room." | `src/lib/score/presets.ts` clear | P0 |
| P0-07 | FAQ: "only line breaks, spacing, typography… change" | `src/lib/copy.ts` FAQ | P0 |
| P0-08 | "All four research-backed presets" | `src/lib/copy.ts` pricing | P0 |
| P0-09 | Demo/sample efficacy claims and false dichotomy | `src/lib/samples.ts`, `src/lib/demo.ts` | P0 |
| P0-10 | "I'ma" fusion in hero/demo/default, no register warning | `normalize.ts`, `demo.ts`, `copy.ts` | P0 |
| P0-11 | Default preset mismatch + missing studio boundary line | `studio-client.tsx`, `research/04` | P0 |
| P0-12 | "never stores your script" / "No scripts stored" | `copy.ts` studio/footer, privacy | P0 |
| P0-13 | Deletion via public GitHub issue; no controller/retention/training | `src/app/privacy/page.tsx` | P0 if EU/UK, else P1 |
| P1-01 | Single-mechanism "processing effort" causal story | mission paragraph | P1 |
| P1-02 | "Effort reads as uncertainty… Clarity helps communication, not prejudice" | science card 05 | P1 |
| P1-03 | "We can lower the communication cost" | research counter 02 | P1 |
| P1-04 | Counter 03 lacks study context; implies Spokely error rate | research counter 03 | P1 |
| P1-05 | Counter 04 overstates Fischer "unless… introduced in stages" | research counter 04 | P1 |
| P1-06 | "Weak forms, linking, and tone are style layers, not clarity requirements" | research summary 2 | P1 |
| P1-07 | Reading/typography evidence presented as load-bearing for speaking | research evidence cards | P1 |
| P1-08 | "Leave the accent alone" vs accent-specific prosody cues | mission principle; landing notes | P1 |
| P1-09 | US/UK-only "accent model"; no ELF/Outer Circle varieties | studio; FAQ; prompt | P1 |
| P1-10 | Synthetic General American persona not disclosed at point of use; UK mismatch | `mimo.ts`; FAQ; rehearse | P1 |
| P1-11 | Privacy details: stateless claim, cache key, browser cache, shared device, training | privacy page | P1 |
| P1-12 | "Your script is never uploaded in rehearsal mode" | teleprompter footer | P1 |
| P1-13 | "strong first draft" with no expert accuracy study disclosed | FAQ | P1 |
| P1-14 | Executive/Story outcome claims; evidence D hidden in tooltip | presets; landing cards | P1 |
| P1-15 | "Four ways to be understood" implies all presets aid comprehension | presets section | P1 |
| P1-16 | "guarantee that not a word moved" vs display respellings | FAQ | P1 |
| P1-17 | Prompt says reader is "often a Mandarin speaker"; no L1/name bias audit | `src/lib/score/prompt.ts` | P1 |
| P1-18 | Anthropomorphic "engine is taking a breath", "model sees" | error/uncertainty copy | P1/P2 |
| P1-19 | Hover/title-only evidence, confidence, tone; accessibility barriers | landing; studio; score view | P1 |
| P1-20 | EN/ZH asymmetry: ZH is stronger in several places | copy; presets | P1 |
| P1-21 | Evidence grades B/C/D with no legend | landing; research | P1 |
| P1-22 | "5 counter-findings that changed the product" not evidenced as changes | research stats | P1 |
| P2-01 | "A relative that nearly disappears" ambiguity | gap | P2 |
| P2-02 | "heavy accent" / "重口音" | science card 04 | P2 |
| P2-03 | "non-native English" as identity label | hero eyebrow; metadata | P2 |
| P2-04 | "score" ambiguous between musical score and grade | hero; studio | P2 |
| P2-05 | "Thought groups are breathing instructions" | gap facts | P2 |
| P2-06 | "Not vibes. Phonetics." / "GROUNDED IN…" | science; footer | P2 |
| P2-07 | "No twelve-step onboarding" | pricing | P2 |
| P2-08 | "Deep read" implies deeper accuracy | studio | P2 |
| P2-09 | "Hover a mark for detail" excludes touch/keyboard | legend; onboarding | P2 |
| P2-10 | Initial `html lang="en"` before ZH hydration | `i18n.tsx` | P2 |
| P2-11 | No shareable `/zh` URL / hreflang | routing | P2 |
| P2-12 | "clinical claim" wording | research caveat | P2 |

---

## 3. P0 — must fix before launch

### P0-01 — Hero: "Native-like rhythm" / "像母语者一样自然"

**Quote EN:** "Native-like rhythm, without changing a word." (`src/lib/copy.ts`, `hero.subtitle`)  
**Quote ZH:** "像母语者一样自然，但不改一个字。" (`src/lib/copy.ts`, `hero.subtitle`)

**Why it fails.**
- "Native-like" is an outcome/identity claim, not a feature description. Spokely marks a script; it does not hear the user, measure their output, or compare it to native speech. The product therefore cannot know whether the user achieves a "native-like" result. The claim is not merely unproven; it is unmeasurable by the product as built.
- The repo's own evidence says the goal is contested: Levis 2024, Wang 2023, Xue 2026, and Thomson & Derwing 2026 all distinguish intelligibility from nativeness, and `research/03` states plainly: "目标不是'像母语者'，而是'被听懂'" ("the goal is not 'like a native speaker', but 'be understood'"). `research/04` §3.4 confines the phrase to the Natural flow style layer; §6 is blunter: making the native-like promise is "不够，也不建议" ("not enough, and not recommended") — yet the same note says "我们保留这个营销钩子" ("we keep this marketing hook"). A marketing hook is a legitimate business choice; it is not evidence, and the page must not imply it is.
- The same hero says "No accent erasure". "Native-like rhythm" plus "we don't touch your accent" is internally contradictory: prosody is a component of accent, and the cues are accent-specific (flapping, linking r, yod-dropping, weak forms). A reader will reasonably hear "become more native" and "we won't change your accent" as a contradiction.
- The Chinese is stronger than the English. "像母语者一样自然" is an idiomatic identity claim ("as natural as a native speaker"), not a hedged "native-like rhythm". Chinese users are therefore getting a stronger promise than English users, which is both an accuracy and an equity problem.
- There is no qualifier in the same viewport. The caveat lives on `/research`; the hero is what people share.

**Replacement EN:**  
> "A natural, connected flow — in your own accent. Spokely marks the thought groups, focus words, weak forms, links, and tones in any English script, so you can look up and say it like you mean it."

**Replacement ZH:**  
> "自然的语流，用你自己的口音。Spokely 在任意英文口播稿上标出意群、焦点词、弱读、连读与语调——让你抬头也能说得像真的想说。"

If leadership insists on keeping the phrase, the minimum is: *"Native-like flow is one style target, not a standard — and not a different accent."* / *"接近母语者的语流只是一种风格目标，不是标准，也不是换口音。"* in the same viewport, with an evidence C label, and never in the H1. My recommendation is to remove it from the hero entirely (see §8).

---

### P0-02 — Natural flow ZH tagline: "像母语者一样自然，而不是朗诵。"

**Quote ZH:** "像母语者一样自然，而不是朗诵。" (`src/lib/score/presets.ts`, `natural.shortZh`)  
**Quote EN:** "Sound like speech, not a recital." (`natural.short`)

**Why it fails.**
- This is the visible one-line description in the studio preset picker and on the landing preset cards. It makes the native-speaker claim at the exact moment the user chooses a style, with no qualifier. The evidence note that says the visual layer is untested is available only as a `title` tooltip; on touch devices it is invisible.
- The English and Chinese are not equivalent. English says "sound like speech"; Chinese says "like a native speaker". That is a stronger claim in the larger-growth market, and it is the one users will remember.
- The preset is labelled evidence C, but the label is unexplained and the caveat is hidden.

**Replacement ZH:**  
> "像说话一样自然，而不是朗诵——这是风格选择，不是清晰度的必要条件。"

**Replacement EN (visible, not tooltip):**  
> "Sound like speech, not a recital — a style choice, not a clarity requirement."

Keep the evidence note, but surface it as a visible line or an expandable "Why C?" rather than a hover-only title.

---

### P0-03 — "English is stress-timed, not syllable-timed"

**Quote EN:** "English is stress-timed, not syllable-timed" (`src/lib/copy.ts`, `gap.facts`)  
**Quote ZH:** "英语是重音定时语言，不是音节定时语言" (`src/lib/copy.ts`, `gap.facts`)

**Why it fails.**
- This is the classic pedagogical simplification, and the repo's own `research/01` explicitly warns against stating it this way: "声学上并不严格" ("acoustically it is not strict"); Dauer 1983 found English stress intervals are not more isochronous than so-called syllable-timed languages; Grabe & Low 2002 treat rhythm as a continuum, not a binary. The note's product instruction is direct: "不要宣称英语'每个重音间隔等长'，也不要把汉语说成'每个音节等长'" ("do not claim English has equal stress intervals, and do not say Chinese has equal syllables").
- The dichotomy implicitly frames Mandarin (the assumed L1) as the wrong kind of rhythm. That is deficit framing at the level of the user's first language.
- It is a factual claim in a bullet list of "facts", so it carries more authority than a metaphor.

**Replacement EN:**  
> "English rhythm is built from stress and vowel reduction."

**Replacement ZH:**  
> "英语节奏靠重音和元音弱化撑起来。"

If the team wants the teaching contrast, put the nuance in the research page: "English is often described as stress-timed; acoustically, rhythm is a continuum." Do not put the binary in the landing facts.

---

### P0-04 — "The melody — not the individual sounds — tells the listener what matters"

**Quote EN:** "The melody — not the individual sounds — tells the listener what matters." (`src/lib/copy.ts`, `gap.paragraphs[0]`)  
**Quote ZH:** "决定听众抓住什么的，是旋律，不是单个音。" (`src/lib/copy.ts`, `gap.paragraphs[0]`)

**Why it fails.**
- It directly contradicts Quamer et al. 2025, which the research page itself cites for the finding that segmental features can have a larger effect on comprehensibility than prosody. It also contradicts the page's own card 04 ("segmental accuracy also moves the needle").
- The exclusive "not the individual sounds" is the kind of claim that leads users with segmental intelligibility problems to think Spokely is the whole solution. That is a foreseeable harm: users may spend rehearsal time on prosody while their actual bottleneck is a consonant cluster or a vowel contrast.
- It is a false causal hierarchy, not just a stylistic exaggeration.

**Replacement EN:**  
> "The melody and the individual sounds both matter. Prosody is one channel — the one this page can mark."

**Replacement ZH:**  
> "旋律和单个音都重要。韵律只是其中一条通道——也是这一页能标出来的那条。"

This also turns a weakness into an honest boundary, which fits the "we don't fix individual sounds" line in the FAQ.

---

### P0-05 — Mission headline: "Accent is not a tax on credibility."

**Quote EN:** "Accent is not a tax on credibility." (`src/lib/copy.ts`, `mission.title`)  
**Quote ZH:** "口音不该是可信度的税。" (`src/lib/copy.ts`, `mission.title`)

**Why it fails.**
- As written, it is an empirical claim, and it is false on the evidence the page itself cites. Lev-Ari & Keysar 2010 found non-native accents lowered credibility; Maindidze & Randall 2025 found a standard-accent advantage of d = 0.46 in hiring interviews. The body immediately says "a non-native accent can lower trust even when the content is identical" — the headline contradicts the paragraph.
- The Chinese "不该" is normative ("should not"), which is defensible; the English "is not" is descriptive, which is not. The two locales are making different claims.
- The "tax" metaphor is punchy but implies a fixed, universal cost; the evidence is context-dependent and intersectional (gender, ethnicity, listener, setting).

**Replacement EN:**  
> "Accent should not cost you credibility — but it often does."

**Replacement ZH:**  
> "口音不该成为可信度的代价——但它常常是。"

This keeps the moral force, stops the factual contradiction, and sets up the body's honest "we cannot fix the listener" turn.

---

### P0-06 — Clear preset: "Be understood the first time, in any room."

**Quote EN:** "Be understood the first time, in any room." (`src/lib/score/presets.ts`, `clear.short`)  
**Quote ZH:** "第一次就让任何房间听懂。" (`clear.shortZh`)

**Why it fails.**
- It is an absolute efficacy guarantee: first time, any room. Spokely marks a script; it does not control delivery, acoustics, listener bias, content complexity, or the user's segmental accuracy. No product can guarantee being understood "in any room".
- It is especially inconsistent for the preset that is supposed to be the evidence-aligned default (evidence B). The evidence note says "the combined page still needs a listener study" — but the visible line is a guarantee.
- "Any room" also erases the listener-bias finding: a clearer signal does not remove prejudice (Maindidze & Randall 2025).

**Replacement EN:**  
> "Clearer grouping, fewer reductions — for global rooms."

**Replacement ZH:**  
> "更清晰的意群、更少的弱读——面向国际场合。"

This describes what the preset does, not what the listener will do. If the team wants a benefit frame: "Designed for the first listen in a global room" — but "designed for" is still a claim; the descriptive version is safer.

---

### P0-07 — FAQ: "only line breaks, spacing, typography… change"

**Quote EN:** "No. The engine labels token indices; it never rewrites them. The only things that change are line breaks, spacing, typography, and a small set of marks. The studio validates that every token in the score comes from your script." (`src/lib/copy.ts`, `faq.items[0].a`)  
**Quote ZH:** "不会。引擎只给 token 下标打标签，从不改写文本。改变的只有换行、间距、排版和少量标记。工作台会校验每个 token 都来自你的原稿。" (`faq.items[0].a`)

**Why it fails.**
- The product visibly fuses tokens ("I'ma") and can respell reduced words ("gonna", "d'ya", "uhv", "tuh", "fer"). These are not "line breaks, spacing, typography, and a small set of marks" in the ordinary sense; they change the visible word form. The claim is technically true at the token level and misleading at the user level.
- The current "Copy as text" implementation also joins fused tokens without a space (`scoreToText` in `studio-client.tsx`), so a user who copies the score gets "I'ma" in their teleprompter. That directly contradicts "not a word moved".
- The same issue appears in "a guarantee that not a word moved" (FAQ "Why not just ask ChatGPT?") and the hero note "No rewrites".

**Replacement EN:**  
> "Your script is never edited: every token is preserved. A few display layers change how words look — weak forms shrink, and some words are joined into one unit (I'm a → I'm‿a). You can turn those layers off. Copy and export must preserve your original spacing."

**Replacement ZH:**  
> "你的原稿不会被改写：每个 token 都保留。少数显示图层会改变词的样子——弱读词缩小，个别词贴成一个单位（I'm a → I'm‿a）。这些图层可以关掉。复制和导出必须保留你原来的空格。"

**Implementation dependency:** the last sentence requires changing `scoreToText` to insert a space for joined tokens (or to export the original script). If that code change is not made before launch, remove the "copy/export preserves spacing" promise and say "the underlying tokens are preserved; the displayed score may join words." Do not keep the current guarantee.

---

### P0-08 — "All four research-backed presets"

**Quote EN:** "All four research-backed presets" (`src/lib/copy.ts`, `pricing.features`)  
**Quote ZH:** "四个有研究依据的预设" (`pricing.features`)

**Why it fails.**
- The preset evidence labels are B (Clear), C (Natural), D (Executive), D (Story). The evidence notes themselves say Executive is "a design hypothesis" and Story is "not yet tested as a visual preset". Calling all four "research-backed" is false for two of them.
- This is a purchase-point claim ("what you get in the beta"), so it is more consequential than a stylistic flourish.
- It also undercuts the credibility of the evidence labels: if D is "research-backed", the labels mean nothing.

**Replacement EN:**  
> "Four presets, each labelled with its evidence level — two evidence-informed, two experimental."

**Replacement ZH:**  
> "四个预设，每个都标出证据等级——两个有相邻证据，两个是实验性设计。"

If the team prefers a shorter line: "Four presets with visible evidence labels." / "四个预设，证据等级可见。" Do not use "research-backed" for a D preset anywhere.

---

### P0-09 — Demo and sample scripts contain product efficacy claims

**Quotes EN (samples/demo):**
- "a tool that helps international students sound more confident when they pitch" (`src/lib/samples.ts`)
- "most of us don't have a pronunciation problem. We have a rhythm problem." (`src/lib/samples.ts`, also `DEMO_SCRIPT`)
- "We're here to make your meaning impossible to miss." (`src/lib/samples.ts`)
- "The answer had almost nothing to do with individual sounds." (`src/lib/samples.ts`, conference-talk sample)

**Why it fails.**
- These are efficacy claims and a false dichotomy embedded in example content shown on the first screen. Users may read them as a testimonial, a product claim, or a research finding, especially because the demo is labelled "Example score" but not "fictional".
- "Most of us don't have a pronunciation problem. We have a rhythm problem" tells users their segmental issues don't matter. Quamer et al. 2025 says the opposite can be true. This is the same false hierarchy as P0-04, now in the user's mouth.
- "Make your meaning impossible to miss" is an absolute outcome guarantee.
- "The answer had almost nothing to do with individual sounds" is a fabricated research finding presented in a sample. Even as fiction, it is the kind of line that gets screenshotted and attributed to the product.
- The conference sample says "we asked native listeners" — native-speakerism in the product's own example.

**Replacement direction.** Rewrite the demo as a character talking about the *task*, not the product's effects; label it "Fictional example — not a customer story." Suggested lines:
- "For the past two years, I've been building a tool that marks the rhythm of a script — where to pause, which word to land."
- "Most of us can write the words. The hard part is making them sound like speech."
- "We're not here to erase your accent. We're here to show you one way to shape the line."
- Conference sample: "Our lab spent three years listening. We asked listeners one question: how much effort did that take? Prosody was part of the answer — not the whole answer."

**ZH equivalents:**
- "过去两年，我一直在做一个工具，把稿子的节奏标出来——哪里停、哪个词落。"
- "大多数人不缺词，难的是让词听起来像话。"
- "我们不是来抹掉你的口音，而是给你看一种把句子撑起来的方式。"
- "我们实验室听了三年。我们只问听者一个问题：这段话让你费了多少力？韵律是答案的一部分，不是全部。"

Also change "native listeners" to "listeners" in the conference sample.

---

### P0-10 — "I'ma" fusion: marked dialect, default on, no register warning

**Where:** `src/lib/score/normalize.ts` (`NATURAL_FUSIONS`: `"i'ma"`, `"it'sa"`, `"that'sa"`, `"there'sa"`, `"here'sa"`, `"he'sa"`, `"she'sa"`, `"what'sa"`); `src/lib/demo.ts` (`joins: [2]`); `src/lib/copy.ts` `studio.layerTips.chunks`; hero demo; studio empty state; Natural flow preset; `src/lib/score/prompt.ts` ("Canonical: in 'I'm a'… the page reads 'I'ma'").

**Quote EN (UI):** "Attach weak words to the word before them (I'm a → I'ma)" (`studio.layerTips.chunks`)  
**Quote ZH (UI):** "把弱读词贴到前一个词上（I'm a → I'ma）" (`studio.layerTips.chunks`)

**Why it fails.**
- **It is not a neutral contraction.** In AAVE and hip-hop/online orthography, "I'ma" is overwhelmingly a future/going-to form: "I'ma tell you", "I'ma be there". It is not the ordinary spelling of "I'm a". Using it for "I'm a" creates a homograph with a different tense and a different social meaning. The demo line "and I'ma senior finance major at NYU" is a concrete misreading hazard: a reader can parse it as "I'm going to senior finance major…" before recovering "I'm a senior…".
- **It is eye-dialect styling of a marked dialect.** "I'ma", "it'sa", "that'sa", "what'sa" are not standard English orthography; they are visual representations of vernacular speech. The eye-dialect tradition has a history of mocking Black and Southern speech, and using it as a design gimmick for corporate scripts is a form of linguistic appropriation, even with benign intent. "It'sa" and "that'sa" are not established spellings at all; they read as invented minstrel-style spellings.
- **It is on by default and in the hero.** The studio default preset is `natural`, and `layersForPreset("natural")` returns `FLOW_LAYERS` with `chunks: true`. The landing hero uses `FLOW_LAYERS`. The empty studio shows the demo with the fusion. A first-time visitor sees the marked form before any explanation. `research/04` §8.2 says fusions should be off in Clear/Executive and optional; the current default ignores that for the majority path.
- **The register warning is missing.** There is no copy saying "this is casual, turn it off for interviews." `research/04` says "避免在正式场景里制造'随意'的印象" ("avoid creating a casual impression in formal settings"), but the UI does not carry that.
- **It contradicts "we don't change your words".** The page displays a different word form. The token-level defense is true but insufficient; users read the page, not the JSON.
- **Accessibility is partial.** The renderer inserts an `sr-only` space before joined tokens, which is good, but the visible form is still "I'ma"; the `title` tooltip ("read as one unit: I'ma") is hover-only. `Copy as text` currently preserves the join (`scoreToText` omits the space), so the fused form propagates.

**Replacement (preferred): remove "I'ma" as the canonical example; use a neutral tie.**
- UI tip EN: "Attach weak words to the word before them (I'm a → I'm‿a)"  
  ZH: "把弱读词贴到前一个词上（I'm a → I'm‿a）"
- Research principle 04 EN: "I'm a is displayed as one unit (I'm‿a), but the tokens stay I'm + a. Only a curated whitelist joins; no letters are added or removed."  
  ZH: "页面上 I'm a 显示为一个单位（I'm‿a），但数据层仍是 I'm + a。只对白名单生效，不增删任何字母。"
- Register label EN: "Joined words are a casual-speech display, not a spelling. Turn them off for formal rooms."  
  ZH: "贴合词是口语风格的显示方式，不是拼写。正式场合请关掉。"
- Remove the fusion from the hero demo and the empty-studio demo (or show `I'm‿a`).
- Gate `chunks` off by default in Clear and Executive (already intended by research/04), and off by default on first load even for Natural until the user opts in.
- If "I'ma" is retained as an optional feature: never in hero/demo; only in Natural/Story; visible label "casual-speech display; may read as AAVE/hip-hop spelling; not a spelling change"; never in quoted speech, names, or formal presets; consult Black language scholars and AAVE speakers; user-test for misreading; make `Copy as text` export original spacing.
- Do not describe it as "not a spelling change". Say "a visual cue; the underlying tokens are unchanged."

This is the finding I would escalate highest after the hero claim. It is not a style preference; it is a culturally loaded orthographic choice on by default.

---

### P0-11 — Default preset mismatch and missing studio boundary line

**Evidence.**
- `research/04` §3.4: "把 Clear & global 设为默认（已按用户选择执行）" ("set Clear & global as the default — done per the user's choice") and "在同一屏加一句'不是换口音、不是 accent reduction；你的口音和每个字都保留'" ("add a line on the same screen: not an accent change, not accent reduction; your accent and every word stay").
- `src/components/studio/studio-client.tsx`: `useState<PresetId>("natural")`, `layersForPreset("natural")`.
- `src/app/api/annotate/route.ts`: `preset = "natural"` fallback.
- `src/lib/score/layers.ts`: `FLOW_LAYERS` for natural/story; `DEFAULT_LAYERS` (focus/tones/pauses only) for clear/executive.
- Hero card: "Natural flow".

**Why it fails.**
- The safer default the research note claims is not implemented. The majority path is Natural flow with all flow layers on, including chunks/links — the least-evidenced, most register-marked presentation. This is a claims/implementation mismatch and a consent/UX problem: the user did not choose the most stylized reading; the product did.
- The required boundary line ("not accent reduction; your accent stays") is not on the studio screen. It exists in the FAQ and in the hero notes, but not where the user pastes and scores. A user can go from paste to score without ever seeing it.
- If the team decides to keep Natural flow as the default, then the research note must be corrected and the hero card must not imply a safer default. But that would be the wrong direction ethically: the default should be the evidence-aligned, least-marked option, with flow as opt-in.

**Replacement (product change, not just copy):**
- Default `preset` to `"clear"` and default layers to `DEFAULT_LAYERS` in the studio; use `"clear"` as the API fallback; change the hero demo card label to "Clear & global" (or show both, with Clear as the default).
- Add a visible studio line, near the score button or the first-run onboarding:
  - EN: "A rehearsal aid, not a grading tool. We don't score or erase your accent; your words and accent stay yours."
  - ZH: "排练助手，不是评分工具。我们不给口音打分，也不抹掉它；字和口音都还是你的。"
- If the default stays Natural, at minimum turn `chunks` off on first load and show the boundary line. But I recommend the Clear default.

**Closure criterion:** `studio-client.tsx` default is clear; API fallback is clear; hero card matches; boundary line visible before the first score; research/04 no longer claims an unimplemented default.

---

### P0-12 — "never stores your script" / "No scripts stored"

**Quotes.**
- EN: "About 15–30 seconds · no signup · never stores your script" (`src/lib/copy.ts`, `studio.latency`)
- ZH: "约 15–30 秒 · 无需注册 · 不存储你的稿子" (`studio.latency`)
- EN footer: "© 2026 Spokely. Built in the open. No scripts stored." (`footer.copyright`)
- ZH footer: "© 2026 Spokely. 公开构建。不存储你的稿件。" (`footer.copyright`)
- Privacy: "Spokely itself does not store either request after the response." (`src/app/privacy/page.tsx`)

**Why it fails.**
- The studio stores the full script in `localStorage` (`spokely.session.v3`), including the last score. That is storage. The intended claim is "no server-side database", but the absolute wording says otherwise.
- The annotation provider processes the text and may retain it under its own terms. The product cannot truthfully say "never stores" when a third party is involved.
- The server keeps an in-memory audio cache for TTS (`mimo.ts`), and the response sets `Cache-Control: private, max-age=86400`, so the browser may cache audio for 24 hours. "Does not store either request" is false for audio.
- Absolute privacy claims are the kind of thing that turns a good privacy page into a liability. Users make confidentiality decisions based on them.

**Replacement EN (studio):**  
> "About 15–30 seconds · no signup · your script stays in this browser until you choose to score it"

**Replacement ZH (studio):**  
> "约 15–30 秒 · 无需注册 · 稿子默认只留在浏览器里，打谱时才会发送"

**Replacement EN (footer):**  
> "© 2026 Spokely. Built in the open. No server-side script database."

**Replacement ZH (footer):**  
> "© 2026 Spokely. 公开构建。服务器端不存稿件数据库。"

**Replacement EN (privacy):**  
> "We do not write your script to a database. The annotation provider processes it to return labels. The server keeps only a short-lived in-memory audio cache for lines you play; your browser may also cache that audio."

**Replacement ZH (privacy):**  
> "我们不把稿件写入数据库。标注服务商处理文本以返回标签。服务器只保留你播放过的行的临时内存音频缓存；浏览器也可能缓存音频。"

Do not use "never" or "stateless" in privacy copy unless the implementation actually guarantees it end to end.

---

### P0-13 — Deletion via public GitHub issue; no controller, retention, or training disclosure (P0 if EU/UK, else P1)

**Quote EN:** "For a deletion request or a security report, open an issue on GitHub." (`src/app/privacy/page.tsx`, "Your controls")  
**Quote ZH:** "删除请求或安全问题，请在 GitHub 开 issue。" (`privacy/page.tsx`, "你的控制")

**Why it fails.**
- A public issue is the wrong channel for a deletion request or a security report. It can expose personal data (script excerpts, account identifiers, vulnerability details) to the world. A deletion request needs a private, authenticated channel and a response timeline.
- The page has no controller identity, no privacy contact, no lawful basis, no retention period, no international-transfer statement, no age limit, and no statement on whether DeepSeek/MiMo use inputs for training. If the hosted app is available to EU/UK users, these are not optional formalities; they are core transparency/rights requirements.
- "DeepSeek and Xiaomi MiMo process the text or audio under their own terms and privacy policies" is honest but insufficient: the user cannot make an informed decision without knowing whether the providers retain or train on the data. If the answer is "we don't know", say that; do not imply the user is protected.
- The privacy page says "no account, no database" but the server keeps IP-keyed rate-limit buckets and an audio cache. It discloses these later, but the title overpromises.

**Replacement / additions (model text; placeholders to be filled by counsel):**
- EN section "Who is responsible": "Spokely is run by [legal entity], [address]. For privacy requests, use [private form/email]. Please do not post personal data in a public GitHub issue. For security reports, use [security contact]."
- EN section "Retention": "We keep no script database. In-memory rate-limit counters and the audio cache last until the server instance restarts. DeepSeek and Xiaomi MiMo process text/audio under their own retention and training terms; we have asked them not to train on your data [confirm before publishing]. Your browser may cache audio for up to 24 hours."
- EN section "Your rights": "You can request access or deletion via [contact]. If you are in the EU/UK, you also have the right to complain to your data protection authority."
- EN section "Children": "The hosted studio is for users 16 and over."
- EN section "International transfers": "[Describe where providers process data and the safeguard used.]"
- Replace the deletion sentence with: "For a deletion request, use the private contact form. Do not open a public issue with personal data."
- ZH equivalents:
  - "谁负责：Spokely 由 [法律主体] 运营，联系方式 [私密表单/邮箱]。删除请求请走私密渠道；不要在公开 issue 里留下个人信息。安全报告请发 [安全邮箱]。"
  - "保留：我们不保留稿件数据库。内存中的限流计数与音频缓存会在实例重启后消失。DeepSeek 与小米 MiMo 按各自的保留与训练条款处理文本/音频；我们已要求它们不将你的数据用于训练 [发布前确认]。浏览器可能缓存音频最多 24 小时。"
  - "你的权利：你可以通过 [联系方式] 请求访问或删除。如果你在欧盟/英国，也可以向当地数据保护机构投诉。"
  - "儿童：托管版工作台面向 16 岁及以上用户。"
  - "跨境传输：[说明服务商处理地点与保障措施。]"
- Also add a point-of-collection notice under the script box: "Your script is sent to DeepSeek to annotate; don't paste confidential material. Privacy." / "稿子会发给 DeepSeek 标注；请不要粘贴机密材料。隐私政策。"

**Severity note:** P0 if the public launch includes EU/UK users or health/employment-adjacent scripts; P1 if the beta is invite-only and the team accepts the gap temporarily. Even in the P1 case, replace the public-issue deletion channel before launch.

---

## 4. P1 — should fix before or at launch

### P1-01 — Single-mechanism causal story in the mission

**Quote EN:** "Listeners decide in seconds — not because they are cruel, but because processing effort feels like uncertainty."  
**Quote ZH:** "听者在几秒内做判断——不是因为他们刻薄，而是因为加工费力会被感觉成不确定。"

**Why:** It reduces accent bias to processing fluency. The repo's own research (`03`) cites both stereotype/stigma and processing-fluency mechanisms (Hideg 2024), and Maindidze & Randall find bias predicted by competence/warmth stereotypes, not comprehensibility. "Decide in seconds" is not from the cited study and overgeneralizes.

**Replacement EN:** "One reason listeners discount an accent is processing effort — but stereotypes and status matter too. The research is blunt: a non-native accent can lower trust even when the content is identical."  
**Replacement ZH:** "听者打折口音，一个原因是加工费力——但刻板印象与地位也在起作用。研究很直白：即使内容完全相同，非母语口音也可能降低信任。"

---

### P1-02 — Science card 05: "Effort reads as uncertainty… Clarity helps communication, not prejudice."

**Quote EN:** title "Effort reads as uncertainty."; body "Listeners misread processing effort as a credibility problem. A 2025 meta-analysis shows accent bias persists even when comprehensibility is high. Clarity helps communication, not prejudice."  
**Quote ZH:** "费力会被读成不可信。"; "听者会把加工成本误读成可信度问题。但 2025 年的元分析发现：即使可理解度很高，口音偏见仍然存在。清晰帮助沟通，不消除偏见。"

**Why:** "reads as" is a causal universal; "Clarity helps communication" is an efficacy claim the product has not measured; "not prejudice" is an absolute negative. The meta-analysis supports "bias is not moderated by comprehensibility", not "clarity helps communication" in general.

**Replacement EN:** title "Effort can read as uncertainty."; body "One mechanism is processing effort: listeners may misread it as uncertainty. A 2025 meta-analysis found accent bias persisted even when comprehensibility was high — so clarity can help communication, but it does not remove bias."  
**Replacement ZH:** title "费力可能被读成不确定。"; body "一个机制是加工费力：听者可能把它误读成不确定。2025 年的元分析发现，即使可理解度很高，口音偏见仍然存在——清晰可以帮助沟通，但不会消除偏见。"

---

### P1-03 — Counter 02: "We can lower the communication cost"

**Quote EN:** "We can lower the communication cost; we cannot fix the listener."  
**Quote ZH:** "我们能降低沟通成本，不能修好听者。"

**Why:** The meta-analysis says bias is not moderated by comprehensibility; it does not show that this product lowers communication cost. "We can" is an efficacy claim. It also sits oddly with the previous sentence: if clarity doesn't moderate bias, lowering communication cost is a separate, untested product claim.

**Replacement EN:** "We aim to lower the listening effort; we cannot fix the listener."  
**Replacement ZH:** "我们希望降低听的费力；我们修不好听者。"

---

### P1-04 — Counter 03 lacks study context; readers may infer Spokely's error rate

**Quote EN:** "In 1,800 L2 utterances, 39.6% of LLM judgments contained internally coherent reasoning that supported a wrong rating. Our confidence marker and alternative reading exist because of this."

**Why:** The study is 1,800 L2-Arctic utterances, six L1s, three audio LLMs, five evidence conditions; 39.6% is the share of judgment units with internally coherent but wrong reasoning. It is not a measure of Spokely's text-annotation error rate. "Exist because of this" implies the features fix the problem; they are a response, not a validated mitigation.

**Replacement EN:** "In a study of 1,800 L2-Arctic utterances with audio LLMs, 39.6% of judgment units contained internally coherent reasoning for a wrong rating. This is not a measure of Spokely's error rate. Our confidence marker and 'another reading' are a response to this, not a validated fix."  
**Replacement ZH:** "在一项使用 1,800 条 L2-Arctic 语音、多个音频 LLM 的研究中，39.6% 的判定单元出现了“内部自洽但支持错误评分”的推理。这不是 Spokely 的错误率。置信度标记与“换一种读法”是我们对此的回应，不是已被验证的修复。"

---

### P1-05 — Counter 04 overstates Fischer "unless… introduced in stages"

**Quote EN:** "Fischer et al. found extra stress information could increase errors unless it was sparse and introduced in stages."  
**Quote ZH:** "Fischer et al. 发现重音信息若不够稀疏、没有分步，反而增加错误。"

**Why:** The note says adding stress information to a contour increased errors; the stylized hat and contour + sparse stress worked best; a two-step presentation helped production but some learners found it redundant. "Unless… introduced in stages" makes staged introduction a necessary condition, which the study does not establish. It also merges Pataca (readability cost) and Fischer (notation comparison) into one claim.

**Replacement EN:** "Fischer et al. found that adding stress information to a contour increased errors; sparse stress marks worked better. A two-step introduction helped some learners but was not universally preferred. Pataca et al. found a readability cost for richer prosody visualization."  
**Replacement ZH:** "Fischer et al. 发现把重音信息塞进轮廓会增加错误；稀疏的重音点效果更好。分两步呈现对部分学习者有帮助，但并非人人喜欢。Pataca et al. 发现更丰富的韵律可视化会带来可读性代价。"

---

### P1-06 — Summary 2: "Weak forms, linking, and tone are style layers, not clarity requirements"

**Quote EN:** "Grouping and nuclear prominence are the best-supported dimensions. Weak forms, linking, and tone are style layers, not clarity requirements (Jenkins; Munro & Derwing)."  
**Quote ZH:** "意群切分与调核是证据最强的维度。弱读、连读、语调是风格层，不是清晰度的必要条件（Jenkins；Munro & Derwing）。"

**Why:** This overstates. Jenkins' Lingua Franca Core includes nuclear stress and some suprasegmentals; "tone" can carry meaning (the page's own card 02 says intonation is information); Munro & Derwing 1995 is about accent/comprehensibility/intelligibility, not a finding that weak forms/linking are optional. The citation "Jenkins" has no entry in `REFERENCES`, and "Munro & Derwing" is not dated. It also contradicts the product's own emphasis on weak forms and linking as value.

**Replacement EN:** "Grouping and nuclear prominence are the best-supported dimensions. Weak forms, linking, and many tone choices are style-dependent; some prominence and boundary cues matter more for intelligibility (Jenkins, 2000; Munro & Derwing, 1995)."  
**Replacement ZH:** "意群切分与调核是证据最强的维度。弱读、连读与许多语调选择依赖风格；某些突显与边界线索对可理解度更重要（Jenkins, 2000；Munro & Derwing, 1995）。"

Add Jenkins 2000 to `REFERENCES` or remove the citation. Do not cite undated author names in a reference-backed page.

---

### P1-07 — Reading/typography evidence presented as load-bearing for speaking

**Where:** research evidence cards "Chunking" (Yamashita 2010; LeVasseur 2007) and "Typography" (Buchholz & Hoek 2026); "Clitics" (Wynne 2017; Zingler 2022).

**Why:** Text segmentation improves L2 *reading* fluency; typographic boundaries affect *reading* integration; clitic attachment is a phonological description. None of these directly tests whether a visual prosody score improves *read-aloud* production or listener comprehensibility. The page calls them "the load-bearing evidence" and says "we apply the same logic", which is an analogy, not a result. This is the most science-looking part of the page and the most vulnerable to the "marketing disguised as science" charge.

**Replacement:** Label each card:
- EN: "Adjacent evidence — not a direct test of this product. Text segmentation improves L2 reading fluency; we use it as a design analogy for visual grouping." / "Theoretical basis — no direct study of visual clitic fusion yet."
- ZH: "相邻证据——不是对本产品的直接检验。文本分段能改善二语阅读流利度；我们把它作为视觉分组的类比。" / "理论基础——视觉 clitic 融合尚无直接研究。"

Change `evidenceIntro` from "the load-bearing evidence" to "the evidence we build from, and how far it actually reaches." / "我们依据的证据，以及它实际能延伸到哪。"

---

### P1-08 — "Leave the accent alone" vs accent-specific prosody cues

**Quote EN:** "Leave the accent alone." / "We do not score your accent, grade your worth, or promise a native identity. We make the music explicit."  
**Quote ZH:** "不碰你的口音。" / "我们不给你口音打分，不评价你的价值，也不承诺一个母语者身份。我们只把音乐写清楚。"

**Why:** Prosody is part of accent. The product cues flapping, linking r, yod-dropping, weak forms, and tone — all accent features. Saying "we don't touch your accent" while teaching accent-specific realizations is conceptually false. The ethical commitment should be narrower and more accurate: we don't *score or grade* accent; we mark a prosodic style; the user chooses whether to use it. "Grade your worth" is also a straw man that makes the principle feel defensive.

**Replacement EN:** principle title "Don't grade the accent."; body "We do not score or grade your accent. Prosody is part of accent, so some cues may change how a line sounds; you choose whether to use them."  
**Replacement ZH:** title "不给口音打分。"; body "我们不给你的口音打分。韵律是口音的一部分，所以有些提示会改变句子的听感；用不用由你决定。"

Also change the landing note "No accent erasure" to "We don't erase accents." / "不抹掉口音。" (less jargon, same commitment).

---

### P1-09 — US/UK-only "accent model"; no ELF/Outer Circle varieties

**Quote EN:** "Accent model" / "US / UK annotation models" / "Target accent: Standard Southern British English (RP-leaning)" (prompt).  
**Quote ZH:** "口音模型" / "US / UK 两套标注模型" / "英音模型".

**Why:** The binary tells users there are two legitimate accents, both native, both prestige-leaning (General American; RP-leaning SSB). It erases Indian, Singaporean, Nigerian, Filipino, Kenyan, and ELF users, who are a large share of the target market. "Accent model" also sounds like the app is modeling the user's accent, when it is choosing a reference variety for cues. For a product whose thesis is "accent is not intelligibility", a two-native-accent frame is a contradiction.

**Replacement:**
- Label the control "Reference variety" / "参考口音", not "Accent model".
- Options: "US (General American reference)" / "UK (RP-leaning reference)" / "More varieties are not available yet."
- Add a line: "These are two reference varieties, not a correctness setting. Your accent is not being scored." / "这是两种参考口音，不是正确性设置。我们不会给你的口音打分。"
- In the FAQ: "We currently annotate with US and UK reference models; that is a beta limitation, not a claim that other Englishes are wrong." / "公测目前只有美式与英式两套参考模型；这是公测限制，不表示其他英语变体是错的。"
- In the prompt, remove "Target accent: General American" as a universal default; make it a parameter and mark dialect-specific features as optional (research/01 already says obligatory/optional/dialect-specific).

---

### P1-10 — Synthetic General American persona not disclosed at point of use

**Where:** `src/lib/ai/mimo.ts`: `TTS_VOICE || "mimo_default"`; `TTS_STYLE` = "Warm, confident American English speaker in their late twenties… Do not over-articulate; let weak forms reduce." FAQ voice answer; rehearse bullet "Hear any line in a natural reference voice".

**Why:**
- The reference voice is a specific synthetic persona: American, late twenties, warm/confident, conversational. It is not a neutral standard, and "natural reference voice" hides both its synthetic nature and its accent/age/register.
- If the user selects the UK model, the audio is still General American; the FAQ admits "may not match a UK model exactly", but the studio does not warn at the point of play. This is a product-integrity issue, not just a disclosure nicety.
- The fixed TTS style says "let weak forms reduce" regardless of preset. For Clear & global (fewer reductions) and Executive (formal), the reference audio may contradict the score. That undermines the pedagogy and the "clear" promise.
- Michel et al. 2025 (in the repo's references) documents accent bias and digital exclusion in synthetic voice services; a single American voice as "the reference" is exactly the pattern that research critiques.

**Replacement:**
- FAQ EN: "Both annotation models are available in beta. The reference voice is a synthetic General American voice — one reading, not a standard; it may not match a UK model. A UK voice and more varieties are not available yet."  
  ZH: "公测同时提供两套标注模型。示范音是合成的通用美音——一种读法，不是标准；英音模型的音频可能不完全对应。英音与更多口音的示范音在路线图上。"
- Rehearse bullet EN: "Hear any line in a synthetic reference voice" / ZH "听任意一行的合成示范音".
- Studio play control: add an accessible label/tooltip: "Synthetic General American reference — one reading, not a standard." / "合成通用美音示范——一种读法，不是标准。"
- Either generate TTS per preset (Clear = fewer reductions, slower; Executive = formal) or label the audio "Natural-flow reference only" when the preset is not Natural.
- Do not call any voice "neutral". There is no neutral accent.

---

### P1-11 — Privacy details: stateless claim, cache key, browser cache, shared device, training

**Quotes:** "Annotation requests are stateless, though the AI provider processes the text to return the labels." (FAQ); "a small in-memory audio cache keyed by text"; "These are not written to a database and disappear when the server instance is recycled."

**Why:**
- "Stateless" is contradicted by IP-keyed rate-limit buckets and the audio cache. The annotation request body is not persisted, but the server is not stateless.
- The audio cache is keyed by a SHA-256 hash of model/voice/style/text (`mimo.ts`), not "by text"; "keyed by text" is close enough for users but imprecise for a privacy page.
- The browser may cache TTS audio for 24 hours (`Cache-Control: private, max-age=86400`); the privacy page does not mention it.
- localStorage persists on a shared device; the privacy page says "your browser" but not "anyone using this browser can read it".
- No age limit, no ToS/AUP, no research-use consent. If the team uses real scripts for the evaluation plan, that needs consent or de-identification.
- The page says providers process "under their own terms" but does not say whether they train on the data. If unknown, say "we don't know; we are seeking contractual confirmation."

**Replacement additions:**
- EN: "The annotation request itself is not written to a database, but the server keeps IP-keyed rate-limit counters in memory. The audio cache is keyed by a hash of the line text; it is not a database. Your browser may cache audio for up to 24 hours. On a shared computer, anyone using this browser can read your saved session."
- ZH: "标注请求本身不写入数据库，但服务器会在内存里保留按 IP 记录的限流计数。音频缓存以行文本的哈希为键，不是数据库。浏览器可能缓存音频最多 24 小时。在共用电脑上，使用这个浏览器的人都能读到你保存的会话。"
- Add "We do not sell your data." / "我们不出售你的数据。" (if true; confirm).
- Add "If you use real scripts in our evaluation, we will ask for consent or de-identify them." / "如果我们在评估中使用真实稿件，会先征得同意或做去标识化。"

---

### P1-12 — "Your script is never uploaded in rehearsal mode"

**Quote EN:** "Your script is never uploaded in rehearsal mode" (`teleprompter.footerRight`)  
**Quote ZH:** "排练模式不会上传你的稿子"

**Why:** True for the rehearsal action itself, but misleading in context: to get a score, the script was already uploaded. A user may read this as "the product never uploads my script", which is false. The sentence is doing privacy marketing work it cannot support.

**Replacement EN:** "Rehearsal mode adds no new uploads; your script was already sent when you scored it."  
**Replacement ZH:** "排练模式不会新增上传；稿子在你打谱时已经发送过。"

---

### P1-13 — "strong first draft" with no expert accuracy study disclosed

**Quote EN:** "It is a strong first draft grounded in rules and research, not a grade. Prosody is context-dependent, and the model can misread a line. Treat the score as a rehearsal aid; your ear has the final say."  
**Quote ZH:** "它是一份基于规则和研究的强初稿，不是评分。韵律依赖语境，模型会误读。把它当排练助手，最后用你的耳朵判断。"

**Why:** "Strong" is an accuracy claim. The only evaluation in the repo (`docs/evaluation/annotation-eval.md`) checks token fidelity, group lengths, function-word endings/nuclei, link plausibility, and fusion count on six runs — not expert boundary/nucleus/weak-form accuracy, and not listener outcomes. The research page says the golden set is still future work. The FAQ should say that.

**Replacement EN:** "It is a first draft, not a grade. We have not yet published an expert accuracy study; our internal checks cover token fidelity, group structure, and link plausibility. Prosody is context-dependent, and the model can misread a line. Treat the score as a rehearsal aid; your ear has the final say."  
**Replacement ZH:** "它是一份初稿，不是评分。我们还没有发布专家准确率研究；内部检查覆盖 token 保真、意群结构与连读合理性。韵律依赖语境，模型会误读。把它当排练助手，最后用你的耳朵判断。"

---

### P1-14 — Executive/Story outcome claims; evidence D hidden in tooltip

**Quotes:**
- "Land the point. Hold the room." / "落点明确，稳住全场。" (Executive)
- "Make them lean in." / "让人不自觉靠近。" (Story)
- Evidence D appears on the landing card, but the evidence note ("design hypothesis", "not yet tested") is only a `title` tooltip; in the studio, only the short line is visible.

**Why:** These are audience-effect claims ("hold the room", "make them lean in") with no evidence. The evidence notes correctly call them hypotheses, but the user sees the promise, not the caveat. The studio preset picker shows only the short line and name; the evidence note is in `title`. On touch, there is no hover.

**Replacement:**
- EN: "Executive presence — a style experiment (evidence D)." Short: "Contrast and closed falls for a formal room."  
  ZH: "高管气场——风格实验（证据 D）。" Short: "正式场合的对比与收束降调。"
- EN: "Storyteller — a style experiment (evidence D)." Short: "Longer builds, shorter punchlines."  
  ZH: "故事感——风格实验（证据 D）。" Short: "更长的铺垫，更短的落点。"
- Surface the evidence grade and a one-line caveat visibly on the card and in the studio picker, not only in `title`.

---

### P1-15 — "Four ways to be understood" implies all presets aid comprehension

**Quote EN:** "Four ways to be understood." (`presets.title`); "Four presets, four theories of what 'good' means." (`presets.intro`)  
**Quote ZH:** "四种被听懂的方式。"; "四个预设，四种'说得好'的定义。"

**Why:** Two of the four presets are style experiments (D), not comprehension interventions. The title promises a comprehension outcome for all four. It also frames "good" as a matter of taste, which is fine, but then the section should not promise being understood.

**Replacement EN:** "Four ways to shape a line." / "Four presets, four sets of priorities."  
**Replacement ZH:** "四种把句子撑起来的方式。" / "四个预设，四组优先级。"

Keep "Four ways to be understood" only if every preset has comprehension evidence; it doesn't.

---

### P1-16 — "guarantee that not a word moved" vs display respellings

**Quote EN:** "Spokely gives you a structured score with layer controls, line audio, a teleprompter, print, and a guarantee that not a word moved."  
**Quote ZH:** "Spokely 给你带图层控制的结构化谱面、逐行音频、提词器和打印，并且保证一个字都没动。"

**Why:** Same issue as P0-07: the displayed score can fuse and respell words; "not a word moved" is a guarantee the UI does not visibly honor. It is also an odd guarantee to make in a comparison with ChatGPT; the differentiator is the reading surface, not a legal warranty.

**Replacement EN:** "Spokely gives you a structured score with layer controls, line audio, a teleprompter, print, and a token-for-token check that your script was not edited."  
**Replacement ZH:** "Spokely 给你带图层控制的结构化谱面、逐行音频、提词器和打印，并逐 token 校验原稿没有被改写。"

---

### P1-17 — Prompt says the reader is "often a Mandarin speaker"; no L1/name bias audit

**Quote EN (internal prompt):** "Your reader is a non-native English speaker, often a Mandarin speaker, who will read the script aloud on camera." (`src/lib/score/prompt.ts`)

**Why:** This is a stereotype cue in the system prompt. It may bias annotations toward a particular L1 prosody profile and toward name/topic stereotypes. The research page's open questions explicitly ask "Can the LLM avoid L1/name stereotypes in prosody plans, and how do we audit that?" — but no audit is described. The demo uses names "Maya" and "Wei"; those are exactly the kind of cues that can trigger name-based bias in LLM judgments. Wang & Sun 2026's finding is directly relevant.

**Replacement internal prompt:** "Your reader is a multilingual English speaker. Do not infer or mention the speaker's L1, ethnicity, gender, or name; annotate the text only." / "你的读者是用英语表达的多语者。不要推断或提及说话者的母语、族裔、性别或姓名；只标注文本。"

**Process:** Add a bias audit to the evaluation plan: same script with different names/L1 cues/topics; compare boundary/nucleus/weak-form labels and confidence; publish error rates. Remove "often a Mandarin speaker" before any such audit.

---

### P1-18 — Anthropomorphic "engine is taking a breath", "model sees"

**Quotes:** "The prosody engine is taking a breath." / "韵律引擎正在换气。" (`studio.errorFallback`); "The model sees more than one natural reading here." / "模型在这里看到不止一种自然读法。" (`score.uncertain`).

**Why:** Mild, but it attributes intention/perception to a model. In a product that already asks users to trust an AI first draft, "sees" can imply understanding. Prefer neutral language. This is P1 because the error state is a high-stress moment; charm is fine, but clarity is better.

**Replacement EN:** "The prosody engine is unavailable right now. Try again in a moment." / "The model found more than one natural reading here."  
**Replacement ZH:** "韵律引擎暂时不可用，请稍后再试。" / "模型在这里发现不止一种自然读法。"

---

### P1-19 — Hover/title-only evidence, confidence, tone; accessibility barriers

**Where:** landing preset cards (`title={evidenceNote}`), studio preset picker (`title`), score token `title` (joined/link/say), legend "Hover a mark for detail", confidence "?" (`title`), tone contours (visual only).

**Why:** `title` tooltips are not reliably available to keyboard, touch, or screen-reader users. The evidence note (the most important caveat) is exactly the content hidden there. The confidence marker is a "?" with a `title`; a screen reader may announce "question mark" with no explanation. Tone is conveyed by a contour, with no text alternative for the tone label on the token.

**Replacements:**
- Make the evidence note visible or expandable ("Why C?") on the card and in the picker.
- Replace "Hover a mark for detail" with "Select a mark for detail" / "点选标记查看细节".
- Give the confidence marker an `aria-label` such as "Low confidence — try another reading" / "低置信度——可以换一种读法".
- Give the nucleus an accessible tone label ("falling tone") via `aria-label` or visually hidden text.
- Ensure keyboard focus styles and touch targets; the current hover-only model excludes both.

---

### P1-20 — EN/ZH asymmetry: ZH is stronger in several places

**Examples:**
- EN "Native-like rhythm" vs ZH "像母语者一样自然" (P0-01).
- EN "Sound like speech" vs ZH "像母语者一样自然" (P0-02).
- EN "Be understood the first time, in any room" vs ZH "第一次就让任何房间听懂" (both absolute, but ZH is more colloquial/absolute).
- EN "No scripts stored" vs ZH "不存储你的稿件" (both absolute, but ZH is the trust line in the larger market).
- ZH research has "反证 05" and EN now also has Counter 05 (good), but earlier the EN omitted it; parity must be checked continuously.
- EN "grade your worth" vs ZH "不评价你的价值" — both odd, but not equivalent.

**Why:** Translation is not just wording; a stronger claim in one market is an equity and accuracy problem. The Chinese market is also where the native-speakerism evidence (Wang 2023; Xue 2026) is most directly relevant.

**Process:** Add a localization parity check to the copy review: every claim must have the same strength, the same hedge, and the same evidence label in both languages. Translate the *claim level*, not the sentence. Maintain a bilingual claims table with a "strength" column.

---

### P1-21 — Evidence grades B/C/D with no legend

**Where:** landing preset cards ("Evidence B/C/D"), research page, studio preset picker (evidence only in `title`).

**Why:** The grades look like authoritative ratings but are undefined. There is no A, and the reader cannot tell whether B means "randomized trial" or "adjacent evidence". The research page has no legend. This is a transparency problem, and it makes the good instinct (label evidence) look like decoration.

**Replacement:** Add a visible legend:
- EN: "A = direct study of this product; B = adjacent experimental evidence; C = linguistic/theoretical basis; D = design hypothesis, not yet tested."  
- ZH: "A = 对本产品的直接研究；B = 相邻实验证据；C = 语言学/理论基础；D = 设计假设，尚未检验。"
Show the grade next to the preset name in the studio, not only on the landing card. State that the grades are self-assigned and reviewed quarterly.

---

### P1-22 — "5 counter-findings that changed the product" not evidenced as changes

**Quote EN:** stat "5 counter-findings that changed the product"; counter intro "These findings forced us to change claims, not just citations."  
**Quote ZH:** "5 改变了产品的反证"; "下面这些发现迫使我们改口径，而不只是加引用。"

**Why:** Some changes are visible (confidence marker, alternative reading), but the biggest counter-finding — native-like is a contested goal — has not changed the hero, the default preset, or the "I'ma" default. Counter 05 says "we use native-like flow as a style preset, not a promise of accent change", but the hero still promises native-like rhythm. The claim "changed the product" is therefore partly aspirational.

**Replacement EN:** "5 counter-findings we account for — and where they still challenge us." / "These findings forced us to change some claims; others are still open."  
**Replacement ZH:** "5 条我们已纳入考量的反证——以及它们仍然挑战我们的地方。" / "这些发现迫使我们改了一部分口径；另一些仍是开放问题。"

Better: show a "what changed" line for each card (e.g., "→ confidence marker", "→ alternative reading", "→ native-like confined to a preset label"). If a card did not change the product, say so.

---

## 5. P2 — polish, clarity, consistency

| ID | Quote / issue | Suggested replacement |
|---|---|---|
| P2-01 | EN "A relative that nearly disappears." (gap) — reads as a family member; ZH clarifies "关系代词 that". | "A relative pronoun nearly disappears." / ZH 保持"一个关系代词 that 几乎消失"。 |
| P2-02 | "A heavy accent does not mean low intelligibility." / "重口音不等于听不懂。" — "heavy" is evaluative. | "A strong accent does not mean low intelligibility." / "口音较重不等于听不懂。" |
| P2-03 | "for non-native English" / "非母语者" as identity label. | "for multilingual English speakers" / "用英语表达的多语者"；metadata keywords likewise. |
| P2-04 | "Give your script a score." — "score" can mean grade; badge says not a grade. | First use: "a score you can read (not a grade)" / "一份可以读的谱（不是评分）"；or H1 "Give your script a rhythm." |
| P2-05 | "Thought groups are breathing instructions." | "Thought groups are breathing guides." / "意群是呼吸的参考。" Add "adjust to your own breath" in onboarding. |
| P2-06 | "Not vibes. Phonetics." / "GROUNDED IN WELLS…" — proof-by-association tone. | "The evidence, and its limits." / "证据，以及它的边界。" Footer: "Built from Wells, Brazil, Gilbert, Munro & Derwing." |
| P2-07 | "no twelve-step onboarding" — snarky, and the product does have onboarding. | "no long setup" / "不用复杂设置". |
| P2-08 | "Deep read" / "深度阅读" implies deeper accuracy; it is a slower pass. | "Slower read" / "慢读"；tooltip "slower, more deliberate phrasing, not a more accurate score." |
| P2-09 | "Hover a mark for detail" / "悬停查看细节" excludes touch and keyboard. | "Select a mark for detail" / "点选标记查看细节" (also P1-19). |
| P2-10 | `html lang="en"` initially, then `document.documentElement.lang` updates after hydration. | Set `lang` server-side from the requested locale, or accept a brief mislabel; add `hreflang` if ZH gets a URL. |
| P2-11 | No `/zh` URL; Chinese content only via localStorage toggle. | Add `/zh` (or `?lang=zh`) for shareability, SEO, and language persistence; keep the toggle. |
| P2-12 | "This page is a design rationale, not a clinical claim." — "clinical" is the wrong category. | "…not an efficacy claim." / "…不是疗效声明。" |
| P2-13 | "A credible research page is mostly a list of limits." — self-congratulatory. | "A credible page names its limits." / "可信的一页，会把自己的边界写出来。" |
| P2-14 | "We do not score your accent, grade your worth…" — "grade your worth" is a straw man. | "We do not score your accent or promise a native identity." / "我们不给你的口音打分，也不承诺母语者身份。" |
| P2-15 | "No accent erasure" — "erasure" is jargon; also implies accent is an object to erase. | "We don't erase accents." / "不抹掉口音。" |
| P2-16 | "The model sees…" / "engine is taking a breath" — anthropomorphism. | See P1-18. |
| P2-17 | `keywords` includes "non-native speakers"; metadata description says "for non-native English speakers". | "multilingual English speakers", "English as an additional language". |
| P2-18 | "One line per breath" in onboarding may be difficult for users with respiratory or speech disabilities. | "One line per breath — adjust the grouping if you need more." / "一口气读一行——需要的话可以调整分组。" |
| P2-19 | "US / UK" labels "美 / 英" are terse; "英" can mean UK/British, not a variety. | "US reference" / "UK reference"；ZH "美式参考 / 英式参考". |
| P2-20 | "Five counter-findings" stat number is now correct, but the page says "40 works added" without a source. | "40 recent works added in the audit (see note 04)" / "审计新增 40 篇 2023–2026 文献（见笔记 04）". |

---

## 6. Positioning verdict: is "native-like flow" defensible with a qualifier?

**Short answer: not as the landing-page positioning. Yes, only as a labelled style option inside the Natural flow preset, with a visible qualifier and an evidence grade — and even then, it is a weaker position than "clear, connected flow in your own accent."**

### 6.1 Why the hero claim fails

1. **The product cannot measure it.** Spokely annotates a script; it does not record the user, compare their output to native speech, or give feedback on whether the result is "native-like". A claim about an outcome the product cannot observe is not testable in-product. It can only be a hope.
2. **The evidence does not support nativeness as a goal.** Levis 2024 argues for the intelligibility principle; Wang 2023 and Xue 2026 document the tension in Chinese English teaching; Thomson & Derwing 2026 find most pronunciation research still targets native-like, but that is a description of the field, not a justification. The repo's own `research/03` says the goal is "被听懂", not "像母语者". A user preference is a legitimate reason to offer a style, not a reason to claim the research supports it.
3. **It conflicts with "no accent erasure" and "not accent reduction".** Prosody is part of accent. "Native-like rhythm" is an accent target, even if the words stay. The product cannot simultaneously promise a native-like prosodic result and claim to leave the accent alone. The honest version is: "We don't score or reduce your accent; we mark one prosodic style. Some cues are accent-specific; you choose."
4. **It is the wrong answer to accent bias.** Maindidze & Randall 2025 found bias is not moderated by comprehensibility. If sounding more native-like does not remove bias, the positioning promises a remedy the evidence denies. Worse, it can reinforce the premise that the native accent is the standard — the exact ideology the product says it rejects.
5. **The Chinese wording is an identity claim.** "像母语者一样自然" is not "native-like rhythm"; it is "as natural as a native speaker". In a market where native-speakerism is the dominant ideology (Wang 2023; Xue 2026), this is the strongest possible version of the claim, in the market where the product most needs to avoid it. A qualifier after the fact will not undo the headline.
6. **The repo knows this.** `research/04` §6: "做'像母语者'承诺：不够，也不建议…我们保留这个营销钩子" ("making a 'like a native speaker' promise: not enough, and not recommended… we keep this marketing hook"). That is an explicit decision to keep a claim the evidence does not support. An ethics review should name it: this is marketing, not a finding. If the team keeps it, the research page should say so in plain language, not only in Chinese internal notes.

### 6.2 What would make a qualified version defensible

If leadership overrides the recommendation, the minimum conditions are:
- The phrase appears **only** as the Natural flow preset's style descriptor, never in the H1/hero.
- A same-viewport qualifier: *"One style target, not a standard. Not a different accent."* / *"一种风格目标，不是标准；不是换口音。"*
- An evidence label (C) and a link to the counter-evidence.
- No outcome verbs: no "sound like", "pass as", "be taken for", "achieve".
- No Chinese "像母语者一样自然"; use "接近母语者的语流（一种风格目标）" if a Chinese phrase is required.
- User testing: does the qualifier actually change what users think the product will do? If users still hear "become native", the qualifier is not working.
- A/B test the qualified version against the "natural, connected flow" version on comprehension and trust.

Even with all of that, I would still recommend the non-native framing. The qualified version asks the user to hold two contradictory ideas ("native-like" and "your accent stays") at once; the non-native version does not.

### 6.3 Recommended positioning and fallback headlines

**Recommended hero (EN):**
> **Give your script a rhythm.**
> A natural, connected flow — in your own accent. Spokely marks the thought groups, focus words, weak forms, links, and tones in any English script, so you can look up and say it like you mean it.

**Recommended hero (ZH):** keep the current three-line H1 ("读出来，像说出来。") — it is not a native claim; replace only the subtitle:
> 自然的语流，用你自己的口音。Spokely 在任意英文口播稿上标出意群、焦点词、弱读、连读与语调——让你抬头也能说得像真的想说。

**Fallback headline (EN):** "Give your script a rhythm, not an accent."  
**Fallback headline (ZH):** "给稿子节奏，不给口音定标准。"

**Alternative (EN):** "A natural flow, in your own accent."  
**Alternative (ZH):** "自然的语流，自己的口音。"

**If the team must keep "native-like":** "Native-like flow is one style target, not a standard — and not a different accent." / "接近母语者的语流只是一种风格目标，不是标准，也不是换口音。" Put it in the preset card, not the H1. Do not use "像母语者一样自然".

### 6.4 What "flow" should mean instead

Define it in product terms, not identity terms:
- **Flow** = where the line breaks, which word lands, which function words reduce, which words join, and how the pitch moves.
- **Clear flow** = shorter groups, fewer reductions, more breathing room.
- **Natural flow** = more connected speech, more reduction/linking, a livelier tone range — a style, not a standard.
- **Your accent** = the segmental and prosodic habits you already have; the product does not score or erase them.

This definition lets the product keep the "flow" language users like without importing the native-speaker hierarchy.

---

## 7. Research page audit: accuracy, uncertainty, and marketing-as-science

### 7.1 What is accurate and should stay

- **"Spokely is a design hypothesis built on prosody research, not a proven treatment."** Excellent. Keep this sentence and repeat it near the top of the landing page's science section.
- **176 references in the first three notes.** Correct: notes 01–03 contain 58 + 59 + 59 = 176 reference entries (55 DOI + 4 books in note 02; numbered lists in 01/03). The "176+" phrasing in `refsIntro` is fine.
- **40 works added in the audit.** Note 04 has 60 reference entries, with a large 2023–2026 block; "40" is plausible as the recent subset. Add "see note 04" so it is checkable.
- **Counter 01 (Quamer et al. 2025).** Accurate: segmental features can have a larger effect on comprehensibility than prosody in their setup. Add "in their read-speech stimuli" to avoid overgeneralizing.
- **Counter 02 (Maindidze & Randall 2025).** Accurate on the core: k = 41, N = 7,596; standard-accent advantage d = 0.46; not moderated by comprehensibility. Add "in hiring interviews" and "effect sizes vary by context" to avoid generalizing to all listeners.
- **Counter 03 (Wang & Sun 2026).** The 39.6% figure and the "internally coherent but wrong" characterization are accurate per note 04. Add the study context (1,800 L2-Arctic utterances, six L1s, three audio LLMs, five evidence conditions) and a "not Spokely's error rate" caveat.
- **Counter 04 (Fischer/Pataca).** The direction is right: richer prosody visualization can improve emphasis recognition while costing readability; sparse, stylized cues perform better. Soften "unless… introduced in stages" (see P1-05).
- **Counter 05 (Thomson & Derwing 2026; Levis 2024).** The right card to have. "A 2026 survey of 75 studies" should be "a 2026 review of 75 studies" (it is a Routledge chapter/review, not a survey); "most pronunciation research still promotes native-like targets" is stronger than the note's "仍以 native-like 为目标" ("still targets"); use "targets" and add the reference to `REFERENCES`.
- **Caveat at the bottom.** "If a future study contradicts a principle, the principle changes" is the right commitment. Add "we will publish null results" to make it credible.

### 7.2 What is inaccurate, overclaimed, or under-disclosed

1. **Summary 2 overclaims and cites a missing reference.** "Weak forms, linking, and tone are style layers, not clarity requirements" is too strong; "Jenkins" is undated and absent from `REFERENCES`; Munro & Derwing 1995 is not a study of weak forms/linking. Rewrite and add Jenkins 2000 (see P1-06).
2. **Counter 02's second sentence is an unsupported efficacy claim.** "We can lower the communication cost" is not what the meta-analysis shows; it shows bias is not moderated by comprehensibility. Soften to "we aim to lower the listening effort" (P1-03).
3. **Counter 03 implies a product fix.** "Our confidence marker and alternative reading exist because of this" is a causal claim about mitigation. They are a response, not a validated fix. Add "not a validated fix" (P1-04).
4. **Counter 04 conflates two studies and overstates the "stages" condition.** Separate Fischer (notation) from Pataca (readability), and say "two-step helped some, not all" (P1-05).
5. **Counter 05 is a good start but does not resolve the hero.** The card says "not a promise of accent change"; the hero says "Native-like rhythm". A reader who sees both will conclude the hero is the promise and the research page is the disclaimer. Either change the hero or change the card to say "the hero uses this as a style label; the evidence does not support nativeness as a goal."
6. **The evidence cards use analogies as load-bearing evidence.** "Chunking" (reading fluency), "Typography" (reading integration), and "Clitics" (phonological description) are adjacent evidence, not tests of this product. Label them (P1-07).
7. **The page omits the two findings most relevant to the product's voice and stance.**
   - **Michel et al. 2025** (TTS accent bias and digital exclusion): the product uses a single synthetic General American voice as "the reference". This is directly relevant, and it is in `REFERENCES` but not in the counter-evidence.
   - **Greene & Hopkins 2026** (accent-reduction programs as predatory/deficit-framing/linguistically racialized): the product says "not accent reduction" but does not engage with the critique. Add a card.
   - Also missing/underused: **Ngo & Chen 2023** (technology feedback stronger for segments), **Hirschi 2025** (visual + narrative feedback; narrative least useful), **Srivastava et al. 2026** / **Johnson et al. 2026** (audio LM accent bias / American-centric values), **Kuyucu & Erden 2026**, **Hideg 2024**, **Jackson & Denis 2025** (intersectional bias). Not all need cards; the first two are essential.
8. **The "5 counter-findings that changed the product" claim is only partly true.** Show what changed for each card, or change the stat to "5 counter-findings we account for" (P1-22).
9. **The references list has gaps for works cited on the page:** Jenkins (summary 2), Sweller 1988 (science card 06), LeVasseur 2007 (chunking card), Thomson & Derwing 2026 (counter 05). Add them or remove the citations. Conversely, Amrate & Tsai 2024, Hirschi 2025, Michel 2025, Greene & Hopkins 2026, Xue 2026, and Seifart 2021 are in the list but not cited on the page; either use them (recommended for Michel/Greene/Levis/Xue) or mark the list as "selected background".
10. **"A credible research page is mostly a list of limits" is self-congratulatory.** It invites the reader to trust the page because it performs humility. The page is credible because the limits are specific, not because it says so. Minor.

### 7.3 Marketing disguised as science: the specific pattern

The page is not pseudoscience; the citations are real and the caveats are real. The problem is **structural**: the strongest claim is on the landing page, the caveat is on `/research`, and the page's authority (176 references, DOIs, effect sizes) is used to make the landing claim feel settled. The pattern is:

1. **Claim on `/`:** "Native-like rhythm" (unqualified).
2. **Qualifier on `/research`:** "native-like is a style target; the evidence is contested."
3. **Authority signal on `/research`:** 176 references, "Not vibes. Phonetics.", effect sizes.
4. **Internal note:** "we keep this marketing hook."

A reader who never opens `/research` gets the claim without the qualifier. A reader who does open it gets the qualifier but may still infer that the product is "research-backed" because the page is long and cited. The fix is not to remove the research page; it is to **put the qualifier where the claim is** and to **stop using the existence of citations as evidence for the product**. Specifically:
- The hero and preset cards carry the qualifier and the evidence grade.
- The research page has a "positioning disclosure" box: "We use 'native-like flow' because some users ask for that feeling. The evidence does not show that nativeness is a better goal than intelligibility, and we do not promise it. It is one style option, labelled C." / "我们用'接近母语者的语流'，是因为有用户这样描述自己想要的感觉。证据并不支持把'像母语者'当成比'被听懂'更好的目标，我们也不承诺它。它只是一个标为 C 的风格选项。"
- The page says what would change the team's mind, and publishes null results.
- The "5 counter-findings" stat says "account for", not "changed the product", unless each change is shown.

### 7.4 A corrected counter-evidence set (recommended)

Keep the five cards; add two:
- **Counter 06 — "Synthetic voices carry accents too."** Michel et al. 2025; Srivastava et al. 2026. Body: "TTS performs unevenly across accents, and a single reference voice can reinforce the idea that one accent is the standard. Our voice is one synthetic General American reference — not a neutral norm." Product implication: label the voice, offer more varieties, do not call it neutral.
- **Counter 07 — "Accent reduction has a harm history."** Greene & Hopkins 2026. Body: "Accent-reduction programs have been criticized as predatory, deficit-framing, and linguistically racialized. We do not score or reduce accent; we mark prosody. That is a boundary, not a halo." Product implication: keep "not accent reduction" adjacent to the claim, not only in the FAQ.

Optionally add a short "What this means for our positioning" line under Counter 05:
> "We keep 'native-like flow' only as a labelled style option because some users ask for it. The evidence does not support nativeness as a goal, and we do not promise accent change." / "我们只把'接近母语者的语流'当作一个有标签的风格选项，因为有用户这样描述自己的需求。证据不支持把'像母语者'当成目标，我们也不承诺换口音。"

---

## 8. The "I'ma" memo: register, dialect, and what to do

### 8.1 What the form is

- In AAVE and hip-hop/online orthography, **"I'ma"** is a future/going-to form: "I'ma tell you", "I'ma be there". It is not the ordinary spelling of "I'm a".
- The product uses "I'ma" for "I'm a" (e.g., "and I'ma senior finance major at NYU"). That is a homograph with a different tense and a different social meaning. For an L2 reader, it can cause a false parse before recovery.
- "It'sa", "that'sa", "there'sa", "here'sa", "he'sa", "she'sa", "what'sa" are not established spellings. They read as invented eye-dialect forms. The eye-dialect tradition has been used to mock Black and Southern speech; using it as a design gimmick for corporate scripts is a form of linguistic appropriation, even with benign intent.
- The product otherwise says it does not touch accent or identity. Using a marked dialect orthography as the default "flow" cue contradicts that stance.

### 8.2 Why the current implementation is especially risky

- **Default on:** `natural` is the studio default, and `FLOW_LAYERS` includes `chunks: true`. The landing hero also uses `FLOW_LAYERS`. A first-time visitor sees "I'ma" before any explanation.
- **In the demo:** `DEMO_SCORE` joins `a` after `I'm`; the empty studio and hero show it. The demo is the product's first impression.
- **No register warning:** the layer tip explains the mechanics, not the social meaning. There is no "turn this off for interviews" line.
- **Formal presets are one click away, but the default is casual:** `research/04` says fusions should be off in Clear/Executive; the default path is Natural with fusions on.
- **Copy/export propagates it:** `scoreToText` omits the space for joined tokens, so "Copy as text" gives "I'ma".
- **The token-level defense is not enough:** "no letters added or removed" is true, but the visible word is different. Users read the page, not the JSON.

### 8.3 Recommendations, in order

1. **Remove "I'ma" from the hero, demo, empty state, and canonical examples.** Use a neutral tie: `I'm‿a`, or a join arc with the tooltip "read as one unit". This preserves the prosodic insight without the dialect styling.
2. **If the fusion is kept as an optional feature:** never in hero/demo; only in Natural/Story; off by default; visible label "casual-speech display; may read as AAVE/hip-hop spelling; not a spelling change"; never in quoted speech, names, or formal presets; consult Black language scholars and AAVE speakers; user-test for misreading.
3. **Fix copy/export** to preserve original spacing, or remove the "not a word moved" guarantee. Do not let the fused form propagate into a teleprompter.
4. **Add a register line** to the onboarding and layer tip:
   - EN: "Joined words are a casual-speech display, not a spelling. Turn them off for formal rooms."
   - ZH: "贴合词是口语风格的显示方式，不是拼写。正式场合请关掉。"
5. **Change the research principle** from "I'm a becomes I'ma on the page" to "I'm a is displayed as one unit (I'm‿a); the tokens stay I'm + a."
6. **Do not call it "not a spelling change".** Say "a visual cue; the underlying tokens are unchanged."

### 8.4 What to say if the team wants to keep it

A defensible version would be:
> "Joined words are a visual cue for casual speech, not a spelling. We only join a small whitelist in Natural and Story, it is off by default, and you can turn it off. It is not used in formal presets, quotes, or names. If it reads as a dialect you don't speak, turn it off — your accent and your words are still yours."

That is a lot of caveat for a small feature. The simpler path is to drop "I'ma" and use a tie.

---

## 9. Privacy, consent, TTS, and model bias

### 9.1 Data-flow map (what the copy must match)

| Flow | What happens | Where it is disclosed | Gap |
|---|---|---|---|
| Script → `/api/annotate` → DeepSeek | Text sent to provider for labels; streamed back | Privacy page, FAQ | No point-of-collection notice; provider retention/training unknown |
| Line → `/api/tts` → Xiaomi MiMo | Line text sent for synthetic audio | Privacy page, FAQ | No notice at play button; voice accent not disclosed there |
| Browser localStorage | Script, score, layers, language preference | Privacy page | Shared-device warning missing; "never stores" contradicts |
| Server memory | IP-keyed rate-limit counters, audio cache | Privacy page | No retention period; "stateless" misleading; cache keyed by hash, not text |
| Browser HTTP cache | TTS audio `private, max-age=86400` | Not disclosed | 24-hour cache not mentioned |
| Provider retention | Unknown; "under their own terms" | Privacy page | No training statement; no contractual confirmation |

### 9.2 Consent clarity

- **Point-of-collection notice.** Add a one-line notice under the script box, before the score button: "Your script is sent to DeepSeek to annotate; don't paste confidential material. Privacy." / "稿子会发给 DeepSeek 标注；请不要粘贴机密材料。隐私政策。" This is the single highest-value privacy change: it reaches users who never open the privacy page.
- **TTS notice.** Add an accessible label on the play control: "Sends this line to Xiaomi MiMo for synthetic audio." / "这一行会发给小米 MiMo 生成合成音频。" Do not hide it in the privacy page.
- **Shared device.** Say "On a shared computer, anyone using this browser can read your saved session." / "在共用电脑上，使用这个浏览器的人都能读到你保存的会话。"
- **Age.** Add 16+ (or 13+ with parental consent, depending on jurisdiction). Do not collect scripts from children without a clear policy.
- **Research use.** If real scripts are used in the evaluation plan, get consent or de-identify. "Free while we learn" is not consent to be a research subject.
- **Deletion.** Private channel, response timeline, what can be deleted (local session, provider copies, logs). Do not promise deletion of provider copies you cannot delete.
- **Security.** A security contact, not a public issue. A public issue for a vulnerability can harm users before it is fixed.

### 9.3 TTS accent neutrality

- There is no neutral voice. The current voice is a synthetic General American persona (American, late twenties, warm/confident, conversational). That is a choice, not a standard.
- Disclose it at the point of use, not only in the FAQ.
- If the user selects the UK model, the audio is still US English; either provide a UK voice or label the audio "US reference only" in the studio.
- The fixed TTS style says "let weak forms reduce" regardless of preset. For Clear & global, the audio may contradict the score. Generate per-preset style or label the audio "Natural-flow reference".
- Michel et al. 2025 is directly on point: TTS performance varies across accents, and a single reference voice can reinforce linguistic privilege. Add it to the counter-evidence and to the product disclosure.
- Roadmap: more varieties (UK, Indian, Singaporean, Nigerian, ELF-oriented), not just "US/UK".

### 9.4 Model bias

- **Prompt stereotype.** "often a Mandarin speaker" is an L1 cue. Remove it; add "do not infer L1, ethnicity, gender, or name."
- **Name/topic bias.** The demo uses "Maya" and "Wei"; the research page's open question asks about L1/name stereotypes. Run a bias audit: same script with different names, topics, and L1 cues; compare boundary/nucleus/weak-form labels and confidence; publish error rates.
- **Accent-model bias.** US/UK-only models can make non-US/UK varieties look "wrong". Frame them as reference varieties, not correctness; add a "not scored" line.
- **Confidence calibration.** The model's confidence is self-report, not a calibrated probability. Say so in the legend/onboarding: "confidence is the model's self-estimate, not a guarantee." / "置信度是模型的自我估计，不是保证。"
- **Human review.** For high-stakes scripts (interviews, immigration, medical, legal), the product should say "this is a rehearsal aid; have a human review high-stakes content." A small line in the FAQ is enough.

---

## 10. Accessibility and linguistic diversity

### 10.1 Accessibility

**Good:** keyboard shortcuts in the teleprompter, font-size controls, print/PDF, `sr-only` space for joined tokens, `aria-pressed`/`aria-checked` on controls, language toggle updates `document.documentElement.lang`.

**Gaps:**
- **Hover-only information.** Evidence notes, link/say/join details, and confidence are in `title` attributes. Keyboard, touch, and many screen-reader users cannot access them. Move to visible or expandable text; use `aria-describedby` for tooltips; add focus styles.
- **Confidence marker.** The "?" is a `title`-only glyph. Give it an accessible label and a visible explanation in the legend: "Low confidence — the model found more than one reading." / "低置信度——模型发现不止一种读法。"
- **Tone.** The contour is visual. Add a text label ("falling tone") to the nucleus, visually hidden or in the tooltip, and to the print sheet.
- **Color/contrast.** Weak forms are gray + smaller; focus is bold + contour. Ensure the gray meets contrast requirements and that color is not the only channel. The legend should say what each cue means in text.
- **Breath guidance.** "One line per breath" can be difficult for users with respiratory or speech disabilities. Add "adjust the grouping if you need more" and a control for longer groups.
- **Motion.** The teleprompter auto-scrolls; respect `prefers-reduced-motion` and provide a manual mode. (Check whether it already does; if not, add.)
- **Language.** The ZH page sets `document.documentElement.lang` after hydration; initial HTML is `lang="en"`. For screen readers and search engines, set the language server-side or add a `?lang=zh` route. Add `hreflang` if ZH gets a URL.
- **Touch.** Hover-only tooltips are invisible on mobile; the product is likely used on phones for rehearsal. This is a P1 accessibility issue, not a polish item.

### 10.2 Linguistic diversity

- **US/UK binary.** The product's "accent model" offers two native, prestige-leaning varieties. This is a narrow view of English. Add reference varieties over time; at minimum, say "two reference varieties, not a correctness setting" (P1-09).
- **"Non-native" label.** It defines users by what they are not. Prefer "multilingual English speakers" / "English as an additional language" in EN; "用英语表达的多语者" / "英语不是第一语言的人" in ZH. This is a P2 brand-level choice, but it matters for the product's stance.
- **Mandarin assumption.** The prompt says "often a Mandarin speaker"; the Chinese copy targets "英语非母语者" broadly. Remove the assumption; support Cantonese, Vietnamese, Spanish, Arabic, etc. in the bias audit.
- **Stress-timing myth.** P0-03. It frames Mandarin rhythm as the wrong type; remove the binary.
- **AAVE/eye dialect.** P0-10. Do not use a marked dialect orthography as a neutral cue.
- **"Native listeners" in the sample.** Replace with "listeners" (P0-09).
- **ELF.** The "Clear & global" preset is the closest to an ELF/intelligibility orientation. Make it the default (P0-11), describe it as "for global rooms", and avoid implying that US/UK are the only targets.
- **Intersectionality.** Accent bias interacts with gender, ethnicity, and status (Maindidze & Randall; Kuyucu & Erden; Jackson & Denis; Hideg). The mission's single-mechanism story (P1-01) erases this. Add one sentence: "Bias is intersectional; a clearer signal does not make the evaluation fair." / "偏见是交叉的；更清楚的信号不会让评价变公平。"

---

## 11. Claims policy (short, enforceable)

### 11.1 The claims ladder

Use the weakest claim that is true. Move up a rung only with evidence.

| Rung | What you may say | What you need |
|---|---|---|
| 1. Feature | "Marks thought groups, focus, weak forms, links, and tone." | A working feature. |
| 2. Process | "Does not edit your script; every token is preserved." | A test/invariant; caveat for display layers. |
| 3. Design intent | "Designed to make a script easier to read aloud." | A stated design rationale; "designed to", not "does". |
| 4. Measured outcome | "Improved comprehensibility in a study of N speakers/listeners." | A study with a comparison, outcome measure, and effect size. |
| 5. Social outcome | "Reduced accent bias in hiring." | A trial showing bias reduction; almost never claim this. |

Spokely is at rung 1–2 for features, rung 3 for design intent, and rung 4 only after its own study. It is not at rung 5. Every public claim should be locatable on this ladder.

### 11.2 May say / must not say

| Claim area | May say | Must not say (or only with the stated condition) |
|---|---|---|
| Product function | "Marks the prosody of a script"; "a reading surface"; "a rehearsal aid" | "Fixes your pronunciation"; "solves intelligibility"; "replaces a coach" |
| Efficacy | "Designed to help you read a script aloud"; "aims to lower listening effort" | "Improves intelligibility"; "makes you understood"; "works"; "proven" (until a study) |
| Accent | "Does not score or grade your accent"; "your accent stays yours" | "Native-like"; "sound like a native speaker"; "neutral accent"; "standard pronunciation"; "erase your accent"; "accent reduction" |
| Bias | "Accent bias is real; clarity does not erase it" | "Reduces bias"; "makes people trust you"; "levels the playing field" |
| AI | "AI first draft"; "can be wrong"; "your ear has the final say" | "Accurate"; "understands your voice"; "personalized to your accent" (no accent scoring) |
| Voice | "Synthetic General American reference"; "one reading, not a standard" | "Natural voice"; "neutral voice"; "the correct pronunciation" |
| Privacy | "No server-side script database"; "browser storage"; "providers process the text" | "Never stores"; "stateless"; "anonymous"; "no data leaves your browser" |
| Evidence | "Built from research on X"; "evidence grade B"; "design hypothesis" | "Research-backed" for a D preset; "scientifically proven"; "studies show" without a citation |
| Social | "Accent should not cost credibility" | "We reduce accent bias"; "you will be judged fairly" |

### 11.3 Rules

1. **No efficacy claim without an outcome study.** Feature descriptions are not efficacy claims. "Designed to" is the maximum until the study exists.
2. **No native comparison.** Do not use "native", "native-like", "near-native", "pass as", "sound like a native" in public copy. If a preset needs the concept, use "connected flow" or "natural flow".
3. **No causal chain from clarity to bias.** You may say "bias is not explained by comprehensibility"; you may not say "clarity reduces bias" or "being clearer will make people trust you".
4. **No absolute privacy claims.** Say what the server does, what the browser does, and what the providers do. "Never" and "stateless" are almost always false at the system level.
5. **Label the voice and the fusion.** "Synthetic General American reference" at the point of play; "casual-speech display, not a spelling" at the point of fusion.
6. **Evidence grade next to the claim.** B/C/D is not decoration; put the grade and a one-line caveat where the claim is made.
7. **Localization parity.** Every EN claim must have the same strength, hedge, and evidence label in ZH. A stronger ZH claim is a bug.
8. **No marketing hook disguised as a finding.** If the team keeps a claim for marketing reasons, say so in the research page's positioning disclosure. Do not put it in the evidence column.
9. **Publish null results.** If the pilot does not show a comprehension benefit, say so on `/research` and change the copy. This is the only way "grounded in research" means anything.
10. **Quarterly review.** Re-check the claims against new evidence (2026–2027), the bias audit, and user comprehension of the qualifiers.

### 11.4 Banned phrases (copy lint)

`native-like` · `native speaker` · `sound like a native` · `near-native` · `pass as` · `accent reduction` · `reduce your accent` · `erase your accent` · `neutral accent` · `standard pronunciation` · `correct pronunciation` · `reduce bias` · `overcome bias` · `be understood in any room` · `first time` (as a guarantee) · `hold the room` · `make them lean in` · `guaranteed` · `never stores` · `stateless` · `anonymous` · `scientifically proven` · `research-backed` (without a grade) · `fix your pronunciation` · `replace a coach` · `AI understands you`

Allowlist: `prosody`, `thought groups`, `focus`, `weak forms`, `linking`, `tone`, `connected speech`, `rehearsal aid`, `one style option`, `designed to`, `aims to`, `may help`, `we have not measured`, `synthetic reference voice`, `reference variety`, `your accent stays yours`.

---

## 12. Launch ethics checklist

### 12.1 Blocking (do not launch until done)

- [ ] **P0-01/P0-02:** Remove the unqualified native-like claim from the hero and the Natural flow tagline; write the ZH at the same strength as the EN; add the qualifier if "native-like" remains anywhere.
- [ ] **P0-03/P0-04:** Remove the stress-timing binary and the "melody, not sounds" exclusivity.
- [ ] **P0-05/P0-06:** Fix the mission headline and the "any room" preset promise.
- [ ] **P0-07/P1-16:** Make the FAQ's "what changes" answer accurate; either fix copy/export to preserve spacing or drop the "not a word moved" guarantee.
- [ ] **P0-08:** Replace "research-backed presets" with the evidence-label version.
- [ ] **P0-09:** Rewrite the demo/sample efficacy claims; label the demo "fictional example".
- [ ] **P0-10:** Remove "I'ma" from hero/demo/default or gate it with a visible register label; fix copy/export; consult AAVE/Black language scholars; user-test for misreading.
- [ ] **P0-11:** Default to Clear & global and structure+focus layers; add the studio boundary line; update the hero card.
- [ ] **P0-12:** Replace "never stores"/"No scripts stored" with accurate server/browser/provider language.
- [ ] **P0-13 (if EU/UK):** Add controller, private deletion/security contact, retention, training, age, international transfers; replace the public-issue deletion channel.
- [ ] **Claims matrix:** All public claims mapped to the ladder; banned-phrase lint in CI or the PR template.
- [ ] **Bias audit plan:** Remove the "often a Mandarin speaker" cue; test names/L1/topics; publish or commit to publishing error rates.
- [ ] **Accessibility pass:** No critical caveat only in `title`; confidence/tone have text alternatives; keyboard/touch works; contrast checked.
- [ ] **Localization parity:** EN/ZH claims reviewed side by side; no stronger ZH claim.
- [ ] **Legal/privacy review:** Privacy page, ToS/AUP, age, provider terms, data processing.
- [ ] **User comprehension test:** Does the qualifier actually change what users think "native-like" means? Does "I'ma" read as "I'm a"? Does the ZH hero read as "become native"?

### 12.2 Launch week

- [ ] Publish a "known limitations" page: no outcome study yet; US/UK-only voice/models; AI can misread; fusion is optional; privacy boundaries.
- [ ] Support channel and incident response for privacy/security reports.
- [ ] Monitor feedback for accent shame, misreading of "I'ma", and confusion about "score" vs "grade".
- [ ] Check analytics/consent: no tracking beyond what is disclosed; no script content in logs.
- [ ] Verify provider retention/training terms; update the privacy page if they change.

### 12.3 Post-launch (first 90 days)

- [ ] Expert gold set (20–30 scripts) for boundary, nucleus, weak form, link; publish precision/recall.
- [ ] Listener pilot: plain vs structure+focus vs full flow; comprehensibility, fluency, confidence, NASA-TLX; pre-register; publish null results.
- [ ] Bias audit: L1/name/gender/topic; compare labels and confidence; publish.
- [ ] AAVE/register review of the fusion and "say" respellings; decide whether to keep, gate, or remove.
- [ ] Localization review with Chinese teachers/learners; check whether "像母语者" still appears anywhere.
- [ ] Quarterly claims review; update the evidence grades and the counter-evidence page.

### 12.4 "Do not launch if…"

- The hero still says "native-like" without a qualifier, or the ZH still says "像母语者一样自然".
- The default is Natural flow with chunks on, and the studio has no boundary line.
- "I'ma" is still in the hero/demo, or is on by default in formal presets without a label.
- The privacy page still says "never stores" or routes deletion through a public issue.
- The research page still calls all four presets "research-backed", or the evidence notes are only in `title` attributes.
- The demo still says "most of us don't have a pronunciation problem" or "almost nothing to do with individual sounds".
- No one has tested whether users understand the qualifier.

---

## 13. Residual uncertainty and what would change this review

- **No outcome study exists.** I cannot say whether the score improves comprehensibility, fluency, or confidence; neither can the team yet. My criticism is of claims that outrun the evidence, not of the product's potential.
- **No user testing.** I did not observe users reading the score, misreading "I'ma", or interpreting "native-like". The recommendations are based on linguistic analysis and the repo's own evidence; they should be tested.
- **No legal advice.** The privacy recommendations are transparency/ethics recommendations, not a GDPR/CCPA compliance opinion. Counsel should review the final text.
- **AAVE consultation is essential.** I am flagging the register/dialect issue as an applied linguist, not as a member of the AAVE community. The team should consult Black language scholars and AAVE speakers before deciding whether any fusion feature survives.
- **Source changed during review.** The fifth counter-evidence card was added while I was auditing; other edits may follow. The review is a snapshot at 04:01–04:04 CST. Re-check the hashes in Appendix A before acting.
- **What would change my mind on "native-like":** a pre-registered study showing that (a) users understand the qualifier, (b) the product can measure the outcome, and (c) the outcome is valued without reinforcing accent hierarchy. Even then, I would prefer "connected flow" because the term "native-like" carries the hierarchy with it.
- **What would change my mind on "I'ma":** evidence that target users read it correctly, do not perceive it as dialect styling, and want it in formal contexts. The current research note provides no such evidence.

---

## Appendix A — snapshot and source map

**Live routes checked:** `/` 200, `/studio` 200, `/research` 200, `/privacy` 200; `/zh` and `/en` 404 (language is a localStorage toggle, not a route).

**Source hashes at 2026-11-29 04:04 CST:**

> Several files changed during the review (copy, research content, demo, normalize, prompt). The quoted strings were re-verified at 04:04; re-check hashes before acting.
```
cbefaad97efeddc5f5d91d41ee720bfa9d10768e  src/lib/copy.ts
c87b187fa7c1c4317de5abdc17472b5e6cedc8c5  src/lib/research-content.ts
7b1be38d060fb2b4feb504cca1450a8fe82bdaf6  src/lib/score/presets.ts
b0ca91128ae8517f2a625398f541d3b95743b078  src/app/privacy/page.tsx
cef013cdf5e0439e2dd83e2c8c30514c6e4dd9ce  src/components/studio/studio-client.tsx
9066fd53fc147d6a4dbe1ed8bc256fc59c750590  src/lib/samples.ts
80810a620b15d821c5140944748f1697070e2333  src/lib/demo.ts
489b50ff92030b5ca201beaf1880259a9a6cf98d  src/lib/score/normalize.ts
b7ecb7607a62ce35f729afb52810462bfe82cb60  src/lib/score/prompt.ts
dfe0f26d32f951965e96a95f3ed7b4a435b714a7  src/lib/ai/mimo.ts
```

**Key source locations:**
- Landing/studio/FAQ copy: `src/lib/copy.ts` (EN/ZH).
- Preset names, taglines, evidence labels: `src/lib/score/presets.ts`.
- Research page content and references: `src/lib/research-content.ts`, `src/app/research/page.tsx`.
- Privacy: `src/app/privacy/page.tsx`.
- Demo/sample scripts: `src/lib/demo.ts`, `src/lib/samples.ts`.
- Clitic fusion: `src/lib/score/normalize.ts` (`NATURAL_FUSIONS`), `src/lib/score/prompt.ts`.
- TTS voice/style: `src/lib/ai/mimo.ts`.
- Default preset/layers: `src/components/studio/studio-client.tsx`, `src/lib/score/layers.ts`.
- Internal research/claims: `research/01-prosody-notation-and-rules.md`, `research/03-social-value-and-market.md`, `research/04-recency-audit.md`.
- Existing evaluation: `docs/evaluation/annotation-eval.md` (structural checks, not expert accuracy).

## Appendix B — evidence notes used in this review

- **Lev-Ari & Keysar 2010:** non-native accents can lower credibility; processing fluency is one mechanism.
- **Maindidze & Randall 2025:** meta-analysis of hiring interviews, k = 41, N = 7,596; standard-accent advantage d = 0.46; not moderated by comprehensibility; predicted by competence/warmth stereotypes. Hiring context, not all listeners.
- **Quamer et al. 2025:** segmental features can have a larger effect on comprehensibility than prosody in their controlled read-speech setup.
- **Wang & Sun 2026:** 1,800 L2-Arctic utterances, six L1s, three audio LLMs, five evidence conditions; 39.6% of judgment units contained internally coherent reasoning for a wrong rating. Not a measure of Spokely's error rate.
- **Fischer et al. 2026:** three studies comparing six notations; stylized "hat" contour and contour + sparse stress performed best; adding stress information increased errors; two-step introduction helped some, not all.
- **Pataca et al. 2023:** prosody/emotion visualization improved emphasis/emotion recognition but reduced readability.
- **Thomson & Derwing 2026:** review of 75 pronunciation studies; most still target native-like; intelligibility principle is mainstream but not universal.
- **Levis 2024; Wang 2023; Xue 2026:** native-speakerism critique and the intelligibility principle, especially in Chinese English teaching.
- **Michel et al. 2025:** TTS performance varies across accents; synthetic voice services can reinforce linguistic privilege and digital exclusion.
- **Greene & Hopkins 2026:** accent-reduction programs criticized as predatory, deficit-framing, and linguistically racialized.
- **Green 2002 (AAVE):** standard descriptive reference for AAVE grammar and orthographic representation; "I'ma" is a future/going-to form, not a neutral contraction of "I'm a".

---

*This review is written for the Spokely team. It is not legal advice. The author did not modify code. Recommended copy is a starting point for a bilingual copy review, not final legal/privacy language.*

---

# Second-round review — commit `3027069`

**Snapshot:** `git show 3027069` for the committed state; live app at `http://localhost:3000` on 29 Nov 2026, 04:24–04:30 CST; EN and ZH. **No code was edited.**

**Important drift warning:** at 04:26–04:30 the working tree was **not clean**. `git status` showed modified `README.md`, `src/app/research/page.tsx`, `src/components/score/score-view.tsx`, `src/app/globals.css`, `src/lib/demo.ts`, `src/lib/research-content.ts`, `src/lib/samples.ts`, `src/lib/score/fallback.ts`, `src/lib/score/lexicon.ts`, `src/lib/score/normalize.ts`, `src/lib/score/prompt.ts`, plus docs and build artifacts. The live app reflects those uncommitted edits (e.g., the live demo says “the hard part is the music”; committed demo says “making them sound like speech”). This section audits **`git show 3027069`**, not the working tree. If the working-tree edits are intended for launch, commit them and re-run the affected checks; if not, discard them before declaring the tree clean.

## R2.1 P0 status, item by item

**Result: 12 of 13 P0s are closed in `3027069`; P0-13 is partially closed and remains conditional.**

| P0 | Status | Evidence in `3027069` | Residual |
|---|---|---|---|
| P0-01 hero native-like | **Closed** | Hero subtitle EN “A natural, connected flow — in your own accent.”; ZH “自然的语流，用你自己的口音。” No `native-like` on `/`. Live EN/ZH confirmed. | P2: H1 still “Give your script a score.”; notes still “No accent erasure”. |
| P0-02 ZH natural tagline | **Closed** | `natural.short` / `shortZh`: “Sound like speech, not a recital — a style choice, not a clarity requirement.” / “像说话一样自然，而不是朗诵——这是风格选择，不是清晰度的必要条件。” | None. |
| P0-03 stress-timing binary | **Closed** | Gap fact: “English rhythm is built from stress and vowel reduction” / “英语节奏靠重音和元音弱化撑起来”. No stress-timed/syllable-timed text remains in `src/`. | None. |
| P0-04 “melody, not sounds” | **Closed** | “The melody and the individual sounds both matter — prosody is one channel, the one this page can mark.” / ZH equivalent. | None. |
| P0-05 mission headline | **Closed** | “Accent should not cost you credibility — but it often does.” / “口音不该成为可信度的代价——但它常常是。” | P1: “We can make the signal clearer” remains a mild efficacy claim; see R2-04. |
| P0-06 Clear “any room” | **Closed** | “Clearer grouping, fewer reductions — for global rooms.” / “更清晰的意群、更少的弱读——面向国际场合。” | None. |
| P0-07 FAQ “only spacing changes” | **Closed** | FAQ now says every token is preserved; display layers change how words look (`I'm a → I'm‿a`); layers can be turned off; copy/export preserve original spacing. `scoreToText` now spaces every token; `copyOriginal` copies the scored script fallback; JSON `script` is the original. | P2: “never edited” is still strong given display layers; the explanation now makes it defensible. |
| P0-08 “all four research-backed” | **Closed** | Pricing: “Four presets with visible evidence labels — two evidence-informed, two experimental” / “四个预设，每个都标出证据等级——两个有相邻证据，两个是实验性设计”. | P1: landing lacks a visible legend; see R2-02. |
| P0-09 demo/sample efficacy | **Closed** for the product-efficacy claims | Demo/sample text removed “sound more confident”, “pronunciation problem / rhythm problem”, “impossible to miss”, “almost nothing to do with individual sounds”. Demo note: “A fictional example… not a customer story.” / ZH. | P1: samples are not labelled fictional and the conference sample still stages a fabricated study; see R2-06. |
| P0-10 “I'ma” | **Closed** | Neutral join arc + small `a`; no `I'ma` in user-facing copy/demo; default `clear` means no join in the studio demo; `copyOriginal` verbatim; JSON original; prompt says the tie is a visual cue, not a spelling. Live Natural selection showed a join arc, tooltip “read as one unit: ‘I'm a’”, no `I'ma`. | P2: internal `NATURAL_FUSIONS` still contains `i'ma` / `it'sa`; harmless today, but rename/remove to prevent a regression. |
| P0-11 default + boundary | **Closed** | `studio-client.tsx`: `useState<PresetId>("clear")`, `layersForPreset("clear")`; `api/annotate`: `preset = "clear"`; visible `studio.boundary`; hero card “Style example · Natural flow” (not framed as default). Live selected “Clear & global”. | None. |
| P0-12 “never stores”/“No scripts stored” | **Closed** | Footer “No server-side script database”; studio latency “your script stays in this browser until you choose to score it”; privacy “does not write scripts to a server-side database”; privacy notice near score says the script is sent to DeepSeek. | P2: “until you choose to score it” could imply the localStorage copy disappears after scoring; it does not. See R2-09. |
| P0-13 privacy governance | **Partial** | Public-issue deletion replaced with GitHub private security advisory; age 16+; cross-border processing; providers’ retention/training terms; audio cache and browser 24h cache disclosed. | **P0 if EU/UK launch; otherwise P1.** Still missing: controller/legal entity, private privacy contact (privacy questions currently route to security advisory), lawful basis, data-subject rights, retention period for IP counters, provider deletion path. See R2-05. |

**No original P0 other than P0-13 remains open in `3027069`.** The remaining release blockers are now mostly P1-level claims and disclosures, plus the conditional privacy gap.

## R2.2 Remaining release-blocking items

1. **P0-13, conditional.** If the hosted beta is available to EU/UK users (or handles employment/health-adjacent scripts), the privacy page still needs a controller identity, a private privacy contact, lawful basis, rights, and a retention period. The current “privacy questions” CTA points to a **security advisory**, which is not a privacy channel. Treat this as P0 until counsel confirms the launch jurisdictions; otherwise P1.
2. **P1-R2-01 — research page still omits Michel 2025 and Greene & Hopkins 2026 from the counter-evidence.** They are in `REFERENCES` but not in the counter cards or the page body in `3027069`. The lead says this is not yet done; the live working tree has two uncommitted paragraphs, not cards. This is not a product P0 because the hero no longer makes the native-like claim and the voice is disclosed, but it is the remaining “marketing disguised as science” gap on the page that licenses the product. Fix before launch: add two cards (or a clearly labelled “further limits” box), update the stat, and add the missing references.
3. **P1-R2-02 — landing evidence labels have no legend.** Preset cards show “Evidence B/C/D” with the caveat only in a `title` attribute; the studio has a legend, the landing page does not. The studio legend itself defines “C = style layer”, which is a function, not an evidence grade. Fix the legend and put it on `/` too.
4. **P1-R2-03 — FAQ still claims “so your meaning is easier to follow.”** This is the clearest remaining efficacy claim. Rewrite as design intent/open question (exact copy below).
5. **P1-R2-04 — mission principle still says “Leave the accent alone” / “不碰你的口音”.** The body now says “We mark one accent model's prosody as a style choice, not a neutral standard”, which is better, but the title still asserts a boundary the product crosses: prosody is part of accent, and some cues are accent-specific. Retitle and qualify (exact copy below).
6. **P1-R2-05 — TTS per-preset conflict.** The reference voice is fixed to “Warm, confident American English… let weak forms reduce” (`mimo.ts`) regardless of preset. For Clear & global, which promises fewer reductions, the audio can contradict the score. Either pass a per-preset style or label the audio “Natural-flow reference only” when the preset is not Natural.
7. **P1-R2-06 — samples are not labelled fictional.** The conference-talk sample still says “Our lab spent three years listening. We recorded four hundred presentations…”, a fabricated study. It also asks why some non-native speakers “sound completely convincing… while others, with better grammar, get interrupted?” — a rhetorical claim that accent outweighs grammar. Label all samples “Fictional example” or replace the research topic.
8. **P1-R2-07 — US/UK-only “accent model.”** The studio still says “Accent model” / “口音模型” and “US / UK annotation models”; the FAQ calls ELF/Outer Circle models “future work.” Rename to “Reference variety” and add “these are two reference varieties, not a correctness setting” (exact copy below).
9. **P1-R2-08 — model-bias audit still absent.** The prompt now removes “often a Mandarin speaker” and adds “do not infer L1, nationality, ethnicity, gender, or identity” (good), but no name/L1/topic audit is described or published. Add the audit; otherwise the open question on the research page is unanswered.
10. **P1-R2-09 — privacy precision.** ZH title still “没有账号，没有数据库” (EN fixed to “no server-side script database”); “audio cache keyed by text” is actually keyed by a SHA-256 hash; “there is no server-side script record to delete” ignores the in-memory audio cache and provider copies; “privacy questions” routes to security advisory. Fix the ZH title, the cache description, and add a private privacy contact/deletion path.
11. **P1-R2-10 — accessibility still hover-first.** `onboardingBody` now explains `?` and mobile wrapping (good), but `legend.hover` still says “Hover a mark for detail”; the confidence `?` still has only a `title`; landing evidence notes are `title`-only. Make them select/expand and add `aria-label`s.
12. **P1-R2-11 — Research page wording residuals.** Counter 02 “We can make the signal easier to process”; Counter 04 “unless it was sparse and introduced in stages”; Counter 05 “A 2026 survey… promotes”; Summary 2 “Weak forms, linking, and tone are style layers, not clarity requirements (Jenkins; Munro & Derwing)”; evidenceIntro “the load-bearing evidence”. These are the same accuracy issues from round one; see R2.3.

## R2.3 Exact residual copy changes

### R2-01 — Research Counter 02

**Quote:** “We can make the signal easier to process; we cannot fix the listener.” / “我们能降低沟通成本，不能修好听者。”  
**Why:** Still an efficacy claim; the meta-analysis says bias is not moderated by comprehensibility, not that this product makes processing easier.  
**Replacement EN:** “We aim to make the signal easier to process; we cannot fix the listener.”  
**Replacement ZH:** “我们希望让信号更容易加工；我们修不好听者。”

### R2-02 — Research Counter 04

**Quote:** “Fischer et al. found extra stress information could increase errors unless it was sparse and introduced in stages.”  
**Why:** Fischer found adding stress information to a contour increased errors; sparse marks worked better; two-step introduction helped some learners but was not universally preferred. The current wording makes staged introduction a necessary condition and conflates Fischer with Pataca’s readability finding.  
**Replacement EN:** “Fischer et al. found that adding stress information to a contour increased errors; sparse stress marks worked better. A two-step introduction helped some learners but was not universally preferred. Pataca et al. found a readability cost for richer prosody visualization.”  
**Replacement ZH:** “Fischer et al. 发现把重音信息塞进轮廓会增加错误；稀疏的重音点效果更好。分两步呈现对部分学习者有帮助，但并非人人喜欢。Pataca et al. 发现更丰富的韵律可视化会带来可读性代价。”

### R2-03 — Research Counter 05

**Quote:** “A 2026 survey of 75 studies found most pronunciation research still promotes native-like targets…”  
**Why:** It is a review/chapter, not a survey; “promotes” is stronger than the note’s “仍以 native-like 为目标” (“still targets”). The source is in the citation but not in `REFERENCES`.  
**Replacement EN:** “A 2026 review of 75 studies found most pronunciation research still targets native-like, while intelligibility research argues against it. We use native-like flow only as a labelled style option, not a promise of accent change.”  
**Replacement ZH:** “2026 年一项覆盖 75 项研究的综述发现，多数发音研究仍以 native-like 为目标，而可理解度研究反对把它当成学习目标。我们只把 native-like flow 当作有标签的风格选项，不承诺换口音。”  
Add Thomson & Derwing 2026 to `REFERENCES`.

### R2-04 — FAQ “Is this accent reduction?”

**Quote:** “No. We do not score your accent or ask you to erase it. We make the prosody of your script explicit so your meaning is easier to follow.” / “不是。我们不给你的口音打分，也不要求你抹掉它。我们把稿子的韵律写清楚，让意思更容易被跟上。”  
**Why:** “so your meaning is easier to follow” is an untested efficacy claim.  
**Replacement EN:** “No. We do not score your accent or ask you to erase it. We mark the prosody of your script so you can rehearse one reading. Whether that makes your meaning easier to follow is an open question we are testing.”  
**Replacement ZH:** “不是。我们不给你的口音打分，也不要求你抹掉它。我们把稿子的韵律标出来，方便你排练一种读法。它是否能让意思更容易被跟上，是我们还在验证的问题。”

### R2-05 — Mission principle “Leave the accent alone”

**Quote:** title “Leave the accent alone.”; body “We do not score your accent, grade your worth, or promise a native identity. We mark one accent model's prosody as a style choice, not a neutral standard.”  
**Why:** Prosody is part of accent; “leave the accent alone” is conceptually false even with the body qualifier. “One accent model's prosody” is also awkward and sounds like the model is being imposed.  
**Replacement EN:** title “Don't grade the accent.”; body “We do not score or grade your accent. Prosody is part of accent, so some cues are accent-specific; you choose whether to use them. We mark one reference variety, not a neutral standard.”  
**Replacement ZH:** title “不给口音打分。”; body “我们不给你的口音打分。韵律是口音的一部分，所以有些提示与特定口音相关；用不用由你决定。我们标的是某一种参考口音，不是中立标准。”

### R2-06 — Rehearse bullet “natural reference voice”

**Quote:** “Hear any line in a natural reference voice” / “听任意一行的自然示范音”.  
**Why:** It contradicts the new studio voiceNote (“synthetic General American voice, not a target accent”). “Natural” is ambiguous between natural-sounding and native-like.  
**Replacement EN:** “Hear any line in a synthetic reference voice.”  
**Replacement ZH:** “听任意一行的合成示范音。”

### R2-07 — US/UK “accent model”

**Quotes:** “US / UK annotation models” / “US / UK 两套标注模型”; “Accent model” / “口音模型”; “Accent model — shapes weak forms and linking.”  
**Why:** The binary presents two native, prestige-leaning varieties as the legitimate options; “accent model” sounds like the product is modeling the user’s accent.  
**Replacement EN:** “US / UK reference varieties”; control label “Reference variety”; hint “Chooses which weak-form and linking conventions to mark — not a correctness setting.” FAQ: “These are two reference varieties, not a standard; ELF and Outer Circle varieties are not available yet.”  
**Replacement ZH:** “US / UK 两套参考口音”；控件“参考口音”；提示“决定标注哪一套弱读与连读习惯——不是正确性设置。” FAQ：“这是两种参考口音，不是标准；ELF 与 Outer Circle 变体暂未提供。”

### R2-08 — TTS per-preset conflict

**Quote (internal):** “Warm, confident American English speaker in their late twenties… Do not over-articulate; let weak forms reduce.” (`src/lib/ai/mimo.ts`)  
**Why:** Fixed style regardless of preset; Clear & global promises fewer reductions, so the reference audio can contradict the score.  
**Replacement (product):** Either pass a per-preset `style` (Clear: fewer reductions, slower; Executive: formal; Story: wider range) or label the audio “Natural-flow reference only” when the preset is not Natural. The visible voiceNote already says synthetic; add “this reading follows the Natural-flow style” when applicable.  
**ZH:** “示范音按 Natural flow 的风格生成；Clear / Executive 的提示可能更少弱读。” If per-preset is not implemented, do not imply the audio demonstrates the selected preset.

### R2-09 — Privacy governance and precision

**Current:** Public-issue deletion fixed (private security advisory); age 16+; cross-border; provider terms; audio cache; browser 24h cache.  
**Remaining exact additions:**
- EN: “Spokely is run by [legal entity], [address]. For privacy requests, use [private form/email]. Please do not post personal data in a public issue. For security reports, use the private security advisory.”
- EN: “You can request access or deletion via [contact]. If you are in the EU/UK, you also have the right to complain to your data protection authority.”
- EN: “We keep no script database. In-memory rate-limit counters and the audio cache last until the server instance restarts; they are not written to disk. Provider copies are governed by the providers’ terms; we will forward deletion requests where we can.”
- ZH equivalents with the same placeholders.
- Change ZH title “没有账号，没有数据库” → “没有账号，没有服务器端稿件数据库”.
- Change “audio cache keyed by text” → “audio cache keyed by a hash of the line text”.
- Change “there is no server-side script record to delete” → “we keep no script database; the in-memory audio cache and provider copies are separate, and we will explain what we can and cannot delete.”
- Change “privacy questions” CTA from the security advisory to a private privacy contact (or add a second link).

### R2-10 — Samples: label fictional, or change the conference topic

**Quote:** “Our lab spent three years listening. We recorded four hundred presentations…” (`src/lib/samples.ts`, conference talk)  
**Why:** A fabricated study in an unlabelled sample can be read as Spokely’s research, especially on a site with a research page.  
**Replacement:** Add a visible “Fictional example — not a research finding” note to every sample chip/panel (or at least the conference sample), or replace the topic with a non-research story. Do not use “our lab” for a fictional study.  
**EN note:** “Fictional example — not a customer story or a research finding.”  
**ZH note:** “虚构示例——不是客户案例，也不是研究结论。”

### R2-11 — Evidence legend

**Current:** Studio legend “Evidence: B = adjacent controlled evidence · C = style layer · D = design hypothesis.” Landing cards show B/C/D with only a `title` caveat.  
**Why:** C is a function, not an evidence level; the landing page has no legend; `title` is not accessible on touch/keyboard.  
**Replacement EN:** “B = adjacent controlled evidence · C = theoretical/linguistic basis (style layer, not directly tested) · D = design hypothesis, not yet tested.”  
**Replacement ZH:** “B = 相邻的对照证据 · C = 语言学/理论基础（风格层，未直接检验） · D = 设计假设，尚未检验。”  
Place the same legend under the landing preset grid, not only in the studio.

## R2.4 Requested spot checks

| Check | Result in `3027069` | Notes |
|---|---|---|
| New hero | **Pass** | EN/ZH no native-like; live confirmed. H1 “Give your script a score” remains ambiguous between musical score and grade (P2). |
| Clear default | **Pass** | Studio initial state `clear`; API fallback `clear`; default layers `DEFAULT_LAYERS`; live selected “Clear & global”. |
| Demo no efficacy claims | **Pass for product efficacy** | “Most of us can write the words. The hard part is making them sound like speech… We're not here to erase your accent; we're here to shape the line.” No “sound more confident”, “impossible to miss”, “rhythm problem”, “almost nothing to do with sounds”. Demo labelled fictional. Samples residual R2-10. |
| Join arc | **Pass** | Neutral arc + small `a`; tooltip “read as one unit: ‘I'm a’”; no `I'ma`; copy original/JSON preserve spacing. Internal whitelist residual P2. |
| Privacy | **P0-12 pass; P0-13 partial** | Public issue fixed; age/cross-border/provider terms/cache disclosed. Missing controller, private privacy contact, rights, retention. ZH title overbroad. |
| Research Michel/Greene | **Not in commit** | References only; no counter cards/page body. Live working tree has two uncommitted paragraphs, not cards. Add cards + stat + reference. |
| Both locales | **Pass on hero/default/join** | ZH no “像母语者”; Clear default; join tip `I'm‿a`; no `I'ma`. ZH privacy title remains overbroad (R2-09). |
| Evidence labels | **Partial** | Studio legend exists; landing lacks legend; C definition is not an evidence grade. |
| Copy/export | **Pass (source)** | `scoreToText` spaces every token; `copyOriginal` verbatim; JSON `script` original. Live copy buttons require a score; source-verified. |

## R2.5 New claim regressions / drift to watch

1. **“C = style layer” in the studio legend** is a new definition that conflates evidence level with function. It makes C look like a grade when it is a category. Fix the legend (R2-11).
2. **“We mark one accent model's prosody as a style choice, not a neutral standard”** is honest in intent but uses “accent model” and “prosody” as if the model were imposed. Use “reference variety” and “some cues are accent-specific” (R2-05).
3. **“Your script stays in this browser until you choose to score it”** is true before scoring, but the localStorage copy also remains after scoring until cleared. Change to “stays in this browser until you clear it; scoring sends a copy to DeepSeek” / “在浏览器里保留到你清空；打谱时会发送一份给 DeepSeek”.
4. **“Natural reference voice”** contradicts “synthetic General American voice” in the studio. Pick one: synthetic, one reading (R2-06).
5. **“Privacy questions”** currently points to a security advisory. Add a private privacy contact; do not route privacy requests through a security channel (R2-09).
6. **“Four presets with visible evidence labels”** is true on the cards, but the legend is not visible on the landing page. Either add it or change “visible” to “labelled” (R2-11).
7. **“ELF and Outer Circle accent models are future work”** is a roadmap claim; make sure there is a roadmap item and a date, or say “not available yet” instead of “future work” (P2).
8. **The working tree is ahead of the commit.** The live demo’s “the hard part is the music” and the live research page’s Michel/Greene paragraphs are not in `3027069`. If those changes are intended, commit them; if not, discard them. Do not evaluate the launch against a moving tree.

## R2.6 Recommended closure order

1. Commit or discard the working-tree edits; re-run the affected checks against a single commit.
2. Add Michel 2025 and Greene & Hopkins 2026 to the research page (two cards or a labelled “further limits” box), update the stat, and add the missing references.
3. Fix R2-04 (FAQ efficacy), R2-05 (mission title), R2-07 (US/UK reference varieties), R2-08 (TTS per-preset), R2-09 (privacy controller/contact/ZH title), R2-10 (sample fictional label), R2-11 (landing legend).
4. Add the private privacy contact and controller identity. If EU/UK is in scope, treat this as P0 and get counsel review before launch.
5. Add the bias audit (name/L1/topic) and publish the result or “not yet measured.”
6. Replace “Hover” with “Select” and add `aria-label`s for the confidence `?` and any remaining title-only evidence.
7. Re-check the copy with the claims policy in §11: no `native-like` in public copy, no “any room”, no “easier to follow” without “designed to/open question”, no “never stores”, no “neutral accent.”

**Second-round bottom line:** the P0 surgery worked. The hero, Clear default, join arc, demo, and privacy P0-12 are materially fixed; 12 of 13 P0s are closed. The only original P0 still conditional is P0-13 (EU/UK privacy governance). The remaining launch risks are P1-level: research page omissions, the FAQ’s last efficacy claim, the mission title, the US/UK-only reference frame, the TTS per-preset mismatch, sample labelling, landing evidence legend, and accessibility. None of these require re-architecting the product; they require a disciplined copy/research/privacy pass.


---

# Third-round final spot check — `ee80602`

**Snapshot:** clean tree at `ee80602` (`git status --porcelain` empty), live check against the dedicated `ee80602` build on `http://localhost:3002` and the main app on `:3000`; EN and ZH. No code edits.

**Result: no remaining unconditional P0.** The privacy item that was P0-13 is now a P1/legal-review item (EU/UK only). Two P1s remain that I would treat as launch-blocking: one accessibility regression in the score view, and the research page's remaining factual overclaims/missing references.

## T3.1 P0 status

| P0 | Final status | Evidence in `ee80602` |
|---|---|---|
| P0-01 hero native-like | **Closed** | Hero EN/ZH: “A natural, connected flow — in your own accent.” / “自然的语流，用你自己的口音。” Live no `native-like` / `像母语者` on `/`. |
| P0-02 Natural tagline | **Closed** | “Sound like speech, not a recital — a style choice, not a clarity requirement.” / “像说话一样自然，而不是朗诵——这是风格选择，不是清晰度的必要条件。” |
| P0-03 stress-timing | **Closed** | Gap fact “English rhythm is built from stress and vowel reduction”; no stress-timed/syllable-timed text. |
| P0-04 melody exclusivity | **Closed** | “The melody and the individual sounds both matter — prosody is one channel, the one this page can mark.” |
| P0-05 mission headline | **Closed** | “Accent should not cost you credibility — but it often does.” |
| P0-06 Clear “any room” | **Closed** | “Clearer grouping, fewer reductions — for global rooms.” |
| P0-07 FAQ words | **Closed** | FAQ explains display layers, `I'm a → I'm‿a`, off switches, and original-spacing copy/export; `scoreToText` spaces every token; `copyOriginal` verbatim; JSON original. |
| P0-08 “research-backed” | **Closed** | “Four presets with visible evidence labels — two evidence-informed, two experimental”; legend now on landing + studio. |
| P0-09 demo efficacy | **Closed** | Demo/sample old claims removed; demo labelled fictional; sample note “Fictional examples — not customer stories or research findings”; conference sample now “A team I worked with”. |
| P0-10 “I'ma” | **Closed** | Neutral join arc + small `a`; no user-facing `I'ma`; default Clear has no join; Natural shows arc with tooltip “read as one unit: ‘I'm a’”; copy/export preserve spacing. |
| P0-11 default + boundary | **Closed** | `useState<PresetId>("clear")`, `layersForPreset("clear")`, API fallback `clear`; visible studio boundary; live EN/ZH default “Clear & global” / “清晰全球”. |
| P0-12 “never stores” | **Closed** | “No server-side script database”; latency says script stays in browser until scored; privacy notice at the score button; privacy page explains providers, cache, browser cache. |
| P0-13 privacy governance | **Downgraded to P1/legal (EU/UK only)** | Controller, private contact route, rights, age, cross-border, cache, ZH title all added. Still no lawful basis and no explicit retention period; “privacy” requests go through the security advisory. If EU/UK is in scope, treat as a blocking legal P1 until counsel signs off. |

## T3.2 Remaining P1s that I would block launch on

### T3-01 — Score view accessibility regression: every weak token is a tab stop

**Evidence in `ee80602`:** `score-view.tsx` sets `tabIndex={isNucleus || isAnchor || token.stress === 0 || token.link || token.join ? 0 : undefined}` and builds an `aria-label` from the same condition, regardless of which layers are active.

**Live measurement:** the six-group demo on `/studio` has **32 `tabindex="0"` elements, all 32 on `.score-token`**. A 1,000-word script will have hundreds. The default Clear preset has `weak`, `chunks`, and `links` off, yet the screen reader still announces “Weak form” / “Linking” / “Chunk” for words that are not visually marked (live examples: “I'm: Weak form”, “and: Weak form · Linking”, “a: Weak form · Chunk”).

**Why it blocks:** keyboard users must tab through every function word to reach the controls; screen-reader users hear cues that are not on the page. This is a regression introduced by the aria-label fix, and it affects the core reading surface.

**Fix (no code edits here, just direction):** gate `tabIndex` and the aria label by active layers (`layers.focus`, `layers.weak`, `layers.chunks`, `layers.links`); do not make every weak token focusable. Use one focusable “details” affordance per line, or `aria-describedby` on the line, and keep token-level labels only for visible marks. Add the tone value (fall/rise) to the label when tone is visible; currently it says “Tone” without the contour name.

### T3-02 — Research page still has factual overclaims and four missing references

**Evidence in `ee80602`:** the Michel/Greene “Two further limits” box is added (good), but the older accuracy issues are unchanged:

- Summary 2: “Weak forms, linking, and tone are style layers, not clarity requirements (Jenkins; Munro & Derwing).” Overstated; Jenkins’ LFC includes nuclear stress, tone can carry meaning (the page’s own card 02 says so), and “Jenkins” has no reference entry.
- Counter 02: “We can make the signal easier to process; we cannot fix the listener.” Still an efficacy claim; the meta-analysis does not show this product makes processing easier.
- Counter 04: “Fischer et al. found extra stress information could increase errors unless it was sparse and introduced in stages.” Overstates the “stages” condition and conflates Fischer with Pataca’s readability finding.
- Counter 05: “A 2026 survey of 75 studies found most pronunciation research still promotes native-like targets…” It is a review/chapter, not a survey; “promotes” is stronger than the note’s “targets”.
- `REFERENCES` omits four works cited on the page: **Jenkins** (summary 2), **Sweller 1988** (science card 06), **LeVasseur et al. 2007** (chunking card), **Thomson & Derwing 2026** (counter 05).

**Why it blocks:** this is the page that licenses the product’s “grounded” posture. Overclaims and missing citations on it are exactly the “marketing disguised as science” risk the review was set up to catch. I would either fix these before launch or remove the research page from the launch navigation until fixed.

**Exact replacements:** use R2-01–R2-05 in the second-round section above; they are still valid. Add the four references. For Counter 05, say “A 2026 review of 75 studies found most pronunciation research still targets native-like…” and add Thomson & Derwing 2026.

### T3-03 — Privacy legal basis/retention (conditional, EU/UK)

**Evidence:** `privacy/page.tsx` now has “Who is responsible” (Romain Chen), “Your rights”, age 16+, cross-border, cache, and the ZH title fix. It still has no lawful basis and no explicit retention period for IP counters / in-memory cache; privacy requests route through GitHub’s private **security** advisory marked “privacy”. That is a private route, but not a privacy-specific contact.

**Status:** no ethics P0; a legal P1. If the launch includes EU/UK users, block until counsel confirms lawful basis, retention, and the contact route. If the launch is US-only/invite-only, it can ship with a P1 follow-up.

## T3.3 Requested spot checks — all pass

| Check | Result |
|---|---|
| New hero | Pass. EN/ZH no native-like claim; live confirmed. H1 “Give your script a score” remains a P2 ambiguity (musical score vs grade). |
| Clear default | Pass. Fresh EN and ZH studio both show “Clear & global” / “清晰全球”; API fallback clear; default layers structure+focus. |
| Demo / no efficacy claims | Pass. “Most of us can write the words. The hard part is the music… We're not here to erase your accent; we're here to shape the line.” No “sound more confident”, “impossible to miss”, “rhythm problem”, “almost nothing to do with individual sounds”. Demo labelled fictional. |
| Join arc | Pass. No `I'ma`; Natural shows a neutral arc + small `a`; tooltip “read as one unit: ‘I'm a’”; copy original/JSON preserve spacing. |
| Privacy | Pass on P0-12; P0-13 downgraded to P1/legal. Controller, rights, age, cross-border, cache, ZH title added. No public-issue deletion. |
| Research Michel/Greene | Pass as a labelled “Two further limits” box; missing citations/overclaims remain (T3-02). |
| Evidence legend | Pass. Landing now shows the B/C/D legend; studio legend defines C as theoretical/linguistic basis, not “style layer”. |
| Confidence marks | Pass on aria-label; new tab-stop/aria-visibility regression (T3-01). |
| Both locales | Pass on hero/default/join/privacy title. ZH “自然示范音” remains P2 (synthetic note says otherwise). |

## T3.4 Remaining P2s (not launch-blocking)

- `rehearse.bullets[1]`: “Hear any line in a natural reference voice” / “听任意一行的自然示范音” — contradicts “synthetic General American voice”; use “synthetic reference voice” / “合成示范音”.
- “A heavy accent” / “重口音” — use “a strong accent” / “口音较重”.
- “A relative that nearly disappears” — “a relative pronoun nearly disappears”.
- “Thought groups are breathing instructions” — “breathing guides”; add “adjust to your breath” in onboarding.
- “No accent erasure” — “We don't erase accents” / “不抹掉口音”.
- “Not vibes. Phonetics.” — “The evidence, and its limits.”
- H1 “Give your script a score.” — consider “Give your script a rhythm.” or define score as musical at first use.
- “US/UK prompt variants, not two different phonetic models” — the prompts do encode different phonetic conventions (flapping, yod); say “not two separate acoustic models” to avoid a new technical overclaim.
- “audio cache keyed by text” — actually keyed by a SHA-256 hash; say “keyed by a hash of the line text”.
- `research` still says “native-like flow” in Counter 05; it is a critical discussion, not a product claim, but “Natural flow” would be clearer.
- Model-bias audit still absent; the prompt now forbids inferring L1/name/ethnicity/gender (good), but no audit is published. Add it post-launch or state “not yet measured”.

## T3.5 Final recommendation

**No remaining P0.** The P0 surgery is genuinely done: hero, Clear default, join arc, demo, FAQ, evidence labels, privacy P0-12, and both locales pass.

**Block on T3-01 and T3-02.** The accessibility regression is concrete and measurable (32 tab stops in a six-group demo; hidden cues announced). The research page still overclaims and omits four cited references. Both are fixable without product redesign.

**T3-03 is conditional.** Get counsel review before an EU/UK launch; otherwise it is a P1 follow-up. Everything else is P2 polish.

