# Test plan: reading a plain idea from one line
Written before the test set was opened. Seed 44120617, opened once, code frozen at git tag `ideas-frozen`.

The guided path asks for one dragged line and nothing else: no taps, no timing. It has to say which of six plain ideas the line shows: right, stops, runs out, waits, steady, or drops then shoots forward.

- **Drawings:** 3,000 simulated lines, 500 for each idea, with real pen wobble at 1 to 3 times its size, from the 3,000 pen strokes that practice never touched.
- **Compared with:** the closest of 1,200 clean example pictures.

## Pass marks
1. Right idea on at least 78% of lines.
2. At least 3 points better than the closest picture.
3. At most 8% of wrong lines told "You got it".

Practice result: 82.0%, 76.9% for the closest picture, and 6.1%. In practice the closest picture says "You got it" to fewer wrong lines (2.9%), so we expect to be worse there and will say so.
If a mark fails, we report it as failed.
