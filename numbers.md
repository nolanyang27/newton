# Numbers

Every number quoted about Newton comes from here.

**All drawings scored below are simulated.** A program picks a law, draws its table drop, then shakes the line and mistimes the taps the way hands do. No people have been tested yet.

## Naming the law: held-out tests
This is the first network, which names one of 12 laws. Version 3 still uses it, unchanged.

3,000 drawings in each test, 250 for each of 12 laws. The network was frozen at git tag `network-frozen` before these were opened, and each was scored once. Reproduce: `node tests/score.js final pen` (or `normal`, `shaky`), about a minute each. Raw results: tests/results/.

| | Real pen wobble | Normal hand | Very shaky hand |
|---|---|---|---|
| **Neural network, first choice right** | **96.6%** (2,897) | **98.4%** (2,953) | **86.2%** (2,587) |
| Our older hand-built method, first choice right | 86.9% (2,608) | 94.8% (2,845) | 79.3% (2,379) |
| Closest picture, first choice right | 68.3% (2,050) | 78.1% (2,343) | 67.3% (2,020) |
| Guessing among 12 laws | 8.3% | 8.3% | 8.3% |
| Network names one law outright | 91.2% (2,736) | 96.2% (2,885) | 70.5% (2,115) |
| **Right when it names one** | **98.6%** (2,699 of 2,736) | 99.4% (2,868 of 2,885) | 93.9% (1,986 of 2,115) |
| Older method, right when it names one | 92.7% (2,392 of 2,581) | 97.3% (2,730 of 2,807) | 87.8% (1,785 of 2,032) |
| Asks "Which ball is yours?" | 5.7% (170) | 3.8% (113) | 18.0% (540) |
| The true law is one of those two | 99.4% (169 of 170) | 99.1% (112 of 113) | 93.7% (506 of 540) |
| Says it can't tell | 3.1% (94) | 0.1% (2) | 11.5% (345) |
| Wrong law mistaken for our universe | 8 of 2,750 | 1 of 2,750 | 15 of 2,750 |
| Network with the line only, no flashes | 59.0% (1,770) | 65.4% (1,961) | 46.2% (1,387) |

Fair side by side: "96.6% against 86.9% and 68.3%". All three are forced to give one answer on the same drawings. Don't put 98.6% next to 68.3%: the 98.6% covers only drawings the network chose to answer.

- **Real pen wobble:** strokes that people drew as "line" in Google's Quick, Draw! data, reduced to how far they stray from straight, then bent around our paths at 1 to 3 times their size. These are real wobbles on simulated paths, not real answers. The test strokes were kept out of training. The data doesn't say who drew each one, so the same person may have strokes on both sides.
- **Normal hand:** slow wobble of about 2 cm on a 78 cm table, taps off by about 12% of the gap between flashes. **Very shaky:** about 4 cm and 25%. Same recipe as version 1, new seed (app/practice.js).
- **Closest picture:** one picture per law, stretched to the drawing's width. It sees the same line and flashes.
- **Fairness:** the network trained on the same kind of simulated drawing it is tested on, with wider settings. The older method was tuned on the normal and shaky recipes, not on real pen wobble.

**Is it as sure as it should be?** Real pens: when it says 99% it's right 99% of the time, 86% gives 88%, 55% gives 52%. Very shaky hands: 98% gives 96%, 75% gives 67%, so it's a little too sure there.

**Lines that follow no law:** 598 of 600 turned away (99.7%): real squiggles, zigzags and circles stretched from table to floor, plus swerves we made. Older method: 562 of 600.

**Known weak spot:** a curve 1 m wide with evenly spaced flashes looks almost like our universe. Version 2 took it as ours 81 times in 100. On a new practice check of 300 such drawings, version 2 did so 202 times and version 3 never did: it asked "Which ball is yours?" 247 times. This check was made after the final test and is not part of it.

**Another weak spot:** a ball that loses only some of its sideways speed often passes as ours. Counted after the final test on 300 simulated drawings each, unused pen strokes, called our universe outright:

