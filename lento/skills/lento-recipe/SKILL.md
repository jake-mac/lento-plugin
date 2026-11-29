---
name: lento-recipe
description: Use when someone asks the Lento to save, recall, scale, edit, or print a recipe, or to add a cook's note to one — anything routed to print_recipe, save_recipe, update_recipe, delete_recipe, add_cook_note, delete_cook_note, or a lento_search / lento_get with kind recipe. Shopping lists, including one made from a recipe, belong to lento-shopping; a week of dinners (a meal plan) belongs to lento-meals.
---

# Recipes for the Lento

**House style.** Text you write for a print (titles, items, steps, notes, descriptions) follows the `lento-typesetting` skill: sentence case, numerals for quantities, times as "7:30 a.m.", and the tone for this kind of print. Run its `check-style.mjs` on your draft before printing.


## 1. The `Recipe` shape

```
{
  title: string,
  source?: string,
  yield?: string,
  servings?: number,
  times?: { prep?: string, cook?: string, total?: string },
  ingredients: [{
    item: string,
    quantity?: number,
    unit?: string,          // "cup", "tbsp", "stick", "lb", ... — see valid units below
    brand?: string,
    note?: string,           // "melted", "room temp"
    group?: string,          // subheading, e.g. "For the crust"
    section?: string,        // grocery-store section, for when this becomes a shopping list item
    optional?: boolean,
    reserve?: { quantity?: number, unit?: string, label: string },
  }],
  steps: string[],
  notes?: string[],
  photo?: { src: string, crop?: object, turn?: number, printSrc?: string },
}
```

**`photo` is an optional hero photo, printed small under the title.** Its `src` must be an uploaded image URL from `upload_image` (any other URL is refused at print time), and add one only when the user gives you a picture for it. Crop and turn are done in the web editor, which sets `crop`, `turn` and `printSrc`; when you `update_recipe`, copy `photo` exactly as `lento_get` returned it unless the user asked to change the photo.

**`steps` are auto-numbered by the printer. Never write "1. Preheat the oven" yourself** — pass the plain step text and the card prints each step's number inside its own tick box. A hand-numbered step becomes double-numbered on paper. Every ingredient gets a tick box too, and the card capitalizes the first letter of each ingredient, group and step, but write them in sentence case anyway ("Unbaked pie crust", "Whisk the eggs") so the saved recipe reads right on the website.

Valid `unit` values: `tsp`, `tbsp`, `floz`, `cup`, `pint`, `quart`, `gallon`, `ml`, `l` (volume); `oz`, `lb`, `g`, `kg` (mass); `whole`, `clove`, `stick`, `can`, `box`, `bunch`, `pkg`, `slice` (count); `pinch`, `dash` (informal). Omit `quantity`/`unit` entirely for a to-taste ingredient like salt.

The validator is exact about both fields, so translate a pasted recipe before saving it: `quantity` is a number (`0.5`, never the string `"1/2"`), and `unit` is the singular, lowercase spelling from the list above (`cup`, not `cups` or `Cup`). A plain count like "2 large eggs" has no unit: `{ "item": "large eggs", "quantity": 2 }`. A range ("1/8-1/4 cup") has no form; pick one amount and put the range in `note`.

## 2. The marking rule — every step names its amounts, marked

**Every step that uses an ingredient says how much, as a mark:** `{{Ingredient|1/2 stick}}`. The cook reads the step at the counter and shouldn't have to look back up at the ingredient list, and a marked amount prints exactly as written and scales when the recipe is scaled or converted to a target serving count. So write **"Whisk {{Large eggs|4}} and {{Granulated sugar|1 cup}} together"**, not "Whisk the eggs and sugar together." (Owner rule, 2026-11-25; it replaced the older "mark only a split ingredient" rule.)

- The name before `|` is the ingredient's `item` exactly as saved, and the amount after it is in that ingredient's unit.
- A plain count has no unit: `{{Large eggs|4}}`.
- An ingredient used in one step gets one mark for its whole amount. An ingredient split across steps gets one mark per step, and the marks add up to the ingredient's amount.
- Weights and other side notes ("1 cup (200g)") stay outside the mark or in the ingredient's `note`: only the marked amount scales, so a gram figure in step prose would go stale when the recipe is scaled.
- An ingredient with no amount (salt to taste, chocolate curls) is named plainly.

