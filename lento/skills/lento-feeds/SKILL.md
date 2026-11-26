---
name: lento-feeds
description: Use when someone asks the Lento to find, suggest, or subscribe them to news, publications, or RSS/Atom feeds for a place or topic ("good local news for my town", "science and climate feeds", "set it up so it prints"), anything routed to find_feeds or subscribe_feeds, or when they ask how to make those tools ask permission first.
---

# Finding and subscribing to news feeds

## The core principle

A subscription is only good if the user **chose it knowingly and it actually prints the way they
expect**. Three things go wrong silently:

1. **A thin or skewed list.** Lento's catalog has national and international feeds but **no US city,
   county or metro entries**. For local news, the list is only as good as the `candidate_urls` you
   supply.
2. **A list the user never saw.** `subscribe_feeds` subscribes to whatever it's given. The user's
   approval has to be over the exact list you pass, and they should also see what was dropped.
3. **A burst of paper.** Live delivery prints every new post. One national wire posts dozens a day.
   Subscribing with it on across a batch floods the printer.

## Step 1: build candidates, then call `find_feeds`

`find_feeds` is read-only. Run it without asking first, unless the user has said they want searching
to ask too (see Permissions).

**Pass feed URLs you know of in `candidate_urls`** (at most 25 per call; they're vetted before any
catalog match). For a place, cover these layers, nearest first:

| Layer | Bay Area example |
| --- | --- |
| Local and city newsrooms | The Oaklandside, Berkeleyside, The San Francisco Standard |
| Regional nonprofit and public media | KQED, Local News Matters, CalMatters |
| National nonprofit, public media and wires | ProPublica, PBS NewsHour, NPR |
| Broader national and international | The Christian Science Monitor, The Guardian US |

Favour established newsrooms, public media, nonprofit newsrooms and wires. Use the outlet's real
feed path (`/feed/`, `/rss`, `/feeds/...`). If you're unsure of the path, pass your best guess.
`find_feeds` reports a bad guess as `fetch_failed` or `not_a_feed`.

**Don't fetch, curl, WebFetch or WebSearch to find feeds yourself.** Vetting is `find_feeds`'s
job, through Lento's SSRF-guarded fetcher. It checks that each feed fetches, parses and has an item
from the last 45 days.

`place` narrows the catalog: a catalog feed matches only if `place` appears as a phrase in one of
its fields, and (when you pass `topics`) at least one topic matches too. For a town the catalog
doesn't know (every US town), leave `place` out. Put the region in `topics`, and supply the local
outlets yourself in `candidate_urls`:
`{"topics": ["North America"], "candidate_urls": [...]}`.

If the user gives no place, topics or candidate URLs, find_feeds uses their saved home location from Settings; ask for a place only if results are empty.

Topics are OR'd and matched as whole words, so a broad one like "politics" pulls in feeds from
every region. Terms under 3 characters, such as "US", are ignored.

Catalog matches and `candidate_urls` share one 25-feed budget, and `candidate_urls` go first. A long
candidate list can push catalog hits into `over_limit`.

There are also hourly budgets per account, shared with the Lento website: `find_feeds` may vet 100
feeds an hour (a call that searches by `place` or `topics` counts as 25), and `subscribe_feeds` may add
60 feed URLs an hour. A refused call says "Rate limited", changed nothing, and gives a retry time.
Tell the user and stop; don't retry in a loop, and don't split one approved list across calls to get
around it.

## Step 2: show the list in this shape

Present it as follows. Ratings are information about the source. They are not a filter, so never
drop or demote a feed because of its rating.

```
Proposed (nothing subscribed yet):
1. The Oaklandside — oaklandside.org — No rating on file — latest item Nov 6
2. NPR News — npr.org — AllSides: Lean Left (Center for straight news) · Media Bias/Fact Check:
   Left-Center, High reliability — latest item Nov 7
3. Patch San Leandro — patch.com — No rating on file — note: aggregator-heavy, uneven quality
...
Skipped:
- East Bay Times — blocked our fetcher (HTTP 403)
- San Leandro Times — no feed found
Subscribe to all 3? Name any to drop. Live printing stays off unless you want it.
```

- One line per proposed feed: title, outlet, **every** rating (rater, bias, reliability) or
  "No rating on file". "No rating" means unrated, not neutral.
- Add a **note** to aggregator-heavy or uneven sources such as Patch, and to general-news feeds
  offered for a narrow topic ("NPR's feed is all news, not just science").
- List every `skipped` entry with its reason in plain words, including `already_subscribed`, `stale`,
  `over_limit` and `duplicate`.
- End with **one** question. Even if the user said "just do it", show the list and ask once.
  Searching was the request; subscribing needs a yes to this list.

## Step 3: call `subscribe_feeds` with exactly the agreed list

- `feeds` = the URLs the user agreed to, as `find_feeds` returned them. Leave out anything they
  dropped, and add nothing they didn't see.
- **Omit `live_delivery`** (it defaults to off). Set it `true` only when the user asks for every new
  post to print as it arrives. Words like "so it prints" or "sounds good" don't count.
- If the user wants some feeds live and others not, make two calls: the live ones with
  `live_delivery: true`, the rest without.

