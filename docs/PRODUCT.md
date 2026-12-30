# Slate

“I have free time tonight. What games can I watch?”

Slate helps fans browse a week of games, compare tipoffs and estimated finishes with their free time, and find favorite teams first. Development uses fictional NBA matchups by default. With a schedule server configured, Slate displays BALLDONTLIE tipoffs and estimates each finish 150 minutes later. Schedule changes can take time to appear. Slate does not track scores, broadcasts or actual finishes.

## First session

Welcome introduces the schedule. Choose any number of favorite NBA teams, then confirm a daily watch window in device-local time. The suggested hours are 6–10 PM. Go back to revise selections, or finish to see Home. Returning fans go straight to their schedule, even if they chose no teams.

On Home, pick a day and adjust the viewing hours. Compare full games with partial matches. Change favorites in Teams and check how the order changes. Browse Schedule for other days. Return after a reload to check that the device remembers preferences.

## Reading Home

The watch window summarizes the selected day. Full games fit from tipoff through estimated finish. Partial games include any positive overlap shorter than the game. Choose **In window** to hide postponed games and games outside your hours. Switch back to **All** to browse the entire day.

Favorite matchups appear first, ordered by tipoff. Following both teams still produces a single card. A star identifies each followed team. Tap the card to change favorites.

Read the bar from tipoff on the left to estimated finish on the right. The highlighted section shows the part you can watch. A partial game also lists the local times to tune in and stop watching. For example, a 7–9 PM game with an 8–10 PM window shows the second half of the bar and an estimated 8–9 PM viewing interval.

## Browsing the week

Schedule covers today and the next six local dates. Date counts reflect the current filters. Select a day to narrow the list or return to the whole week. Changing the watch window updates matching games.

| Filters | Games shown |
| --- | --- |
| Neither | All games, including postponed matchups |
| Favorites | At least one team is followed |
| In window | The fan can watch some or all of the game |
| Both | A followed team plays and the game overlaps the watch window |

Games count once even if both teams are followed or a game crosses midnight. Schedule puts a game under the date with the longest watchable stretch. The card identifies an adjacent date when tipoff falls on another day.

## Following a team

Tap a team name to open its page or use the star to change favorites directly. The team page lists future home and away games in tipoff order, including games outside the viewing window. It uses the actual local tipoff date. Games that have started or are postponed stay out of Upcoming. The weekly filters only affect Schedule.

## What counts as a fit?

| A fan can watch | Meaning |
| --- | --- |
| Full game | The entire estimated game falls within the window. |
| Catch the start | Tipoff is within the window and play continues past its end. |
| Catch the ending | Play starts before the window and finishes within it. |
| Mid-game only | Play spans both edges of the window. |
| Outside your window | No positive overlap. |
| Postponed | Excluded from matches regardless of listed time. |

A finish exactly at the start of free time leaves no time to watch. A finish exactly at the end of free time is watchable. Times follow the device timezone. An earlier end time means the following day.

## Travel and clock changes

Saved hours follow the device clock. A 6 PM start stays at 6 PM local time after travel, while the same game may appear at a different hour or on a different date. A late game can still appear the following morning if part of it falls in the chosen window.

When clocks jump ahead, a missing time moves to the first valid minute. If both endpoints land at that minute, there is nothing to watch in that window. When clocks repeat an hour, Slate uses the first occurrence. The estimated game duration always measures elapsed time.

## Game reminders

Fans can opt into either category in Settings. Favorite teams covers every scheduled matchup involving a followed team, even outside the viewing window. In my window covers full games and partial overlaps across the league. Neither option depends on the filters selected in Schedule.

For a favorite playing from 7 PM to an estimated 9:30 PM, the favorite reminder is at 6:50 PM. If you can watch from 8 PM and have both options enabled, the reminder moves to 7:50 PM. Change the start of your window to 9 PM and it moves to 8:50 PM. A postponement removes the reminder once Slate receives the change.

## Production information

Production Settings links to the [privacy policy](https://slate-kodytakada.expo.app/privacy) and [support FAQ](https://slate-kodytakada.expo.app/support) under About Slate. The live schedule works independently of a local development server. The dedicated simulator build displays demo schedules. A production schedule error offers retry without substituting sample games.

## Feedback for this preview

Can a fan pick a game without opening another screen? Are partial matches easy to distinguish? Is it clear when a finish is estimated and a game crosses midnight?

The longer-term product includes more leagues. Accounts, betting odds, ads and paid integrations are outside this preview.
