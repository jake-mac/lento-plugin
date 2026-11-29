---
name: lento-typesetting
description: Use when text for a Lento print needs its house style checked or fixed — proofreading or copyediting before printing, "make this read well on paper", sentence case vs title case, numbers, dates and times, dashes and quotes, Chicago style, or the right tone for a kind of print (a recipe step, a shopping-list item, a to-do, a lesson, a form, a stack cover). Also read by the other Lento skills before they print text Claude wrote. Not for building a layout (lento-layout) or for what a document contains (the content skills).
---

# Lento house style and typesetting

Lento sets words by *The Chicago Manual of Style* with a few house rules for a 48-character
thermal line read in a shop aisle. Apply this to **every piece of text you write for a
print**: titles, headings, list items and notes, recipe steps, lesson prose, a stack's cover
description, form wording. Then run the checker. Never rewrite the user's own words beyond
typography unless they ask.

## What the printer does for you (don't fight it)

The print kernel fixes these itself, so write plainly and let it:

- **Curly quotes and apostrophes, a real ellipsis, and Chicago's closed em dash** for
  " - " or " -- " between words ("milk—the big one"; the line may break after it). Type
  straight quotes, three dots and " - "; they print right.
- **A range's en dash before a unit or a time** ("2-3 cups" prints "2–3 cups", "9-11 a.m."
  prints "9–11 a.m.") and after "pages", "serves" and the like.
- **A number and its unit never split** across lines ("5 mm", "2 cups").
- **A line Lento shortens to fit** ends at a word with a space before the ellipsis.
- **No runts** (a lone short word on a paragraph's last line), **no widows**, and headings
  stay with what follows.

Don't insert special characters to force any of these.

## What you must get right

**Capitals: sentence case everywhere.** Titles, headings, labels: capitalize only the first
word and proper nouns. "Costco staples", "Dairy & eggs", "Order online". Never Title Case,
never ALL CAPS for emphasis. A brand's own capitals stay ("IKEA", "iPhone").

**Numbers.**
- Numerals for anything acted on or measured: quantities, measures, sizes, prices, times,
  dates, counts on a list. "2 cups", "size 6", "4 eggs", "$12".
- In running prose, spell out zero to nine, numerals from 10: "three stores, 12 items".
- Never start a sentence with a numeral; recast it.

**Units, dates, times.**
- "5 mm", "350 °F", "2 lb", "20%" (no period, no plural s on abbreviated units).
- Dates: "November 28, 2026" in prose, "Nov 28" or "Fri, Nov 28" on a slip. No ordinals
  ("Nov 28", not "Nov 28th").
- Times: "7:30 a.m.", "7 a.m." (drop ":00"), "noon", "midnight". Not "7:30AM" or "7.30pm".
- Ranges: an en dash, no spaces: "pages 2–3", "9–11 a.m.". The printer sets it only
  before a unit or time; for any other range ("Nov 28–30", "ages 6–8 years" is fine),
  type the en dash (–) yourself, and never put one in a phone number or a part number.

**Punctuation.**
- Serial comma: "milk, eggs, and butter".
- A dash between words is a closed em dash ("milk—the big one"); type " - " and the printer sets it.
- No exclamation marks, no double spaces.
- List items take no end period unless they are full sentences.

## Tone by content type

The voice is always plain, specific and calm. It bends with what the print is for:

| Content | Write it as | Example |
| --- | --- | --- |
| Shopping list item | A noun phrase; brand and size in the note | "Butter" + note "Kerrygold or Kirkland unsalted" |
| To-do, chores, packing | Verb first, one action per item | "Call the plumber" |
| Recipe step | Imperative, one action per step | "Melt the butter over low heat." |
| Stack cover description | Second person, one or two sentences of purpose | "Cross out what we have, then shop for the rest." |
| Lesson | Explanatory, sourced, one idea per paragraph | (see `lento-lesson` for citations) |
| Form | Formal and exact, no contractions | "I give permission for my child to attend." |
| Calendar line | Time first, then the thing | "7:30 a.m. Swim" |
| A note the user wrote | Their words; fix only typography | (as written) |

## Check before printing

```bash
node check-style.mjs draft.md        # or: echo "text" | node check-style.mjs -
```

It reads Markdown or plain text and lists house-style advice: Title Case or ALL CAPS
headings, a sentence starting with a numeral, spelled-out quantities on list items,
`7:30pm`-style times, ordinal dates, exclamation marks, missing serial commas. **It always
exits 0 on advice**: warnings are hints, not refusals. Fix what is clearly wrong; leave a
proper noun or a quoted title alone. Exit 2 means it couldn't read the input.
