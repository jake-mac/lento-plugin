---
name: lento-meals
description: Use when someone asks the Lento to plan a week of dinners (a meal plan), print the week's dinners with their recipes and one shopping list, change a planned night, mark leftovers, or approve or print a saved meal plan — anything routed to save_doc / update_doc with template meal_plan, approve_meal_plan or print_meal_plan. One recipe on its own belongs to lento-recipe, a list from one recipe to lento-shopping, a blank week planner to lento-calendar.
---

# Meal plans for the Lento

A meal plan is a Library doc (template `meal_plan`) holding a week of dinners. Approving it builds two things from it: **one shopping list** for the week (deduplicated, amounts combined, scaled to who eats each dinner) and **the plan's stack**, the bundle that prints as one job: a week sheet, a recipe card for each cooking night, then the list. The usual rhythm is a plan made and printed on Sunday afternoon for the week ahead.

The whole flow is: **draft → show the user → edit until they're happy → approve → print.**

**House style.** Text you write for a print (titles, items, steps, notes, descriptions) follows the `lento-typesetting` skill: sentence case, numerals for quantities, times as "7:30 a.m.", and the tone for this kind of print. Run its `check-style.mjs` on your draft before printing.


## 1. The `meal_plan` shape

```
{
  title: string,              // "Dinners · Nov 23 – 29"
  start: "YYYY-MM-DD",        // the first night; night i is start + i days
  headcount: number,          // who usually eats, 1-50
  status: "draft",            // required; send "draft". Lento sets the real value
  nights: MealNight[],        // one per consecutive date, 1-14; a week is 7
  have?: string[],            // things they already have, left off the list ("rice", "olive oil"); at most 50
  notes?: string[],           // printed at the foot of the week sheet; at most 20
}

MealNight =
  | { kind: "recipe", recipeId, title, headcount?, note? }   // a saved recipe's id and title
  | { kind: "leftovers", of, headcount?, note? }             // `of` = index of an EARLIER recipe night
  | { kind: "note", text }                                   // "Out at Sam's", "Takeout"
  | { kind: "blank" }
```

- **Always send `status: "draft"`; never send `derived`.** The plan is refused without a `status`, but Lento sets the real one itself (whatever you send is overridden: a new or edited plan is a draft, and only `approve_meal_plan` approves it) and drops any `derived` you send. On `update_doc`, send back the `status` `lento_get` returned; that doesn't approve anything either.
- Strings are at most 200 characters.
- **The user picks the start day.** Without one, start on the day after they'll shop or print, and make it 7 nights. Work out each date's weekday from the calendar, never from memory, and show both in the table (§3).
- `headcount` on a night overrides the plan's for that night only ("Sam's joining us Friday" means `headcount: 5` on Friday).

## 2. Leftovers: let Lento do the arithmetic

A leftovers night is `{ kind: "leftovers", of: <index of the cooking night> }`. **Lento scales the cooking night's card and its shopping-list amounts for its own headcount plus every leftovers night that points at it.** So "make the chili big enough for tomorrow too" with 4 people is:

```json
[ { "kind": "recipe", "recipeId": "<chili id>", "title": "Turkey Chili" },
  { "kind": "leftovers", "of": 0 } ]
```

The chili card prints for 8. **Don't raise the cooking night's `headcount` to cover the leftovers as well**: that counts the second night twice (headcount 8 plus a leftovers night of 4 is a chili for 12). Set a night's `headcount` only when the number of people at that meal differs from the plan's. The week sheet prints "makes enough for Tue too" under the cooking night by itself, so don't write that as a `note` either.

"Two meals' worth", "double it for leftovers" and "enough for lunch tomorrow"-style requests all mean a recipe night followed by a leftovers night. `of` must point at an earlier `recipe` night, never at another leftovers night.

## 3. Drafting the plan

1. **Every dinner is a saved recipe.** Find the user's recipes with `lento_search` (kind `recipe`); a recipe night's `recipeId` is its `id` and `title` its title. A dish they ask for that isn't saved has to be saved first: follow **`lento-recipe`** to save it (from what they paste, or a recipe you write and they accept), then use the new id. A night with no recipe ("pizza night", "takeout") is a `note` night, not a recipe night with a made-up id.
2. **Fill in only what the user gave you, and ask about the rest.** Their words set the nights ("Thursday we're out", "something quick Tuesday"). If you pick a dinner for a night they didn't mention, say it's your suggestion. Ask about nights you can't fill rather than leaving them blank without saying so.
3. **Their calendar, only through the host.** Lento never reads a calendar. If this conversation has a calendar connector, you may look at the week for busy evenings and suggest a quick dinner, leftovers or a note night, and say which events you saw. Without one, ask.
4. **Save the draft** with `save_doc` (template `meal_plan`, `data` as in §1). It returns the plan's `id` and `updated_at`.
5. **Show the week as a short text table and ask for approval.** Even when the user asked you to "just plan it", a plan you drafted is always shown to the user before it's approved:

   | Night | Dinner | For |
   |---|---|---|
   | Mon 23 | Turkey Chili (makes Tue too) | 8 |
   | Tue 24 | Leftover chili | 4 |
   | Wed 25 | Fish Tacos | 4 |
   | Thu 26 | Out at Sam's | – |

   Under it, list what's in `have`. If a recipe has no `servings`, say its card and list amounts will print at the recipe's own size.