**Marking is your job when you author a recipe.** A recipe you save is editable on the Lento website, where the user can click an unmarked amount in a step and pick its ingredient to mark it (the web editor never marks anything by itself). That is a way for a person to fix a recipe, not a reason to leave an amount unmarked: fix every `unmarked-split` and `restated-amount` warning `check-recipe.mjs` reports before you save. Opening or editing the recipe on the web never rewrites the parts the user didn't touch.

Worked example — mac and cheese, where butter is used twice (once to sauté, once stirred in at the end):

```json
{
  "title": "Mac and Cheese",
  "ingredients": [{ "item": "Butter", "quantity": 1, "unit": "stick" }],
  "steps": [
    "Melt {{Butter|1/2 stick}} in a pan and sauté the breadcrumbs.",
    "Off heat, stir in {{Butter|1/2 stick}} until the sauce is glossy."
  ]
}
```

Both marks reference the same ingredient (`Butter`), together they total `1 stick` — exactly what the ingredient list says. The printed card shows the split under the ingredient line automatically ("1/2 stick in step 1, 1/2 stick in step 2"), so the cook sees it without hunting through the steps.

## 3. Never leave an amount as plain text

An amount written as plain prose ("add 2/3 cup flour") doesn't scale: double the recipe and the step still says 2/3 cup while the ingredient list says 1 1/3. Mark it instead (**"add {{Flour|2/3 cup}}"**). `check-recipe.mjs` flags a plain-text amount as `restated-amount` (one step) or `unmarked-split` (several steps).

## 4. Why it matters — unmarked amounts do not scale, and that is deliberate

Only `{{...}}`-marked amounts scale when a recipe is scaled or converted to a target serving count. Everything else in step prose is printed verbatim. This is not a limitation to work around — **it is required**, because step prose also carries things that must never scale: an oven temperature, a cook time, a pan size. `375F` and `18 minutes` do not become `750F` and `36 minutes` when a recipe is doubled — an oven runs at the temperature it runs at regardless of batch size. If every number in a step scaled automatically, doubling a recipe would try to preheat the oven to 750°F. Marking is opt-in, per-amount, and exists only for the ingredient-quantity case where scaling actually is correct.

## 5. Reservations

When an ingredient is split with a *vague* or *unstructured* portion — "a few cubes of butter, off heat" — give it a structured `reserve` on the ingredient itself, with a `label` describing when/how it's used:

```json
{ "item": "Butter", "quantity": 1, "unit": "stick", "reserve": { "quantity": 2, "unit": "tbsp", "label": "off heat, to finish" } }
```

`reserve.quantity`/`reserve.unit` are optional — a reserve can be label-only ("a pinch, for garnish") when there's nothing to subtract numerically. If `quantity` IS given, it cannot exceed the ingredient's own quantity in the same unit.

**A derived split — two `{{marks}}` on the same ingredient across steps — needs no `reserve` at all.** The marking itself is the structure; `reserve` is only for a portion that is never marked in step text (e.g. garnish reserved off-card, or a vague hand-wave the author never quantified per-step). Don't add both for the same split.

## 6. Shopping lists live in `lento-shopping`

A shopping list is the separate `List` type, and the **`lento-shopping`** skill covers it, including turning a recipe into one. What matters here is the recipe side of that hand-off: set `section` on an ingredient (one of `produce`, `meat_seafood`, `dairy_eggs`, `bakery`, `deli`, `frozen`, `pantry`, `spices`, `beverages`, `household`, `other`) so it lands in the right part of the store when it becomes a list item. `lento-shopping`'s `ingredient-sections.md` lists the usual section for common ingredients, the same table the website suggests from; use it rather than guessing.

