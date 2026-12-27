# Numbers

Every number quoted about Newton comes from here.

**All drawings scored below are simulated.** A program picks a law, draws its table drop, then shakes the line and mistimes the taps the way hands do. No people have been tested yet.

## Reading a drawing: held-out tests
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

**Known weak spot:** a curve 1 m wide with evenly spaced flashes was taken as our universe 81 times in 100 (older method: 77). At that width, even spacing is within a tap's error of the real thing.

## The network
| | |
|---|---|
| Training drawings | 3.94 million simulated, each seen about 54 times |
| Real pen strokes used for wobble in training | 77,000 |
| Adjustable numbers | 121,621, in 4 layers (78 inputs, 256, 256, 128, 21 outputs) |
| Size in the browser | 170 KB |
| Training time | 14 minutes on 4 CPU cores, no graphics card |
| Time to read a drawing | about 4 ms on the same machine (not a phone) |
| Universes shown while drawing | 400, checked 10 times a second |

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
| Cartoon Cliff sample | shot dies 0.9 m out; cars stop after 2.7 m and 5.4 m; Moon hits Earth in 4.8 days |
| Jump at the equator if you lose the ground's motion | you land 282 m to the west after a 0.45 m hop (0.6 s, ground at 465 m/s) |
| Hammer and feather, dropped 1.6 m on the Moon, our law | both land after 1.4 s |
| Same, if a ball 16 times heavier falls twice as far in the same time | the hammer wins by 0.6 s, and the Moon hits Earth in 6 minutes |
| Hammer throw, our law | lands 86 m out, inside the 34.92 degree wedge (29 m/s at 40 degrees, no air) |
| Hammer throw if motion kept its whole curve | it circles the thrower and never leaves |

## The app
| Number | Value |
|---|---|
| Automated checks on the engine, network and questions | 58, all pass |
| Automated walks through the page in a real browser (Chromium) | 44, all pass: 18 scenarios, each on a laptop and a phone size, two of them on six sizes |
| Time to read one drawing | about 4 ms on our test computer |
| Size of the whole app page | 1.2 MB, about 430 KB compressed. The network is 170 KB of that before compression |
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