| Sideways speed left at the floor | Version 2 | Version 3 | Version 3 asks which of two |
|---|---|---|---|
| All of it (ours) | 268 | 194 | 100 |
| 75% | 272 | 167 | 123 |
| 50% | 235 | 64 | 209 |
| 25% | 81 | 9 | 165 |

We have not adjusted anything for this, because the final test is already open.

## Version 3: ideas between the named laws
Version 2 picks one of 12 laws. The reader recovers the motion itself. The tests and pass marks were written before it was trained (tests/plan/version-3.md) and opened once, at git tag `reader-frozen`. While building we compared readers only on six other motions (`dev` in tests/curves.js).

3,000 simulated drawings from six kinds of motion it never trained on. Average gap between the true and the recovered share of the way, in percentage points; smaller is better. `node tests/curves.js final unfamiliar` (and `named`)

| Method | Sideways | Falling | Both | On the 12 named laws |
|---|---|---|---|---|
| **The reader** | 3.1 | 3.5 | **3.3** | 1.5 |
| Version 2 (nearest of 12 laws) | 4.7 | 5.2 | 4.9 | 1.5 |
| Smooth curve through the flashes | 4.5 | 4.2 | 4.4 | 4.1 |
| Least squares | 5.3 | 4.4 | 4.8 | 4.6 |

The reader's error is 25% lower than the best of the other three (pass mark: 15%). On the 12 named laws it only ties version 2.

| Kind of motion | Reader | Version 2 | Smooth curve | Least squares |
|---|---|---|---|---|
| Loses speed steadily down to a share | 2.6 | 4.2 | 4.4 | 3.4 |
| Keeps its speed, then drops to a share | 3.0 | 4.8 | 4.6 | 4.0 |
| Gains speed, then loses it | 3.2 | 4.2 | 4.3 | 4.6 |
| Falls faster, then levels off | 3.0 | 4.8 | 4.2 | 4.9 |
| Starts falling with some speed | 3.3 | 5.9 | 4.2 | 4.8 |
| Falls in two stages | 4.6 | 5.7 | 4.6 | 7.2 |

It does not win everywhere: on a fall in two stages it is no better than a smooth curve through the flashes.

**Are its bands honest?** The 80% band held the truth 79.0% of the time on unfamiliar motions and 85.9% on named laws (pass mark: 75% to 90%). Version 2's bands were never meant for this.

**Does it claim too much?** Drawings clearly unlike our universe but called ours: 81 of 2,780, against 530 for version 2 (pass mark: at most a third). Most of that gain comes from asking, not from knowing better: it asked "Which ball is yours?" with ours as one choice 876 times, version 2 did 448 times.

**All four pass marks were met.** The fourth: first choice on named laws no more than 1 point below version 2. The biggest drop was 0.2 points.

**Something we noticed afterwards.** 3,000 of the 6,000 pen strokes in this test had also been used on practice drawings while we set the reader's cut-offs (never in training). So we scored the same test again with only the 3,000 unused strokes. The reader's error was 24% lower than the best rival's, its band held 79.0% (unfamiliar) and 85.6% (named), and it called 111 of 2,780 ours by mistake, against 549. Same verdict. Quote 111 against 549. Repeat it: `node tests/curves.js final unfamiliar 3000 unused`.

**One change since the freeze.** A fall within 0.05 of one steady speed is now run and described as one steady speed. The networks and cut-offs are the same. We reran these tests and every score came out identical.

### Naming laws, on new drawings
`node tests/names.js final pen` (also normal, shaky, ours, nothing). v2 is version 2, v3 is version 3.

| | Real pen wobble: v2 | v3 | Normal hand: v2 | v3 | Very shaky: v2 | v3 | Our law only: v2 | v3 |
|---|---|---|---|---|---|---|---|---|
| First choice right | 97.2% (2,915) | 97.1% (2,913) | 98.7% (2,960) | 98.7% (2,960) | 86.9% (2,608) | 86.7% (2,602) | 94.5% (567) | 94.0% (564) |
| Names one law outright | 91.3% (2,739) | 89.3% (2,679) | 96.0% (2,879) | 93.7% (2,810) | 70.7% (2,121) | 70.9% (2,127) | 88.7% (532) | 62.8% (377) |
| Right when it names one | 98.8% | 99.0% | 99.6% | 99.7% | 94.5% | 92.9% | 98.3% | 96.8% |
| Asks which of two | 173 | 245 | 119 | 188 | 552 | 624 | 64 | 221 |
| Says it can't tell | 88 | 76 | 2 | 2 | 327 | 249 | 4 | 2 |

