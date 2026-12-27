# Newton: draw your universe

Drag a ball off a table along the path you think it takes. Newton reads which idea of motion your line shows, plays it next to a real ball, and shows what else would happen if you were right. Then it teaches you why the real one wins, one step at a time.

**Try it live: [newton-universe.vercel.app](https://newton-universe.vercel.app)**

## Try it in 30 seconds
1. Open the live link, or `app/index.html` from this repository, in any modern browser. There is nothing to install.
2. Drag the ball to the floor, wrong on purpose: let it run out of speed and drop.
3. Press **What if you were right?**

Everything runs in your browser. Your drawing never leaves your device.

## The guided path
Nine steps. Only one is open at a time. The next opens when you get one right, not when you press Next.

1. **Draw it.** One drag. Then watch Newton read your line: 400 ways a ball could move, dropping away until yours is left. It says how sure it is, rings the spot where your path goes wrong, and runs your idea on a free throw or a long fall.
2. **Two shadows.** One lamp above, one at the side. You drag the ball to its next flash, and that one drag sets both how far forward and how far down. Newton tells you which of the two was off.
3. **Three balls:** one dropped, one rolled, one rolled three times as fast. Which lands first?
4. **On the Moon.** Same push, a sixth of the weight. You draw the whole path, then see the path Newton expected from your first line.
5. **Free throw.** Drag an arrow for the push on the ball. It then flies as if you were right, beside the real shot.
6. **Stopping a car.** One car stops from 30 mph. You drag a second one, going 60 with the same brakes, to where it stops. Then it drives, with its speed on a sign the whole way: where the first car has stopped, it is still going 52. Four times the road, not twice.
7. **Never land.** Throw a ball around the Earth, then say what pulls on the Moon.
8. **Trick questions.** Newton picks the ones your first line and your trick answers so far say will catch you.
9. **Draw your own universe.** Drag the ball any way you like. While you draw, 60 paths fan out, each from a different gravity, and the ones your line rules out fade. Then Newton solves for the gravity and names it with its strength, such as "Low gravity: 0.3 times Earth's" (also high, none, upside-down, sideways, thick air and late). A free throw and a jump run there. Then it's your turn: drag an arrow to jump a 2.5 m gap. The same arrow is the same jump in every universe, so one that clears it in low gravity ends in the water in high gravity, and a dotted path shows it on Earth. One button: redraw it. Every step is open for replay, and there is a class code.

A wrong answer runs, so you see what it would lead to, and then you get another case. A right first answer moves straight on: about 20 screens in all.

Both networks below do the reading: `app/ideas.js` turns it into one plain idea. `app/lessons.js` holds the physics and the marking of the later steps. `app/universe.js` solves for a universe: the ball always leaves at the same speed, so the path alone fixes how hard and which way it is pulled, how thick the air is and when the pull starts. If none fits, it says so.

## The lab
`app/lab.html` is the detailed version, for teachers. The class page opens it.
1. **You draw a line and tap three camera flashes.** A line shows where the ball goes. The flashes add when.
2. **Two small neural networks read it.** The first (`app/net.js`) names the nearest of 12 laws. While you draw, it rules out universes among 400. The second (`app/reader.js`) recovers the motion itself: how far sideways and how far down at every moment, with a band that says how sure it is. So an idea between the named laws runs as you drew it. Both were trained from scratch on drawings simulated by our own physics engine, shaken with the wobble of real pen strokes.
3. **It can say no.** When two laws are close, it shows both and asks. When nothing fits, it says so.
4. **The physics engine runs your law** (`app/engine.js`) in real sizes: a free throw, UK Highway Code braking distances, the Moon's real distance and speed. After the first world, you call each one before it runs. Newton also runs 20 other universes that fit your line and tells you how many end the same way.
5. **It guesses your next line.** For a ball rolling twice as fast, Newton commits to a guess, you draw, and it learns what one line couldn't show: whether your push lasts a set time or a set distance.
6. **A second look** (`app/ask.js`). A perfect drawing can hide a wrong idea, such as heavy things falling faster. Newton picks up to two more questions, the ones most likely to catch it, and shows the world where that idea breaks.
7. **A table you haven't seen.** At the end you draw the fall from a table twice as high, then see your first idea beside your last.

`app/inside.html` shows both networks reading live. `app/class.html` is for teachers: paste the class's codes and get a map of what everyone believes, the world to run first, and who to pair up. It has a made-up class to try. No accounts, no names, no server.

## Results
All drawings here are simulated, with wobble from real pen strokes. No people have been tested yet. We wrote down the tests and pass marks before training the reader (plans for [the networks](tests/plan/version-3.md) and for [the one-line reading](tests/plan/version-4.md)), and opened each final test once. Half of the reader's test strokes had also been used on practice drawings, so we scored it again on the other half: the verdict was the same, and the "ours" row below is from that cleaner run.

| Question | Newton | Compared with |
|---|---|---|
| Reading one of six plain ideas from one dragged line | 82.6% | 76.6% closest picture |
| Naming one of 12 laws, first choice right | 96.6% | 86.9% our older method, 68.3% closest picture |
| Recovering six kinds of motion it never trained on, average miss | 3.3 points | 4.4 smooth curve, 4.8 least squares, 4.9 nearest of 12 laws |
| How often its 80% band held the truth on those motions | 79% | 75% to 90% was the target |
| Calling a clearly different universe "ours" | 111 of 2,780 | 549 with the first network alone |
| Guessing lines it hasn't seen, after one line and after two | 8.7 cm, 2.6 cm | |
| Finding a hidden wrong idea with two questions | 94.7% | 86.0% random questions, 94.7% best fixed order |

What didn't work: from one line, Newton still reads 23% of correct but shaky drawings as some mistake. The closest picture does that to 54%, but it says "You got it" to fewer wrong lines (2.0% against 4.7%). Letting Newton choose the second line was no better than always asking for the fast ball. And because it is harder to fool, it also asks "Which ball is yours?" of more people who drew our universe correctly (221 of 600, against 64). Everything, weak spots included: [numbers.md](numbers.md).

## Run and check it
```
npm start                          # serves the app at http://localhost:8080
npm test                           # physics, network and question tests; Node 18 or newer, no installs
node tests/score.js final pen      # repeats the main result (also: normal, shaky, doodles)
node tests/curves.js final unfamiliar # recovering motions it was never trained on (also: named)
node tests/second.js final         # does a second line help, and does choosing it help?
node tests/questions.js final      # does choosing the next question help?
node tests/ideas.js final          # reading a plain idea from one line
node tests/path.js                 # walks the guided path; needs: npm i -g playwright
node tests/browser.js              # walks the lab
```
To train it again, see the first lines of the files in `train/`: `strokes.py`, then `make.js`, `train.py` and `export.py` for the reader, and the same three in `train/names/` for the network that names laws. Training takes about 35 minutes for both on a 4-core CPU, with Python, NumPy and JAX. No graphics card needed.

| Folder | What's in it |
|---|---|
| app/ | the whole site: index.html and path*.js (the guided path), ideas.js and lessons.js (its reading and physics), lab.html (the lab), engine.js (laws and worlds), net.js and weights.js (names a law), reader.js and reader-weights.js (recovers the motion), ask.js (the second look), code.js and class.* (class codes and the teacher page), scene.js and world3d.js (drawing), app.js and words.js (screens and sentences), inside.* (the How it works page) |
| train/ | makes the simulated drawings and trains both networks |
| tests/ | tests, the held-out results and what they were scored on |
| worlds3d/ | source of app/world3d.js |

To host it, upload the `app` folder anywhere that serves plain files.

## Credits
Pen strokes from Google's Quick, Draw! dataset (CC BY 4.0), three.js (MIT) and the National Park typeface (OFL). Every source, for data and for facts: [CREDITS.md](CREDITS.md).

## License
[MIT](LICENSE) for our code. The font and the pen strokes keep their own licenses.
