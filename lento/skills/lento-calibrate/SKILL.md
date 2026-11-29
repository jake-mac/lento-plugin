---
name: lento-calibrate
description: Use when someone sends a photo of a Lento calibration sheet, or wants their prints to break into clipboard-sized pages — reading page length, clip clearance and bottom margin off the sheet and saving them with update_printer, or fixing pages that run off the clipboard or start under the clip.
---

# Calibrating a printer for clipboard pages

## What the three numbers do

Lento can break a long print into sheets that each fit a clipboard. It needs three measurements per printer, all read off the **calibration sheet** (a mm ruler the printer prints):

| Field | What it is | Read it at | Round |
| --- | --- | --- | --- |
| `clip_clearance_mm` | paper hidden under the clip | the ruler mark at the **bottom edge of the clip** | **up** |
| `page_length_mm` | the longest sheet the board holds | the ruler mark where the **clipboard ends** | **down** |
| `bottom_margin_mm` | blank paper the printer feeds after each sheet's last line | where the **folded-up tail's edge** lands on the small scale at the foot | **up** |

Page length and clip clearance turn pages on; bottom margin is optional but without it sheets hang off the board by that much. Every rounding goes the safe way: text never under the clip, a sheet never past the board. A millimetre or two of slack is fine. A millimetre too little is not.

**All three are measured from the top crease, not from the first printed line.** The blank paper above a print's first line varies (a FEED press, paper left hanging out), so the sheet has a full-width line at its top with "Fold back along this line" above it. Folded back along that line, the crease is the top edge and the ruler's 0. Lento works out the normal blank strip itself.

## Start by asking: do you clip your prints?

Clip clearance is how much paper the clip hides. Not everyone clips.

- **No clip.** Confirm ("No clip means pages start at the first line, with no blank paper at the top. Right?"). Then call `update_printer` with `clip_clearance_mm: 0`. No photo and no ruler needed. Pages still break at the saved page length, so if page length isn't set, ask for that one number (or the calibration sheet) as well.
- **Clips, but no ruler handy.** Offer the presets the printer page's Paper section shows: Small 20 mm, Medium 30 mm, Large 40 mm, counted from the top crease. Say what you'll save, and call `update_printer` with that number after they agree. Suggest the calibration sheet if the first lines still sit under the clip.
- **Clips and wants it exact.** Use the steps below.

## Steps

1. **Find the printer.** `lento_search` kind `printer`, then `lento_get` kind `printer` for the one they mean: it shows any paper values already saved.
2. **Get a sheet if they don't have one.** There is no tool that prints it: send them to the printer's page on lento.press, **Paper › Print a calibration sheet**. Then: fold the top back along the top line, clip it like a print, and fold the blank paper at the foot up at the bottom fold line. A photo of all of it is what you need.
3. **Read the photo** (below). Say which mark you read for each and why.
4. **Confirm before saving.** Show the three numbers and what you rounded. Only after they agree, call `update_printer` with `page_length_mm`, `clip_clearance_mm` and `bottom_margin_mm` (whole mm).
5. **Test it.** Print something long enough for two or three sheets (`print_markdown` with a few sections) and ask for a photo of a sheet on the board. Each sheet should end with a small `n of N` above the board's bottom edge, nothing under the clip, and sheets 2+ repeat the title at the top.

## Reading the photo

- **Use the printed numbers, not pixels.** Labels are every 10 mm with a short tick at every 5. Phone photos are foreshortened, so find the two labelled ticks either side of the edge and interpolate inside that 10 mm, never across the whole sheet.
- **Check the top is folded.** If paper shows above the top line, or the line and its label are visible below the clip, the readings will be off by however much paper is there: ask them to refold and re-clip rather than guessing.
- **Clip clearance:** the lowest point of the clip's hardware where it lies on the paper (the jaw or its rubber ends, whichever reaches lower). Round up, and add a millimetre if the edge is hard to see.
- **Page length:** the board's bottom edge, not the paper's. If the board is rounded at the corners, use the straight middle. Round down.
- **Bottom margin:** the fold-up scale counts **up** from the bottom fold line (0 at the line, 10, 20 … upward). The folded paper's cut edge lands on it. Round up. Typical is 5-30 mm. If the tail wasn't folded, ask for that one photo again.
- **Sanity check:** page length 50-1000, clip clearance 0-100 (**0 is valid**: it means no clip), bottom margin 0-100, and page length comfortably more than clip clearance plus 30. Anything outside that is a misread.

## Fixing pages after a test print

- **Sheet runs off the board by X mm:** lower `page_length_mm` by X (or remeasure the bottom margin; it changes if Bottom pad on the printer page changes).
- **First lines under the clip:** raise `clip_clearance_mm` by the overlap (or move up a preset).
- **Lots of space left at the bottom:** raise `page_length_mm` a little, but never past the board end reading.
- **Still one long strip:** pages need both page length and clip clearance, and the print has to be set to Pages (the account default, or the print's own setting).
