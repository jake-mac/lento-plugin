---
name: lento-shopping
description: Use when someone asks the Lento to make, save, edit, print, or delete a shopping list for any store (groceries, Costco, a pharmacy, a hardware store), including turning a recipe into a shopping list or printing a list with product photos — anything routed to save_list, update_list, delete_list, print_list, or a lento_search / lento_get with kind list. To-do, packing and chores lists belong to lento-printables; the recipe itself belongs to lento-recipe; planning a week of dinners, with one list built from all of them, belongs to lento-meals.
---

# Shopping lists for the Lento

A shopping list is the structured `List` type. It isn't a Markdown checklist: its items are flat, each carries a store section, and the printer groups them into the order you'd walk the store. It works for any store, food or not. To-do, packing and chores lists go to **`lento-printables`** (`save_doc` with `##` headings), never `save_list`.

**House style.** Text you write for a print (titles, items, steps, notes, descriptions) follows the `lento-typesetting` skill: sentence case, numerals for quantities, times as "7:30 a.m.", and the tone for this kind of print. Run its `check-style.mjs` on your draft before printing.


## 1. The `List` shape

```
{
  title: string,
  subtype?: "shopping" | "packing" | "chore" | "todo",   // "shopping" for everything this skill covers
  items: [{ text: string, quantity?: number, unit?: string, note?: string, checked?: boolean, section?: string, from?: string[] }],
  notes?: string[],
}
```

- **`items` is flat.** Don't build groups yourself. Set `section` on each item and `print_list` groups and sorts them.
- **Checkboxes are drawn for you.** Don't put `[ ]` or `☐` in the item text; `checked` is a real field.
- **`quantity` is a number** (`2`, `0.5`), and `unit` follows the same singular, lowercase spellings as recipes (see `lento-recipe` § 1). Leave both off for a plain item ("Water").
- **`note`** carries everything else about the item: brand, pack size, where it is in the store, "whichever is cheaper".
- **`from`** names the recipe(s) an item came from; `print_list` prints it under the item with `show_sources: true`.
- **`notes`** are list-level lines printed at the end.

## 2. Sections — a closed list, built around a grocery store

`section` must be one of these eleven values, exactly as written: `produce`, `meat_seafood`, `dairy_eggs`, `bakery`, `deli`, `frozen`, `pantry`, `spices`, `beverages`, `household`, `other`. `save_list` refuses anything else (`Snacks`, `Health & beauty`, a capitalized `Pantry`) with `section must be a known grocery section`.

- A snack goes in `pantry`, a toiletry or medicine in `household`. Name the real aisle in the item's `note` ("snack aisle, next to the other fruit snacks").
- **A non-grocery store** (hardware, pharmacy, office supplies) has only `household` and `other` to work with, so most of its items land in one or two groups. That's expected: put items in `household` or `other` and use `note` for the department ("paint aisle", "behind the pharmacy counter"). Don't invent section names; they're rejected. Real non-grocery sections would need an app change.
- The section order is a walk through a grocery store; the user can't reorder it.
- **Pick a section from Lento's own table first.** [`ingredient-sections.md`](ingredient-sections.md), beside this skill, lists the usual section for about 200 common ingredients, the same table the website's details sheet suggests from and that a meal plan's list uses. Read it when you're choosing sections, so an item lands where the website would put it (onion → `produce`, cream cheese → `dairy_eggs`). For an item it doesn't list, choose the closest section yourself.

## 3. Filling in store details

When the user asks you to fill in brands or pack sizes for a store ("what Costco usually carries"), you have no view of that store's stock. Write those details as what the store *usually* carries, and say so in the list's `notes`. If you don't recognize an item, keep the user's wording and give it a "check before you go" note rather than guessing what it is. When the user explains it, fix the item's text and note.

## 4. From a recipe

A recipe's ingredients can carry a `section` already (see `lento-recipe` § 1). To shop for a saved recipe, read it with `lento_get` (kind `recipe`) and turn each ingredient into an item: the ingredient's `item` becomes the item's `text`, `quantity`, `unit` and `section` carry over as they are (an ingredient with no `section` takes its usual one from `ingredient-sections.md`, § 2), `brand` (and any `note` worth taking to the store) goes into the item's `note`, and `from` is `["<recipe title>"]`. Leave out `optional` ingredients unless the user wants them, and the `reserve` portion, which is part of an amount already listed. When two recipes need the same ingredient, make one item with both titles in `from` and the combined amount if the units match. Skip items the user says they already have.

**A week of dinners belongs to `lento-meals`**: approving a meal plan builds its one shopping list from every night's recipe for you. A change to that list afterwards ("add paper towels") is an ordinary edit here (§ 5), using the `list_id` the approve returned.