**The cost of being harder to fool:** someone who draws our universe correctly is asked "Which ball is yours?" more often (221 of 600, against 64).

Scribbles that follow no law, turned away: 596 of 600.

### One more line
3,000 simulated people. `node tests/second.js final`

| Average miss, in cm, at guessing lines for set-ups not yet seen | |
|---|---|
| After one line | 8.7 |
| After a second line for a ball half as fast | 5.7 |
| After a second line from a table twice as high | 11.3 |
| **After a second line for a ball twice as fast** | **2.6** |
| When Newton picks the set-up itself | 2.6 |

Letting it choose had to beat the best fixed choice by 5% to ship. It didn't (2.64 cm against 2.65), so Newton always asks for the fast ball and we claim nothing for choosing. Before the second line, its guess was off by 8.7 cm and version 2's by 9.2 cm, so on the first guess the two are close.

## The two networks
| | Names a law | Recovers the motion (the reader) |
|---|---|---|
| Training drawings, all simulated | 3.94 million, each seen about 54 times | 9 million, each seen about 17 times |
| Adjustable numbers | 121,621, in 4 layers | 256,281, in 3 shared layers and an output |
| Size in the browser | 170 KB | 354 KB |
| Training time, 4 CPU cores, no graphics card | 14 minutes | 20 minutes |
| Real pen strokes used for wobble in training | 77,000 | the same 77,000 |

Universes shown while drawing: 400, checked 10 times a second (first network). Universes run beside yours: 20, sampled from the reader.

## The second look
40,000 simulated learners, 35,040 with at least one hidden wrong idea. `node tests/questions.js final`

| Two questions chosen by | Caught a wrong idea | Caught on the first question | Questions asked on average |
|---|---|---|---|
| **Newton** | **94.7%** | 75.6% | 1.24 |
| Best fixed order (weights, then string) | 94.7% | 74.6% | 1.25 |
| Chance | 86.0% | 58.7% | 1.41 |

When the learners' rates differ from what Newton assumes by up to 30 points: Newton 94.2%, chance 86.4%. The gain over chance is real; the gain over the best fixed order is about a point, on the first question only. Starting rates come from published studies of college students. How the ideas go together in one person is our assumption.

Answers read as meant, 1,000 simulated for each of 7 kinds of answer: 99.2% to 100%.

## Worlds
| Number | Value |
|---|---|
| Laws | 12 from the table drop (4 sideways rules x 3 falling rules), plus 4 hidden rules: 16 |
| Laws that keep every world | 1, ours |
| Car under our law | 13.7 m and 55.0 m; Highway Code 14 m and 55 m; four times the road for twice the speed |
| Moon under our law | one lap in 27.45 days (real: 27.3) |
| Moon when motion runs out and weight adds speed | hits Earth after 4.8 days |
| Moon when motion ends and weight only sets a speed | hangs still (2 laws) |
| Cartoon Cliff sample, as the app reads it | shot dies 0.8 m out; cars stop after 2.5 m and 5.1 m; Moon hits Earth in 4.8 days; 15 of 20 other universes that fit the line end the same way |
| Jump at the equator if you lose the ground's motion | you land 282 m to the west after a 0.45 m hop (0.6 s, ground at 465 m/s) |
| Hammer and feather, dropped 1.6 m on the Moon, our law | both land after 1.4 s |
| Same, if a ball 16 times heavier falls twice as far in the same time | the hammer wins by 0.6 s, and the Moon hits Earth in 6 minutes |
| Hammer throw, our law | lands 86 m out, inside the 34.92 degree wedge (29 m/s at 40 degrees, no air) |
| Hammer throw if motion kept its whole curve | it circles the thrower and never leaves |

