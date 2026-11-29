---
name: lento-tracks
description: Use when someone wants Lento to teach them a skill or subject as a course of printed lessons on a schedule (knife skills, sourdough, chess openings, a language, anything), to find or start a track, to pause, resume, skip, reprint, reschedule or stop a course they're taking, or to write, edit or draft a track, including an official one for review. Not for a single lesson about the Lento app itself (lento-lesson).
---

# Education tracks on the Lento

A **track** is a short course: an ordered list of lessons, one per printed slip, that prints on a schedule and keeps the reader's place. "Teach me X", "a course on X", "a lesson every few days" are track requests. A single lesson about how the Lento app works is **`lento-lesson`**, not this skill.

Everything goes through these tools, named exactly as the server registers them:

| Tool | What it does |
|---|---|
| `lento_search` kind `track` | The user's own tracks plus published official ones. Filters go **inside `filter`**: `{kind: "track", filter: {topic?, visibility?}, limit?}`, with `visibility` `"official"` or `"private"` and `limit` up to 100 (50 by default). Each item carries `my_enrollment` (`id`, `status`, `next_position`, `schedule` in words, `printer_id`, `next_run_at`) or null. |
| `lento_get` kind `track` | One track in full: metadata, lessons, `my_enrollment`, `updated_at`. |
| `save_track` | `{title, summary?, topics, lessons:[{title, body}]}`. Creates a **private** track. Returns `track_id` and `updated_at`. |
| `update_track` | `{track_id, updated_at, title, summary?, topics, lessons}`. Replaces the whole track, not a patch. |
| `delete_track` | Deletes one of the user's own tracks and its enrollments. Official tracks can't be deleted. Can't be undone. |
| `start_track` | `{track_id, printer_id, schedule}`. Enrolls the user and **prints lesson 1 now**, then the rest follow the schedule. |
| `update_track_enrollment` | `{enrollment_id, status?, schedule?, printer_id?, next_position?}`. Pause (`"paused"`) or resume (`"active"`), reschedule, move printer, skip ahead or back. A `schedule` is merged over the current one: pass only what changes. |
| `stop_track` | `{enrollment_id}`. Ends the enrollment for good and deletes its schedule. |
| `print_track_lesson` | `{enrollment_id, position?}`. Prints one lesson now. |

`enrollment_id` is always `my_enrollment.id` from `lento_search` or `lento_get` (kind `track`).

**House style.** Text you write for a print (titles, items, steps, notes, descriptions) follows the `lento-typesetting` skill: sentence case, numerals for quantities, times as "7:30 a.m.", and the tone for this kind of print. Run its `check-style.mjs` on your draft before printing.


## 1. "Teach me X": look for an official track first

Call `lento_search {kind: "track", filter: {visibility: "official"}}` with **no `filter.topic`**, then pick by title and summary. `filter.topic` is an exact match on one normalized tag. An official knife-skills track tagged `cooking` doesn't match `filter: {topic: "knife skills"}`, so a narrow filter can miss the track you're looking for. `topic` and `visibility` go inside `filter`; passed as top-level arguments they're refused. If the catalogue is large, pass `limit` (up to 100). Search the user's own tracks too (`filter: {visibility: "private"}`) to see whether they already have one.

