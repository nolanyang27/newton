# Newton: draw your universe

Draw how you think a ball falls off a table. Newton works out which law of motion your drawing implies, then runs whole worlds on that law: a free throw, two braking cars, the Moon. Watch your idea break, change it, and try again until the sky turns blue.

**Try it live: [newton-universe.vercel.app](https://newton-universe.vercel.app)**

## Try it in 30 seconds
1. Open the live link, or `app/index.html` from this repository, in any modern browser. There is nothing to install.
2. Press **Cartoon cliff**, then **Find my law**, then **Live in it**.
3. Now draw what you really think happens.

Everything runs in your browser. Your drawing never leaves your device.

## How it works
1. **You draw a line and tap three camera flashes.** A line shows where the ball goes. The flashes add when.
2. **A neural network reads it** (`app/net.js`). It gives the chance of each of 12 laws, and the chance that none fits. It was trained from scratch on 3.9 million drawings simulated by our own physics engine, shaken with the wobble of real pen strokes. While you draw, it rules out universes among 400.
3. **It can say no.** When two laws are close, it shows both and asks. When nothing fits, it says so.
4. **The physics engine runs your law** (`app/engine.js`) in real sizes: a free throw, UK Highway Code braking distances, the Moon's real distance and speed.
5. **A second look** (`app/ask.js`). A perfect drawing can hide a wrong idea, such as heavy things falling faster. Newton picks up to two more questions, the ones most likely to catch it, and shows the world where that idea breaks: a jump at the equator, a hammer and a feather on the Moon, or a hammer throw.

The page `app/inside.html` shows the network reading live.

## Results
First choice right on 3,000 held-out simulated drawings per row, opened once after training ended:

| Test | Neural network | Our older hand-built method | Closest picture of each law |
|---|---|---|---|
| Wobble from real pen strokes | **96.6%** | 86.9% | 68.3% |
| Normal hand | **98.4%** | 94.8% | 78.1% |
| Very shaky hand | **86.2%** | 79.3% | 67.3% |

It turned away 598 of 600 scribbles that follow no law. Without the three flashes, the first row drops to 59.0%.

Every score comes from simulated drawings, not from people. Details, counts and how to repeat each one: [numbers.md](numbers.md).

How we plan to test it with students, with sample sizes and stop rules: [classroom-trial-plan.md](classroom-trial-plan.md). None of it has run yet.

## Run and check it
```
npm start                          # serves the app at http://localhost:8080
npm test                           # physics, network and question tests; Node 18 or newer, no installs
node tests/score.js final pen      # repeats the main result (also: normal, shaky, doodles)
node tests/questions.js final      # does choosing the next question help?
node tests/browser.js              # drives the page; needs: npm i -g playwright
```
To train it again, see the first lines of the files in `train/`: `strokes.py`, then `make.js`, `train.py` and `export.py`. Training takes about 15 minutes on a 4-core CPU, with Python, NumPy and JAX. No graphics card needed.

| Folder | What's in it |
|---|---|
| app/ | the whole site: engine.js (laws and worlds), net.js and weights.js (the network), ask.js (the second look), scene.js and world3d.js (drawing), app.js and words.js (screens and sentences), inside.* (the How it works page) |
| train/ | makes the simulated drawings and trains the network |
| tests/ | tests, the held-out results and what they were scored on |
| worlds3d/ | source of app/world3d.js |

To host it, upload the `app` folder anywhere that serves plain files.

## Credits
Pen strokes from Google's Quick, Draw! dataset (CC BY 4.0), three.js (MIT) and the National Park typeface (OFL). Every source, for data and for facts: [CREDITS.md](CREDITS.md).

## License
[MIT](LICENSE) for our code. The font and the pen strokes keep their own licenses.
