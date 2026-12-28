# Gambling Baptist

League app for the Gambling Baptist fantasy league (Frisco First, Sleeper, 12 teams, full PPR).
Live at https://gambling-baptist.vercel.app. Moved here from the Claude artifact on Dec 18, 2026.

## How it runs

* `index.html` is the whole app page, unchanged from the artifact except for where it reads league data.
* `values.json`, `notes.json`, and `hurt.json` are the trade values, player notes (Gleanings), and injury calls. Update them by committing new files.
* `data.json` is the last hand export (Dec 15). The page uses it only if the server data cannot load.
* Data lives in Neon Postgres, one table `kv`, created on the first request.

## Auto update from Sleeper

* `lib/export.js` is the server copy of the Sleeper export tool (repo `bperret/Gambling-Baptist-`). It builds the same `league-export.json` shape (`ffbc-sleeper-v3`). Keep the two in step, or retire the tool.
* `/api/data` serves the saved export and says whether it is stale.
* `/api/refresh` rebuilds it from Sleeper and saves it. It never runs twice at once and at most once every 5 minutes. `?force=1&code=<COMMISH_CODE>` skips the wait.
* Stale means older than 10 minutes on Thu, Sat, Sun, and Mon from 11 AM to 1 AM Central, otherwise 2 hours. A visit to a stale page starts a refresh in the background, and the page offers "New scores are in. Tap to update."
* Vercel's cron runs `/api/refresh` once a day at 4:13 AM Central as a backup.
* Sleeper's player file is kept trimmed in the database and repulled every 12 hours.
* The Did You Know fact rotates whenever a refresh changes the data (`dykBump`).
* Projections and stats come from Sleeper addresses that are not in its documented API. They can change without notice.

## Setup (done Dec 18)

* Vercel project `gambling-baptist`, framework preset Other, deploys every push to main.
* Neon Postgres connected in Storage (adds `DATABASE_URL`).
* `COMMISH_CODE` in Environment Variables (Production).
* `/api/health` says yes or no for each setting and whether the database answers. It never shows a value.

## Making Changes

### App Checks

How to work on any app is in the App Roster's [Working Rules](https://claude.ai/artifact/MoJ2Mh1nVe2FQgY1GtHzTu#sheet-sht_8mncjj2z5r.0). Unique to this app:

* **Run:** `npm install` once, then `npm run check` (`dev/check.mjs`). Vercel runs it before every deploy; a failure stops the deploy and the old version stays live.
* **Test as:** someone with no name picked, Benton, and one other member. Open every page each way at phone width. The picked name is saved in the browser as `gb-me`.
* **Broke before:** a new tab reused a function name and broke Home for anyone with a name picked (Dec 18). The playoff simulator left a seed empty after some picks. Injury calls were saved inside another player's entry.
* **Checked:** every script parses, no function name is used twice in one scope, the data files read, and all 19 pages open with no name, as Benton and as Connor, with no crash or bad text.
* **Not checked:** layout, whether the numbers are right, saving Prophecy picks, and the live Sleeper refresh. The check uses the saved `data.json`, not live data. The old number rechecks (Book of Numbers, brackets, correlations) are still in `app/checks/` on the `app-source` branch of `bperret/Gambling-Baptist-`.
* **New files:** Vercel serves only the files that `vercel.json` copies into `public/`. Add a new page file or data file to that list.

## House rules

Baptist flair, clean, nothing inflammatory. No features that copy what Sleeper already shows. Every change rotates the Did You Know fact.

## The Prophecy (fantasy playoffs pick contest)

* `api/prophecy.js` and the Prophecy tab in `index.html` (`prophecy()`).
* Championship Prophecy: the six toilet bowl teams (Minor Prophets) pick the playoff games. Toilet Bowl Prophecy: the six playoff teams (Major Prophets) pick who sinks in the toilet bowl. Sides are saved the first time both brackets show six teams and never change.
* Games per round: Wild Card 2, Semis 2, Finals 1 (Sleeper bracket games with no placement, plus the title or lid game). Placement games are left out.
* Results come from Sleeper's brackets (`w` is the team that moves on; in the toilet bowl that is the scoreboard loser). Points 1, 2, 3 by round.
* Locks (Central): Wild Card Sat Dec 19 4:00 PM; Semis Thu Dec 24 7:15 PM, opens Tue Dec 22; Finals Thu Dec 31 7:15 PM, opens Tue Dec 29. Set in `WEEKS`.
* Tiebreaker: one game per contest per week (the first game unless the commissioner picks another); pickers guess both scores; ties go to the smallest total miss. A missing guess counts as 0 and 0.
* Basiled: a right pick that went against Sleeper's projection of the two starting lineups.
* Commissioner: open the Commissioner panel at the bottom of the tab with `COMMISH_CODE` to set the tiebreaker game and make or fix picks for anyone, even after the lock.

## Gleanings sources and the old build

* `lr`: JJ Zachariason's Monday data thread, public on Bluesky (lateroundqb.bsky.social). Read it through `public.api.bsky.app/xrpc/app.bsky.feed.getPostThread`; the API returns about 10 posts per call, so page from the last post's uri. If the thread breaks off early, read `app.bsky.feed.getAuthorFeed` with `filter=posts_with_replies` and a cursor just after the thread's time.
  Week 15 (Dec 21) was its last thread of 2026.
* `nl`: The FF Newsletter (theffnewsletter.substack.com). The newest posts are in `/api/v1/archive?sort=new`; the Wednesday or Thursday issue is free, the Saturday "11th Hour" is paid only.
* `pl` (Pitcher List): the roundup is at `football.pitcherlist.com/what-we-saw-roundup-week-N/`, with one `?series_post=` page per game. Week 14 was the last one of 2026.
* `ez` (The Endzone View, by TD Hill) is on theweekinfantasy.com, but recent weeks could not be found by address or search on Dec 26, 2026. If Benton has the text, it replaces `box`.
* `box` stands in for the Endzone View: stat lines from ESPN, `site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=ID` (ids come from the `scoreboard` address). Add `&v=YYYYMMDD` or an old copy may load. Use the passing yards on the player's row, not the team total, which subtracts sacks.
* Each source replaces only its own notes. Rostered offensive players only, facts only, no advice, no source named in a note.
* Before Dec 18, 2026 the app was built from `src/app.js` on the `app-source` branch of `bperret/Gambling-Baptist-` with `tools/build.py`. That build is retired: `index.html` in this repo is now the source. Do not rebuild from `app-source`; it would undo the Vercel changes.