## 4. Editing

Offer the easy changes first: a one-line preset ("+1 on Friday", "make Wednesday leftovers of Tuesday", "swap Tuesday and Thursday", "we've got the pantry basics"), then any change in their own words. Both go through you. Editing a plan by hand on the Lento website comes later: for now the web shows a plan read-only, so a user who wants a change asks you.

- **Change the plan** with `update_doc`: read it with `lento_get` (kind `doc`), change only what they asked for, and send the whole `data` back (`derived` can be left out; Lento sets it) with the `updated_at` that call returned. If the write is refused as stale, read it again and reapply; never rebuild the plan from memory.
- **Any edit to an approved plan, a rename included, sends it back to draft.** Tell the user it needs approving again, show the changed week, and re-approve (§5).
- **Changing the shopping list** ("add paper towels", "take off the cilantro") goes to **the list**, through **`lento-shopping`** § 5 (`lento_get` kind `list` with the `list_id` approve returned, then `update_list` with its `updated_at`). Re-approving keeps the user's list edits. Something they already have every week ("we have loads of cilantro") can go in the plan's `have` too, which keeps it off every rebuild; ask which they want.
- **Never edit the plan's stack**, not with `update_doc` and not with `force`. The stack is rebuilt from the plan on every approve, so change the plan or the list instead.

## 5. Approving

Call `approve_meal_plan { doc_id, updated_at }` **only after the user says yes to the week you showed.** The one case where no separate yes is needed: **the user's own message both names the exact change and asks to approve or print it** ("swap Thursday to tacos and print it"). That message is their yes. It never covers a draft you composed, or any part of a change you inferred or filled in yourself (a dinner you picked, a night they didn't mention): those wait for a yes. Show the new week in your reply either way.

It returns `{ id, updated_at, list_id, stack_id, warnings, scheduled_print }`. **Report every `warnings` entry to the user word for word.** They include `"kept: <item> (no dinner this week needs it)"`, an item the user edited on the list that no dinner needs any more: ask whether to take it off (through `lento-shopping` § 5). A recipe that isn't saved any more is refused before anything is written; save it again or change the night.

Approving again after an edit rebuilds the list and the stack in place.

## 6. Printing

- **`print_meal_plan { doc_id, printer_id }`** prints the approved plan's bundle, the week sheet, each card and the list, as one job. A draft is refused with "approve it first": approve it (§5) once the user has said yes, then print. Find `printer_id` with `lento_search` (kind `printer`) and check it with `get_printer_status` first.
- **`print_doc`** on the plan prints the week sheet alone, the way to look at a draft on paper.
- **Printing ahead.** To have the bundle print once at a set time ("Sunday at 4pm"), put it on the plan before approving: `printAt: { at: "YYYY-MM-DDTHH:MM", timezone }` (the user's IANA zone; ask if you don't know it) and `printer_id`, through `update_doc`. Approving then schedules it: the result's `scheduled_print` (`{ at, timezone, printer_id }`, or null) is what will happen, so tell the user that time and printer. A time already past is refused; pick a new one. Both are part of the plan, so changing them, like any edit, sends an approved plan back to draft and pauses the scheduled print until it's approved again. To cancel the scheduled print, remove `printAt` and approve again. Printing it by hand with `print_meal_plan` stands in for the scheduled print, which is then not printed again. A time prints once: approving again with the same `printAt` after it printed doesn't schedule it again (`scheduled_print` is null and a warning says so; relay it). To print again ahead, set a new `printAt`.

## 7. The call sequence

```
lento_search          # kind "recipe" (the dinners) and kind "printer"
save_recipe           # lento-recipe, for any dinner that isn't saved yet
save_doc              # template "meal_plan": the draft
                      # show the week, edit with lento_get + update_doc until they say yes
approve_meal_plan     # doc_id + updated_at; report warnings word for word
get_printer_status
print_meal_plan       # doc_id + printer_id: week sheet, cards and list in one job
```
