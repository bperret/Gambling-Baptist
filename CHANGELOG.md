# Gambling Baptist: changelog

Newest first. Times US Central. Earlier history (artifact versions) is in the artifact README: https://claude.ai/artifact/68YmbbJbHetu265PT3Kric

| Version | Date | Change |
|---|---|---|
| 2.4.1 | Dec 26, 2026 | Commissioner's calls for Week 17: Davante Adams out for the season (was back Week 17). Carnell Tate, Mike Evans and Zach Charbonnet back Week 17. Rico Dowdle, Amon-Ra St. Brown, Rhamondre Stevenson, DJ Moore and Woody Marks count as in (Dowdle was out for the season). Did You Know rotated (`DYK_SEED` 87). |
| Checks | Dec 20, 2026 | New `dev/check.mjs` opens every page three ways. Vercel runs it before every deploy and a failure stops the deploy. No app change. |
| Docs | Dec 19, 2026 | README: Making Changes with App Checks (how to test this app, what broke before, what nothing checks). No app change. |
| 2.4 | Dec 19, 2026 | Prophecy picks: Toilet Bowl picks turn red with a "Sinks" flush badge and the hint says to pick the team you think loses; Championship picks turn green with a "Wins" check. The tiebreaker must match the pick (the team picked to win scores more; the team picked to sink scores less; no ties): a live warning under the scores, a pop-up that blocks the save, and the same check on the server. |
| 2.3.1 | Dec 18, 2026 | Gleanings: the Week 14 Monday data thread (Dec 14) replaces the Week 13 `lr` notes (85 player, 8 team), and the Dec 17 newsletter ("Surviving Saquon") replaces the Dec 10 `nl` notes (28 player, 5 team). Rostered offensive players only, facts only, no sources named. The Week 13 `pl` and `ez` notes stay until new editions arrive. Did You Know rotated (`DYK_SEED` 86). |
| 2.3 | Dec 18, 2026 | Gold Prophecy banner at the top of Home: names the round taking picks and its lock (or when it opens), taps through to the Prophecy tab, and goes away after the Finals lock. Fix: the Prophecy tab had reused the projections function name, which broke Home for anyone with a name picked. |
| 2.2.1 | Dec 18, 2026 | Removed the one-time "You Can't Win" joke pop-up for the title rivals (code and styles). |
| 2.2 | Dec 18, 2026 | The Prophecy: new Prophecy tab. Toilet bowl teams pick the playoff games (Championship Prophecy, Prophet of the Crown); playoff teams pick who sinks in the toilet bowl (Toilet Bowl Prophecy, Prophet of the Lid). Straight up, 1/2/3 points by round, one tiebreaker game a week (guess both scores), Basiled tag for right calls against Sleeper's projection. Picks save on the server and lock at the week's first kickoff (Sat Dec 19 4 PM CT, Thu Dec 24 7:15 PM CT, Thu Dec 31 7:15 PM CT); Semis and Finals open Tuesday. Everyone's picks show after the lock. Commissioner tools: tiebreaker game, picks for anyone. Site icon from the baptistry-window mark. |
| 2.1 | Dec 18, 2026 | Auto update from Sleeper: the server builds the export itself, saves it in Neon, refreshes on visits when stale (10 minutes in game windows, 2 hours otherwise) and daily by cron. No more hand exports. |
| 2.0 | Dec 18, 2026 | Moved from the Claude artifact to Vercel (GitHub `bperret/gambling-baptist`, Neon database). Page and data files unchanged. |