## 5. Saving, editing, deleting

- **Save** with `save_list` when the user might want the list again. It returns the list's `id`; `print_list` can then take `list_id` instead of the whole object.
- **Edit** with `update_list`. It replaces the whole list, so read the current one first with `lento_get` (kind `list`) and pass back the `updated_at` that call returned. If the list changed in between (the user edited it on the web), the write is refused; read it again, re-apply the change and retry. Never rebuild a list from memory, or you'll undo the user's own edits.
- **Delete** with `delete_list` only after the user confirms, naming the list by its title. It can't be undone.
- **Find** a saved list with `lento_search` (kind `list`).

## 6. Product photos — opt-in, item by item

**A shopping list prints as text by default, and an item gets a photo only when the user asks for one on that item** ("add a picture of the Froot Thief"). One item's photo doesn't switch photos on for the rest of the list. Only "photos for everything" or "photos for all the branded items" covers more than one item. Within the conversation, keep track of which items the user picked, and reuse those, and only those, when the list is edited or printed again. The list can't store that choice, so in a new conversation ask which items should have photos. If an item seems hard to recognize, you may *offer* a photo for it, but don't add one unasked.

A `List` item has no image field, so photos can't be saved on the list. When the user asks for photos on any item, **keep the saved list as it is and print a one-off photo copy with `print_document`** (follow the **`lento-layout`** skill for the block rules). Ask before converting the list to anything else: a copy saved as a Note won't stay in sync with the list.

**Layout: the item's name and details come first, and its photo follows underneath, as wide as the paper allows.** Don't put a small photo beside the text: the user tried 6–18 mm photos beside each item and found them useless on paper. But most product shots are tall (a bottle, a can), and at the full 72 mm width of 80 mm paper a soy sauce bottle would run about 23 cm down the roll. So **size each photo as wide as the paper allows while keeping it at most about 60 mm tall**: width in mm = `min(W, 60 × width_px / height_px)`, centered, where `W` is the printable width, `paper_width_px / dpi × 25.4` from `lento_search` (kind `printer`): 72 mm on 80 mm paper (576 px at 203 dpi), about 48 mm on 58 mm paper. Each item gets its own `stack`:

```json
{ "type": "stack", "gap": 1.5, "children": [
  { "type": "row", "gap": { "em": 0.3 }, "children": [
    { "type": "checkbox", "size": "fit" },
    { "type": "stack", "children": [
      { "type": "text", "runs": [{ "text": "Mayo", "bold": true }] },
      { "type": "text", "runs": [{ "text": "Hellmann's 2-pack or a large jar", "italic": true }] }
    ]}
  ]},
  { "type": "stack", "align": "center", "children": [
    { "type": "image", "src": "<upload_image url>", "size": { "mm": 42 } }
  ]}
]}
```

- Draw the checkbox as a `checkbox` block in a `row` beside the item, not a literal `☐`. The symbol font that `☐` needs isn't installed everywhere, and where it's missing the box prints blank (see `lento-printables`). In its own column, the box keeps the name and details lined up under each other.
- When an item names two choices ("Aquaphor or Vaseline"), put the two photos side by side, each in a `stack` of `size: { fill: 50 }`.
- Every item the user didn't pick, and any picked item you couldn't find a photo for, is just its two text lines. Tell the user which picked items have no photo.
- Keep the section headings and order the list already has, and separate items with a dashed `rule` so each one reads as one unit.
- End with a line saying the photos are representative packaging, not the exact pack the store sells. They usually show a different size or region.
- Run the `lento-layout` checker (`check-doc.mjs`) before printing.

**Finding photos.** Open Food Facts (`world.openfoodfacts.org`) has front-of-pack photos for most branded groceries, and Open Beauty Facts (`world.openbeautyfacts.org`) covers toiletries. Search them by brand and product name and use `image_front_url`, preferring a US barcode and the packaging the store sells. Look at each photo before using it: some are a hand holding the product in a messy room. Store brands (Kirkland parchment and batteries, say) and most non-food products are often missing, so skip those items rather than substitute a different brand.

**Uploading.** `print_document` prints only images stored in the user's Lento storage, so every photo goes through `upload_image` first. Shrink each one to about 600 px on its longest side. Then either:
- pass `path`, but only for a file inside the MCP server's working directory (usually the project root): copy it there, upload it, and delete the copy straight after; or
- pass `data_base64`, which works from anywhere but puts the whole image into the tool call.

## 7. The call sequence

```
lento_search            # kind: "printer" — find the printer_id
get_printer_status      # confirm it's reachable before printing
save_list / print_list  # or print_list with list_id to reprint a saved list
```

`print_list` options: `checkboxes` (default true) and `show_sources` (default false; prints each item's `from` recipes).