When the user says "set it up so it prints", put the choice into step 2's one question:

- **An edition:** a scheduled bundle that prints at set times. This is the right default for news.
  You can build it here with `create_edition` (or add the feeds to an existing one with
  `update_edition`) once the user confirms its name, printer and schedule.
- **Live:** every post prints as it arrives. Warn about volume for wires and national feeds.
  If they want live but only some of it ("just the election coverage", "not the sports"), set a
  print filter after subscribing: `update_subscription` with `print_filter`
  `{ action: "only" | "skip", author?, keyword?, tags? }`. `keyword` matches the headline and byline,
  not the article text. `tags` matches the article's own tags (the feed's labels, e.g. `["cartoons"]`
  for "only the cartoons from The New Yorker") when it has any of them. Many feeds don't tag their
  articles: check the channel's `recent_tags` in `lento_search` (kind `channel`) first, use tags it
  actually shows, and read any `warning` the call returns. The filter only thins live prints;
  editions still see every post (an edition's `refine.tags` narrows it the same way).

For a comic feed, a strip prints **sideways** by default (turned to run down the slip; the reader
turns the paper). If the user would rather have the panels stacked one under another, set
`update_subscription` with `comic_layout: "vertical"` (`null` goes back to the channel's default).
It covers that feed's live prints, single prints and editions.

If the answer approves the list but doesn't pick live ("sounds good"), subscribe with live delivery
off. Then point them to editions, as in step 4.

A post worth keeping can be saved to the user's Library as an editable Note with `save_post`
(`post_id` from `lento_search` kind `post`). It's a copy, so it outlives the feed.

## Step 4: report what will actually print

Report each result's `prints` value:

- `live`: the feed prints new posts as they arrive.
- `in_edition`: an existing edition already pulls the feed.
- `not_scheduled`: the user is subscribed but nothing prints yet. Say that plainly, and offer live
  delivery or adding the feed to an edition (`create_edition`, or `update_edition` on an existing
  one, after the user confirms).

A paused subscription (its printer was removed) also reports `not_scheduled`, so pass on its
`reason`. For a **newly added** feed (its `reason` says so), tell the user the first posts arrive on
the next scheduled poll, usually within 15 minutes, and that this first batch is the feed's backlog:
it can be read and printed by hand but doesn't print on its own, even with live delivery on. Only
posts published after it print automatically.

To print something **now** rather than on a schedule: `print_post` prints one post (find its id with
`lento_search` kind `post`, filtered by `channel_id`), and `print_edition_now` prints one of the user's
editions immediately without changing its schedule (find it with `lento_search` kind `edition`).

## Permissions: making the tools ask, or not

The host enforces approval, not Claude. Tell the user where to set it:

- **Claude Code.**
  - Run `/permissions` in a terminal session, then add an **Ask**, **Allow** or **Deny** rule for
    the tool (named like `mcp__…__find_feeds`; the prompt shows the exact name).
  - Choosing "always allow" in a prompt adds an Allow rule, and an Allow rule stops future prompts.
  - To make searching ask, add an Ask rule for `find_feeds`.
- **Claude.ai and Claude Desktop.** Open Settings → Connectors → Lento. Each tool has **Always
  allow**, **Needs approval** or **Blocked**.
  - Set `find_feeds` to Needs approval to make searching ask.
  - Keep `subscribe_feeds` on Needs approval. Also keep the single-feed `add_feed` and `subscribe`
    on Needs approval, since they are other routes to a subscription.

Whatever the settings, step 3's rule still applies: subscribe only to a list the user agreed to.

## Common mistakes

| Mistake | Fix |
| --- | --- |
| `find_feeds` with `place` set to a US town returns no catalog feeds, so the agent gives up or web-searches | Leave `place` out, put the region in `topics`, and supply `candidate_urls` from the layers table |
| Failed feeds dropped silently | List every `skipped` entry with its reason |
| Patch shown like a newsroom | Label it aggregator-heavy or uneven |
| Leaving out a source because of its rating | Show the rating and let the user decide |
| `live_delivery: true` because the user wants it "to print" | Ask edition vs. live; default off |
| `www.kqed.org/...` feed | It 404s; use `https://ww2.kqed.org/news/feed/` |

## Worked example: San Leandro, CA (2026-11-07)

Candidates passed in `candidate_urls`:

- oaklandside.org/feed/
- berkeleyside.org/feed
- ww2.kqed.org/news/feed/
- localnewsmatters.org/feed/
- calmatters.org/feed/
- sfstandard.com/feed/
- propublica.org/feeds/propublica/main
- pbs.org/newshour/feeds/rss/headlines
- feeds.npr.org/1001/rss.xml
- rss.csmonitor.com/feeds/all
- theguardian.com/us-news/rss

All 11 were live. Two candidates failed:

- `eastbaytimes.com/feed` returned 403 to bots (`fetch_failed`).
- `sanleandrotimes.com` has no feed (`not_a_feed`).

Patch San Leandro was shown with an uneven-quality note, and the user left it out. Subscribing to the 11 live feeds with
live delivery off reports each one `not_scheduled`. It stays that way until the user turns live
delivery on or adds the feed to an edition.
