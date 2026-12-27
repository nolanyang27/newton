# Wrong Law
Live in the universe you just drew.

Draw how you think a ball falls off a table. Tap where it is at three camera flashes. Wrong Law works out which of 12 laws of motion your drawing implies, then runs a basketball shot, two braking cars and the Moon on that law. Watch your idea break, change it, and try again until the sky turns blue.

## Run it
Open `app/index.html` in any modern browser. There is nothing to install and nothing leaves your device.

To host it, upload the `app` folder anywhere that serves plain files. Then change `preview.jpg` in the `og:image` line of index.html to its full address, so shared links show the picture.

## How it reads a drawing
1. **Two questions.** A line shows where the ball goes, not when. The three flashes add the time.
2. **Twelve laws.** Each law answers two questions. What happens to motion: it keeps going, runs out, ends at once, or keeps building. What weight does: adds speed, sets one speed, or waits.
3. **Averaging, not best fit.** Each law is scored by how well its whole family of shapes explains the drawing on average. A flexible law can't win just by bending to fit.
4. **It can say no.** When two laws are close, it shows both and asks. When nothing fits, it says so.

The worlds use the law exactly as read, with real sizes: a free throw, UK Highway Code braking distances and the Moon's real distance and speed.

## Check it
```
npm test                 # engine tests, Node 18 or newer, no installs
node tests/score.js final 250   # the results in numbers.md
node tests/browser.js    # drives the page; needs: npm i -g playwright
```

| File | What it does |
|---|---|
| app/engine.js | laws, worlds, inference |
| app/scene.js, app/styles.css | everything you see |
| app/app.js, app/words.js | screens, input, sentences |
| tests/ | tests, the simulated hand, the baseline, results |
| numbers.md | every measured number and how to reproduce it |