**A week of dinners belongs to `lento-meals`.** A meal plan's cards are saved recipes printed at each night's servings, so a dinner the user wants in a plan is saved here first (and needs `servings` to scale to who's eating), then planned there.

## 7. Cook's notes vs `Recipe.notes[]` — a naming hazard

These are two different things that share the word "notes" and are easy to conflate:

- **`Recipe.notes[]`** is part of the recipe document itself — authored guidance from the recipe's *source* ("can substitute margarine", "best made a day ahead"). It's set via `save_recipe`/`update_recipe` and travels with the recipe.
- **Cook's notes** are the *user's own history* with this dish ("used half the salt", "needed 5 more minutes than stated") — stored **separately** from the recipe (its own table, via `add_cook_note`/`delete_cook_note`), so editing the recipe with `update_recipe` never touches or disturbs them. `lento_get` (kind `recipe`) returns both, distinctly (`recipe.notes` vs. `cook_notes`), and the most recent few cook's notes print on the card under their own "Cook's notes" heading, separate from the recipe's own "Notes" section.

Don't write a cook's observation into `Recipe.notes[]` — it'll get silently blown away the next time the recipe itself is edited. Use `add_cook_note`.

**Attribution.** A cook's note can say who made it and how: `add_cook_note`'s optional `attribution` takes `cook`, `location`, `elevation` (`{ value, unit: "ft" | "m" }`), `method` ("convection oven", "air fryer", "cast iron"), `date` (`YYYY-MM-DD`, the day it was cooked) and up to 5 `details` (`{ label, value }`, for anything else: "pan" → "9x13 glass"). Each printed note is a card; an attributed one gets a header with the cook's initials, name and date, then the other fields present, in that order, each starting with a capital: `Denver, 5,280 ft · Convection oven · Pan: 9x13`. Send fields as the user said them; the card capitalises. Rules:

- **Fill only what the user told you.** Never guess a cook's name, a town or an elevation (don't look up Denver's altitude unless they ask you to record it). A note with no attribution is fine.
- **`date` is the user's calendar day**, not UTC: "I made it last night" is yesterday where they are. Leave it out if you don't know when they cooked it.
- **Elevation matters for baking and boiling**, so when a user mentions cooking at altitude, record it; it's why the field exists.
- Blank strings are dropped; an unknown field, an impossible date, an elevation outside -1,500 to 30,000, or a detail with only a label is refused with a message naming it.
- `lento_get` (kind `recipe`) returns each cook's note's `attribution` (null when it has none).

A third thing shares the word: the **Note** template. A Note is a standalone doc in the user's Library (free-form Markdown, not attached to anything). **A standalone note is `save_doc` template 'note'; a note about a saved recipe is `add_cook_note`.** If the user says "make a note that the brisket needed another hour", that's a cook's note on the brisket recipe, not a new Note doc.

## 8. The verification gate — run this before every save or print

```bash
node check-recipe.mjs recipe.json
```

- **Exit 1** = invalid. The kernel's own `validateRecipe` would reject this — fix the reported field before calling `save_recipe` or `print_recipe`; it would fail at that point too.
- **Exit 0** = valid, with any advisory warnings printed underneath (`unmarked-split`, `restated-amount`, `prose-reserve`, `over-used`, `unit-mismatch`, `optional-used`). **Warnings do NOT block a save or a print** — they're hints, not errors. `unmarked-split` and `restated-amount` always need acting on: each means a step gives an amount as plain prose instead of `{{marked}}`, so it won't scale (`unmarked-split` for an ingredient used in several steps, `restated-amount` for one used in a single step). The other three are about one ingredient's own numbers: `over-used` means the marked amounts plus the set-aside amount, converted to the list's unit (tbsp to cups, oz to lb), come to more than the list has; `unit-mismatch` means an amount is in a unit that can't convert to the list's (cups of something listed in pounds), so nothing can check it, so write it in the list's unit; `optional-used` means a step uses an optional ingredient without saying "if using".

Feed it either a bare recipe object or the whole tool-call args (`{ "recipe": {...} }`) — it unwraps either shape.

## 9. The call sequence

```
lento_search            # kind: "printer" — find the printer_id
get_printer_status      # confirm it's reachable before printing
save_recipe / print_recipe   # (or print_recipe with recipe_id to reprint a saved one)
```

Saving first (`save_recipe`) is worth doing whenever the user might want the recipe again — `print_recipe` can then be called with `recipe_id` instead of re-sending the whole object, and a saved recipe's cook's notes print automatically. To print a saved recipe later on its own (the card for Sunday's dinner, Sunday at 4), use `schedule_doc` `add` with its id, a printer and the user's timezone, once the user has agreed to the time. For a shopping list, see `lento-shopping`.