## Reading a plain idea from one line: held-out test
The guided path asks for one dragged line, no taps. Newton says which of six plain ideas it shows. 3,000 simulated lines, 500 for each idea, with real pen wobble from strokes that practice never touched. Plan and pass marks written first (tests/plan/version-4.md), code frozen at tag `ideas-frozen`, opened once. Reproduce: `node tests/ideas.js final`, a few seconds.

| | Newton | Closest of 1,200 clean pictures |
|---|---|---|
| **Right idea** | **82.6%** (2,478) | 76.6% (2,298) |
| Wrong line told "You got it" | 4.7% (118 of 2,500) | 2.0% (50 of 2,500) |
| Correct line recognized | 77.4% (387 of 500) | 46.0% (230 of 500) |

All three pass marks met: at least 78%, at least 3 points better than the closest picture, at most 8% false "You got it". Weak spots: 23% of correct but shaky lines are read as some mistake, and "drops, then shoots forward" is read as a straight slant in 92 of 500. Guessing among six is 16.7%.

**"Newton is 92% sure":** on 3,000 practice lines the raw chance was too confident (it said 98% and was right 91% of the time), so the page mixes in a little doubt. Now it says 93% and is right 96% of the time, or says 86% and is right 79%. This changes no answer above.

## The app
| Number | Value |
|---|---|
| Automated checks on the engine, networks, lessons, questions and class codes | 107, all pass |
| Automated walks through the guided path in a real browser (Chromium) | 25, all pass: every kind of first line on a laptop and a phone size, seven drawn universes with a jump in each on three sizes, repeated wrong answers, scribbles, keyboard only, reduced motion |
| Automated walks through the lab in a real browser (Chromium) | 58, all pass: 25 scenarios, each on a laptop and a phone size, two of them on six sizes |
| Time to read one drawing, both networks | about 6 ms on our test computer (not a phone) |
| Size of the whole app page | 1.6 MB, about 710 KB compressed. The second network and the 3D (about 470 KB compressed) load after the page is ready to draw on |
| Network requests after load | 0 |

## What went wrong while building
1. **The line alone was not enough.** One line often fits several laws. With only the line, the network picks the right law 59.0% of the time (real pen test). The three camera flashes take it to 96.6%.
2. **Shaky hands made it overconfident.** The first version treated every hand as equally steady. When it named a law for a very shaky drawing, it was right 81.2% of the time (version 1 test). Now 93.9%, partly by asking or saying it can't tell more often.
3. **Our own method met real pens and dropped.** The hand-built method scored 94.8% on the wobble we invented and 86.9% on wobble from real pen strokes. That is why we trained a network on real wobble.
4. **Loops were forced into a law.** The first version accepted 40 of 200 practice lines that follow no law. Now 2 of 600 on the held-out test.
5. **On phones, close taps grabbed the last flash instead of placing the next one.** A browser test at phone size caught it. The first three taps now always place a flash.
6. **The app said a motionless Moon was in orbit.** Under two laws the Moon stops and barely falls. The check only asked whether it stayed the right distance from Earth. It now also needs a full lap.
7. **A perfect drawing could hide a wrong idea.** Someone could draw the table drop right, believe heavy things fall faster, and be told they had won. That led to the second look and three new worlds.
8. **Choosing questions cleverly helped less than we hoped.** Against chance it wins clearly. Against the best fixed order it's nearly a tie.
9. **Everybody's idea was forced into one of 12 laws.** On motions with no name, version 2 was less accurate than a smooth curve through three taps (4.9 points against 4.4). That is why there is a second network.
10. **The reader's first bands were too wide on laws it knew.** They held the truth 92% of the time on practice drawings when they should hold it about 80%. We now narrow them when a drawing looks like a named law.
11. **Choosing the second line didn't help either.** Newton picked the fast ball 2,643 times in 3,000 anyway. We dropped the choice.
12. **It doubts some people who are right.** Being harder to fool means more questions for someone who drew our universe correctly. We kept it, because a question costs one tap and a false win ends the lesson.