- **An official track fits.** Show its title, summary and lesson count (read the lessons with `lento_get`), and offer it. Official lessons are written or reviewed by a named person and print with that credit. Prefer one over writing a new track.
- **The user is already enrolled** (`my_enrollment` isn't null). Don't start it again. Offer to resume, reschedule or reprint through `update_track_enrollment` / `print_track_lesson`.
- **Nothing fits.** Offer to write a personal track (section 2).

## 2. Writing a personal track: outline, approval, then every lesson

1. **Propose an outline first.** Give a title, a one-line summary, the topics, and a numbered list of lesson titles, each with a few words on what it covers. Ask about the user's level if you can't tell. Don't write lesson bodies yet.
2. **Get approval.** Revise the outline until the user says yes.
3. **Write every lesson, then save once.** Send one `save_track` call with all the lessons. Don't save a stub and fill it in later.

Limits (the server refuses anything past them):

| Field | Limit |
|---|---|
| `title` | required, up to 120 characters |
| `summary` | optional, up to 500 characters |
| `topics` | 1 to 5 |
| `lessons` | 1 to 60 |
| lesson `title` | required, up to 120 characters |
| lesson `body` | required, up to **6,000 characters** of Markdown |

**Topics follow Lento's one tag rule:** lowercase, trimmed, at most 32 characters. Pass them already in that form (`"knife skills"`, `"cooking"`), short and general enough that someone browsing would use the same word. A topic over 32 characters gets cut, so don't write one.

To change a track later, `lento_get` it, edit the whole object, and call `update_track` with the `updated_at` you just read. If the write is refused as stale, re-read and apply your change again. Don't retry blind.

## 3. Writing a lesson for paper

Each lesson prints on its own receipt-width slip, often days after the last one. Write it to stand alone.

- **One idea per lesson.** Teach the grip in one lesson and the claw in the next. If a lesson needs two headings for two topics, split it.
- **Stay well under 6,000 characters.** That's the hard cap. A slip someone reads over coffee is more like 1,000 to 2,500 characters.
- **Don't repeat what the slip already prints.** The server prints the track name with "LESSON n OF N", the lesson `title` as a heading, and a "Next: Lesson n, <title>" line at the end. So don't open the body with a `#` heading of the lesson title, and don't end it with your own "Next:" line.
- **Hands-on skills get a safety note.** Anything with a blade, heat, a ladder, a power tool, chemicals or physical strain needs a short, plain **Safety** line in each lesson where it applies: "Keep the fingertips of your guide hand curled under", "Turn the pan handle away from the stove's edge". One sentence that's in the right place beats a disclaimer.
- **End with something to do.** A short practice drill or a check the reader can run ("Dice one onion. Are the pieces even?") gives the days between lessons a purpose.
- **Use `###` for section headings inside a body.** The lesson title already prints at level 2, so a `##` would compete with it.
- **Markdown that prints:** `###` headings, short paragraphs, `-` and `1.` lists, **bold** and *italic*, `- [ ]` task lines (printed as tick boxes), GFM `| a | b |` tables for small reference grids (cut sizes, ratios), and ` ```chart:bar ` blocks. Let the printer wrap lines and don't break them by hand. Keep tables to 2 or 3 short columns, because the paper is narrow.

## 4. Starting a track: confirm the printer and schedule first

`start_track` prints right away and sets up **recurring paper**, so confirm both settings before you call it.

1. Find the printer with `lento_search` kind `printer`. If there's more than one, ask which one. Use `get_printer_status` if you want to check it's reachable.
2. Propose a schedule. **The default is three mornings a week, Monday, Wednesday and Friday at 07:00** (preset `"three-mornings"`). Spaced practice works better than cramming, and on a hands-on skill the day off gives the reader time to practise. Other presets: `"every-morning"`, `"weekday-mornings"`, `"weekend-mornings"`, `"twice-daily"`, `"weekly"` (Sunday 08:00), or explicit `days` (1 = Monday ... 7 = Sunday) plus `times` (`"HH:MM"`, 24-hour).
3. `timezone` is always required, as an IANA name such as `"America/Los_Angeles"`. Ask for it if you don't know it.
4. Tell the user lesson 1 prints now and when the next one will come, then call `start_track {track_id, printer_id, schedule}`.

### When `start_track` says lesson 1 didn't print

A message like *"Enrolled, but lesson 1 didn't print (...). It will print at the next scheduled time."* means **the enrollment exists**. Lesson 1 hasn't printed, and the track's place hasn't moved, so lesson 1 prints at the next scheduled time.

- **Don't call `start_track` again.** It would be refused as already enrolled.
- Tell the user what happened, in those terms, with the reason from the message.
- Once the printer is back (power, paper, network), offer `print_track_lesson {enrollment_id}` to print lesson 1 now instead of waiting. With no `position` it prints the next lesson and moves the place on, so the scheduled printing won't repeat it.
- *"...Nothing will print until this track's credit is completed."* is different: an official track is missing its author or reviewer credit. Retrying won't help. Tell the user; the founder fixes it in `/admin`.

### When a start is refused with a plan-limit message

Tell the user plainly what the message says. Each active enrollment holds a schedule that counts toward the plan's cap on active scheduled prints, a proof enrollment included (section 6). Pausing or stopping one frees its place, so offer that rather than retrying, and don't pause or stop another enrollment without asking.

## 5. Managing an enrollment

Get `enrollment_id` from `my_enrollment` first.

| The user says | Call |
|---|---|
| "pause it", "we're travelling" | `update_track_enrollment {enrollment_id, status: "paused"}` (and `"active"` to resume) |
| "every morning instead", "move it to 6:30" | `update_track_enrollment {enrollment_id, schedule}` with only what changes (`{preset: "every-morning"}`, `{times: ["06:30"]}`); the days, times and timezone you leave out are kept. Confirm it first, saying the new cadence back from `my_enrollment.schedule`. |
| "print it on the kitchen printer" | `update_track_enrollment {enrollment_id, printer_id}` |
| "skip to lesson 5", "go back one" | `update_track_enrollment {enrollment_id, next_position}` (the number of the next lesson to print; one past the last lesson ends the course at the next scheduled print) |
| "print the next one now" | `print_track_lesson {enrollment_id}` (prints the lesson after the last one that came out, scheduled or not, and moves the place on; if a scheduled print of it is still in progress the place waits for that one, and the result says so) |
| "print lesson 3 again" | `print_track_lesson {enrollment_id, position: 3}` (a reprint that doesn't move the place) |
| "stop the course" | `stop_track {enrollment_id}`. For a break, suggest pausing instead. |
| "delete my sourdough track" | `delete_track {track_id}`, after confirming. It also ends any enrollment in it. |

## 6. Official tracks: the founder's draft workflow

Only Lento's founder publishes official tracks, from the **Tracks panel on `/admin`**. **You never publish.** No tool can, and you shouldn't say you did.

1. **Draft it as a private track.** Use sections 2 and 3 with `save_track`, on the founder's account. Be stricter here: accurate facts, a safety note wherever hands-on work needs one, and nothing you aren't sure of.
2. **Proof-print it.** A lesson only prints through an enrollment, so proofing means a short-lived enrollment of the founder's own. First tell them it will print lesson 1 on their printer now and create a schedule, and get a yes. Then:
   1. `start_track {track_id, printer_id, schedule: {preset: "weekly", timezone}}`. `weekly` (Sunday 08:00) is used so no scheduled printing can fire before the pause. `timezone` is required, as always.
   2. Straight away, `update_track_enrollment {enrollment_id, status: "paused"}`.
   3. Print the other lessons with `print_track_lesson {enrollment_id, position: n}`.
   4. `stop_track {enrollment_id}` when the proofing is done.

   A private proof prints without the "Written by … Reviewed by …" credit line. That line appears only once the track is published.
3. **Edit from the proofs** with `update_track` (read `updated_at` from `lento_get` first).
4. **Hand it to the founder.** They review it and publish it on `/admin` as reviewer, adding the author and reviewer credit.
5. **After publishing, the lesson list only changes in two ways:** edit an existing lesson in place, or add new lessons at the end. `update_track` refuses removing, inserting or reordering lessons, because enrolled readers' places would shift. To restructure, write a new track; the founder archives the old one on `/admin`. Every edit after publishing needs the founder to **re-sign it on `/admin`**, so tell them when you've changed a published track.

## Common mistakes

| Mistake | Fix |
|---|---|
| Writing a track without checking for an official one | `lento_search {kind: "track", filter: {visibility: "official"}}` with no `filter.topic`, first. |
| Searching with `filter.topic` set to the user's exact words and concluding nothing exists | `filter.topic` matches one exact tag. Search without it and read the titles. |
| Passing `visibility` or `topic` as top-level `lento_search` arguments | They're refused. They go inside `filter`. |
| Writing all the lessons before the user saw an outline | Outline first, get approval, then write them. |
| Opening a lesson body with `# <lesson title>` or ending with "Next: ..." | The slip already prints both. Start with the content. |
| One lesson that covers three techniques | One idea per lesson. Split it. |
| A knife, heat or tool lesson with no safety line | Add a one-sentence **Safety** line where the risk is. |
| Calling `start_track` without confirming the printer and schedule | It prints now and sets up recurring paper. Confirm both first. |
| Calling `start_track` again after "lesson 1 didn't print" | The enrollment exists. Offer `print_track_lesson` once the printer is back. |
| Using `print_track_lesson {position}` to print the next lesson early | Leave `position` out (or pass the next lesson's number) so the place moves on. |
| Telling the founder an official track is "published" | You only draft. Publishing and re-signing happen on `/admin`. |
| Routing "teach me about how Lento works" here | That's `lento-lesson`. |
