# What version 3 has to beat, written before training it

Written December 27, 2026, before the new reader was trained and before any of its test sets were made.

**The change.** Version 2 picks one of 12 laws. Version 3 tries to recover the rule itself: how far the ball has gone sideways and how far it has fallen at every moment, with a band that says how sure it is, plus the chance that the drawing follows our law.

**Everything is simulated.** Laws are chosen by a program and drawn with a shaky hand. None of this tests people.

## Test sets
Seed 31415926, opened once, after the method is frozen (git tag `reader-frozen`).

1. **Named laws.** The three sets version 2 was tested on (real pen wobble, normal hand, very shaky hand), 3,000 drawings each, new seed. Pen strokes: the 6,000 kept out of training. Version 2 has been scored on half of them before, so this set is slightly kind to version 2.
2. **Unfamiliar laws.** 3,000 drawings from six families of motion that the reader is never trained on:
   loses speed at a steady rate down to a share of it; keeps its speed, then drops to a share of it; gains speed, then loses it; falls faster and faster, then levels off; starts falling with some speed already; falls in two stages.
   Each family is paired with a random familiar rule on the other axis. Hand: real pen wobble.
3. **Our law** and **nonsense lines**, 600 each.

## Measures
- **Curve error:** average gap between the true and the recovered share of the way, at 7 moments (0.05 s apart), for sideways and for falling. In percentage points.
- **Honest bands:** how often the 80% band holds the truth. Target: 75% to 90%, on named and on unfamiliar laws.
- **False "ours":** unfamiliar laws whose last-tenth sideways speed is under 75% or over 133% of the first tenth's, or whose drop at half time is more than 6 points from ours, yet are named our universe outright.

## Compared with
- Version 2 (its named law, with the details it recovers).
- **Read straight off:** a smooth curve through the three flashes and the landing, no model.
- **Plain least squares:** one rule per axis (steady gain or loss of sideways speed; fall distance as a power of time after a wait), fitted to the line and the flashes.

## Pass marks
1. Curve error on unfamiliar laws at least 15% lower than the best of the three rivals, on both axes together.
2. Bands within target on both named and unfamiliar laws.
3. False "ours" at most a third of version 2's.
4. First choice on named laws no more than 1 point below version 2 on each of the three sets.

If 1 fails, the simpler rival ships instead and we say so. If 4 fails, version 2 keeps naming the laws and the new reader only adds the curves.

## The second line
Newton can ask for one more line: the same ball rolled twice as fast, half as fast, or from a table twice as high. It guesses that line first.
- **Guess error:** average distance between the guess and the true second path, before the line is drawn, against version 2's law run in the same set-up.
- **Choice of set-up:** after the second line, error in predicting the other two set-ups. Newton's choice against each fixed choice and against chance. If it doesn't beat the best fixed choice by at least 5%, the fixed choice ships and no claim is made.
