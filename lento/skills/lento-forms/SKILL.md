---
name: lento-forms
description: Use when someone asks the Lento to make, import, edit, copy or print a paper form to sign by pen — a permission slip, field-trip form, medical, consent or release form — including turning a photo or PDF of one into a printable slip, adding a parent or guardian's signature line, setting its return date, or making the same form for another child. Anything routed to import_form, or to save_doc / update_doc / print_doc with template form. Not for checklists (lento-printables), receipts or tickets (lento-layout), or a calendar of the event (lento-calendar).
---

# Signable forms for the Lento

A form is a Library doc (template `form`) that prints as a slip to sign **on paper, with a pen**: the title, who issued it, the event's facts, the form's wording with its blanks, then a signing area built from the people on it (a box with an X, a printed name and a date for each signer). It is not an e-signature: never say or imply the slip is legally binding.

The flow is: **build or import a draft → show it → fix what the user asks → save → print.**

**House style.** Text you write for a print (titles, items, steps, notes, descriptions) follows the `lento-typesetting` skill: sentence case, numerals for quantities, times as "7:30 a.m.", and the tone for this kind of print. Run its `check-style.mjs` on your draft before printing.


## 1. The `form` shape

```
{
  title: string,                         // "Aquarium Field Trip Permission Slip"
  kind: "permission" | "medical" | "consent" | "other",
  issuer?: string,                       // "Lincoln Elementary", "Dr. Patel's office"
  event?: { name?, starts?, ends?, location? },   // starts/ends: YYYY-MM-DD or YYYY-MM-DDTHH:MM
  returnBy?: "YYYY-MM-DD",               // when it's due back
  parties: FormParty[],                  // at most 6; at most ONE subject
  body: string,                          // the wording, Markdown, with ```field blanks
  signing: { statement?, subjectSigns: "no" | "assent" | "yes", date: boolean },
}

FormParty = { id, role: "subject" | "signer", label, name?, dateOfBirth?, relationship?, contact? }
```

- **The subject** is who the form is about (the child, the patient): `role: "subject"`, `label` like "Student" or "Patient", `dateOfBirth` only here. **One per form**: a second child is a second form (§5).
- **Signers** sign for them: `role: "signer"`, `label` like "Parent or guardian", `relationship` ("Mother", "Legal guardian") only here. Give each party a short stable `id` ("student", "parent1").
- **The signing area is built for you, so never write a ```signature fence or a "Signature ______" line in `body`.** It prints each signer in order, then, with `subjectSigns: "assent"`, the child's own line under the guardian's; `"yes"` puts the subject first, signing for themselves (an adult patient). At most **4 signature lines** in all. `statement` ("I give permission for my child to attend…") prints just above them; `date: true` adds a Date line to each.
- Strings are at most 200 characters; `body` at most 50,000.

## 2. Blanks are ```field fences, never underscores

Every place to write or tick in `body` is a fence:

````
```field
kind: line
label: Doctor's phone
```

```field
kind: lines
label: Allergies or medications
rows: 3
```

```field
label: How will your child get home?
- Bus
- Picked up
```
````

Kinds: `line` (a write-in), `lines` (`rows` 1-12), `choice` (the `- Option` lines; `- [x] Option` ticks one), `date` (add `order: dmy` or `ymd` when it isn't month-first, so the paper says which), `initials`. `value: …` prints a known answer in place of the blank; use it only for an answer the user gave you.

## 3. Facts: only what's printed or what the user said

**Never fill in a name, date of birth, contact, dosage or date the user didn't give you or the paper doesn't print plainly.** A blank the parent fills in by hand is the right answer when you don't know. Ask instead of guessing; if they'd rather write it in, leave it blank.

A numeric date on a form like `05/01/2016` could be May 1 or January 5: ask, never pick.

These are often children's and medical details: put on the form only what the user wants printed on it, and don't repeat them back more than you need to.

## 4. Making a form

**From a photo or PDF the user gave you:** read it, then call **`import_form`** rather than writing the form yourself, so it's structured by the same rules as Lento's own Import button.

- Send `lines` top to bottom, one printed line each, as printed: blanks as underscores (`Student name: ________`), boxes as ☐/☑ (`Transport: ☐ Bus ☐ Picked up`), a signature line as printed. Mark the title and section headings `heading: true`, put an empty line between paragraphs, set `page` on a multi-page form, and list any word you couldn't read in that line's `unsure_words`. `source` is `"pdf"` or `"image"`.
- It saves nothing. It returns `{ form, notes, form_warnings, unsure }`: the draft has blanks as fields and signature lines as signers, and an unsure word stays in the wording marked `⟦word?⟧`.
- **Lento can't keep a copy of the original file this way**; only the website's Import button can. Don't add `source.files`.
- It prints Lento's own layout of the form, not the issuer's PDF. If the school insists on its own sheet back, say so: the user should sign that one.

**From the user's words** (a babysitter release, a sleepover consent): write the `form` yourself, the wording in `body` with fields, the people in `parties`.

Either way, **show the draft before saving**: title, issuer, event and return date; the people and who signs; the fields in order; every `notes` entry and `form_warnings` message word for word; and each `⟦word?⟧` for the user to check against the paper. Fix what they ask (an unsure word they confirm loses its `⟦ ?⟧`).

Then **`save_doc { template: "form", data: <the form> }`**. It returns `id`, `updated_at` and maybe `form_warnings`.

## 5. Warnings are advice, the user decides

`form_warnings` (from `import_form`, `save_doc` and `update_doc`) flags: a minor with no guardian signing, a form nobody signs, an assent line with no guardian above it, a return date after the event, an event that ends before it starts, and words the import couldn't read. **Relay each one; don't refuse or silently "fix" it.** The age of majority and of medical consent vary by place, so a 16-year-old signing their own form may be right. Suggest the fix (add a "Parent or guardian" signer) and let them choose.

## 6. Editing, copying, deleting

- **Edit** with `update_doc { id, updated_at, data }`: `lento_get` (kind `doc`, `id`), change only what they asked for, send the whole `data` back with the `updated_at` that call returned. Keep `source` exactly as it came, `source.files` included: you can keep or drop a kept original, never add one. Refused as stale: read it again and reapply; never rebuild the form from memory. A form never converts to another template.
- **The same form for another child or person:** read it, then `save_doc` a copy with every party's `name`, `dateOfBirth`, `contact` and `relationship` removed (labels, the event and the wording kept) and `source.files` left out, then fill in only what the user gives you for the new person. That's what the website's "Duplicate for another person" does.
- **Delete** with `delete_doc { id }` once the user confirms; a kept original goes with it. If a stack uses the form the call is refused and names it: ask, then pass `force: true`.

## 7. Printing

`print_doc { id, printer_id }` (`id` is the form's doc id). Find `printer_id` with `lento_search` (kind `printer`) and check it with `get_printer_status` first. Tell the user the slip prints with a blank for everything still unknown, for them to fill in by hand and sign.

## 8. The call sequence

```
import_form       # a photo or PDF they gave you: lines -> draft (nothing saved)
                  # or write the form yourself from their words
                  # show the draft, relay notes + form_warnings, fix what they ask
save_doc          # template "form", data = the form
lento_search      # kind "printer"
get_printer_status
print_doc         # id + printer_id
```
