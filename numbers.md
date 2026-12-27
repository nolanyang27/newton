# Numbers (owner: product). Every number quoted anywhere is copied from here.

**All drawings scored below are simulated.** A program picks a law, draws its table drop, then adds wobble, jitter, a bad starting point, a bent curve and early or late flash taps. No people have been tested yet. Results from real people: `[Nolan to fill in]`.

Engine frozen at git tag `engine-frozen` before the final set was opened. The final set was scored once.

## Reading a drawing: final set
3,000 drawings per hand, 250 for each of 12 laws, seed never used in tuning. Reproduce: `node tests/score.js final 250` (about a minute). Full output: tests/results-final.txt

| | Normal hand | Very shaky hand |
|---|---|---|
| **Engine, first choice right** | **95.0%** (2,849 of 3,000) | 77.9% (2,336 of 3,000) |
| Simple baseline, same line and same flashes, first choice right | 77.7% (2,331) | 66.3% (1,990) |
| First version of the engine, first choice right | 93.9% (2,817) | 72.3% (2,168) |
| Guessing among 12 laws | 8.3% | 8.3% |
| Engine names one law outright | 93.5% (2,804) | 67.4% (2,022) |
| **Right when it names one** | **97.5%** (2,734 of 2,804) | 86.4% (1,747 of 2,022) |
| First version, right when it names one | 96.7% (2,683 of 2,774) | 81.2% (1,824 of 2,246) |
| Asks "Which ball is yours?" | 6.3% (189) | 23.7% (712) |
| The true law is one of those two balls | 97.4% (184 of 189) | 82.2% (585 of 712) |
| Says it can't tell | 0.2% (7) | 8.9% (266) |
| Wrong law mistaken for our universe | 12 of 2,750 | 21 of 2,750 |

Fair side-by-side: "95.0% against 77.7%" (both forced to give one answer). Do not put 97.5% next to 77.7%: the 97.5% covers only drawings the engine chose to answer.

Baseline: one picture per law, stretched to the drawing's width, closest picture wins. It sees the same line and flashes (tests/baseline.js).

Normal hand: slow wobble of about 2 cm on a 78 cm table, flash taps off by about 12% of the gap between flashes. Very shaky: about 4 cm and 25%. (tests/hand.js)

## Why the second question matters (the off switch)
Same final set, normal hand, same engine with the three flashes removed: 95.0% falls to **56.6%** (1,697 of 3,000). Very shaky: 77.9% falls to 42.6%. Baseline with the line only: 46.9%.

## Lines that follow no law
200 simulated loops, climbs, backward lines and zigzags: 193 turned away (96.5%). The 7 that got through were shallow loops.

## Worlds
| Number | Value | Check |
|---|---|---|
| Laws | 12 (4 sideways rules x 3 falling rules) | engine.js `LAWS` |
| Laws that keep all three worlds | 1 of 12, ours | tests/worlds.test.js |
| Car under our law | 13.7 m and 55.0 m; Highway Code 14 m and 55 m; four times the road for twice the speed | same |
| Moon under our law | one lap in 27.45 days (real: 27.3) | same |
| Moon when motion runs out and weight adds speed | hits Earth after 4.8 days | same |
| Moon when motion ends and weight only sets a speed | hangs still (2 laws) | same |

## The app
| Number | Value |
|---|---|
| Automated checks | 34 engine tests; 32 browser runs (12 scenarios, laptop and phone, two of them at 6 screen sizes) |
| Time to read a drawing | 3 ms on our test machine (a 4-core cloud server, not a phone) |
| Total page size, everything | 202 KB uncompressed, 8 files (75 KB of it is the picture for shared links, which the page itself doesn't load), no libraries |
| Network requests after load | 0 |

## What went wrong while building (real, for "Challenges")
1. **The line alone was not enough.** With only the line, the engine picked the right law 56.6% of the time (normal hand, final set). One line often fits 4 to 6 laws. Added the three camera flashes: 95.0%.
2. **Shaky hands made it overconfident.** The first version treated every hand as equally steady, and every misplaced tap the same. When it named a law for a very shaky drawing, it was right 81.2% of the time. Now it weighs how shaky the whole drawing is, and knows a tap can be early or late along the ball's path. 86.4%, by asking or abstaining more often.
3. **Loops were forced into a law.** On the tuning set the first version accepted 40 of 200 lines that follow no law. A check for lines that turn back on themselves cut that to 8 of 200 there, and 7 of 200 on the final set.
4. **On phones, close taps grabbed the last flash instead of placing the next one.** Taps within 30 pixels of a flash moved it, and a straight drop on a phone puts flashes that close. A browser test at phone size caught it. The first three taps now always place a flash.
5. **The app said a motionless Moon was in orbit.** Under two laws the Moon stops and barely falls. The check only asked whether it stayed the right distance from Earth, so standing still passed. A review of all 12 laws in all three worlds caught it. The check now also needs a full lap, and those two laws went from 1 of 3 worlds kept to 0 of 3.
