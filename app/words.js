/* Every sentence that depends on a law or a result. Plain words, short lines. */
(function (root) {
  'use strict';
  const m = (x) => `${x < 10 ? x.toFixed(1) : Math.round(x)}\u00a0m`; // the number and its unit stay on one line
  const span = (days) => days >= 1 ? `${days.toFixed(1)} days` : days * 24 >= 1.5 ? `${Math.round(days * 24)} hours` : days * 1440 >= 1.5 ? `${Math.round(days * 1440)} minutes` : 'about a minute';

  // Who thought so before. Each line has a source in CREDITS-product.md.
  const COMPANY = {
    'keep-accel': 'Galileo worked this out around 1609: sideways motion and falling, both at once.',
    'fade-wait': 'Daniel Santbech drew cannonballs this way in 1561. He knew better, but it made the sums easier.',
    'fade-accel': 'You have company. In one study of 135 students, about 22% drew a curve that ends straight down.',
    'keep-accel-carry': 'Ptolemy used this idea around 150 AD to argue that Earth can\u2019t be spinning.',
    'keep-accel-heavy': 'You have company. In one study, about four out of five of 110 physics students thought so.',
    'keep-accel-curl': 'You have company. In one study, 30% of 48 college students drew a curve too.',
  };

  const START = {
    basketball: ['Same shot, your law', 'In a real gym, this free throw goes in.'],
    car: ['Both cars brake at the line', 'One is going 30 mph, the other 60. The marks on the road show where real cars stop.'],
    moon: ['One month for your Moon', 'It starts where the real one is, at its real speed.'],
    jump: ['Jump straight up at the equator', 'The ground there moves east at 465 meters a second.'],
    feather: ['Hammer and feather, on the Moon', 'Apollo 15 did this in 1971. No air, so nothing slows the feather.'],
    hammer: ['Hammer throw, seen from above', 'The thrower spins, then lets go. A legal throw lands in the wedge.'],
  };

  const RESULT = {
    basketball(law, r) {
      const s = law.sideways;
      if (law.rule === 'heavy') return [r.miss === null || r.miss < 0 ? 'The shot falls short' : 'The shot misses', 'In your universe, heavy things fall faster. A basketball outweighs the table ball, so it drops too soon.'];
      if (r.kind === 'in') return ['It goes in', 'Your law keeps a shot that works in a real gym.'];
      if (s === 'quit') return ['The shot drops at your feet', 'In your universe, motion ends when nothing carries it. The throw ended at your fingertips.'];
      if (s === 'grow') return ['The ball takes off', 'In your universe, something keeps pushing. The shot sped up and never came back.'];
      if (r.kind === 'never') return ['The ball never comes down', 'In your universe, weight only picks a falling speed. Here that is slower than the throw goes up.'];
      if (s === 'fade') return [`The shot dies ${m(Math.max(0.1, r.landX))} out`, 'In your universe, motion gets used up. The hoop is 4.2 m away.'];
      if (law.falling === 'wait') return ['The shot sails long', 'In your universe, weight waits. The ball flew straight before it began to curve.'];
      return ['The shot misses', 'The same aim goes in under our law.'];
    },
    car(law, r) {
      const [a, b] = r.cars, s = law.sideways;
      if (r.outcome === 'kept') return ['Both cars stop at their marks', 'Twice the speed took four times the road: 14 m, then 55 m.'];
      if (s === 'quit') return ['The cars stop dead', 'In your universe, motion ends when nothing drives it. Real cars need 14 m and 55 m.'];
      if (s === 'grow') return ['The cars speed up', 'In your universe, something keeps pushing. The brakes lose.'];
      if (a.stop === null || b.stop === null) return ['The brakes never win', 'In your universe, a push only changes speed once. The brakes took off about 3 mph, then the cars rolled on.'];
      if (s === 'fade') return [`Stopped after ${m(a.stop)} and ${m(b.stop)}`, 'In your universe, motion gets used up, so the cars hardly needed brakes. Real cars need 14 m and 55 m.'];
      return ['Both cars miss their marks', `In your universe, a push waits before it works. The cars stopped at ${m(a.stop)} and ${m(b.stop)}.`];
    },
    moon(law, r) {
      const s = law.sideways;
      if (r.outcome === 'kept') return law.falling === 'wait'
        ? ['Your Moon stays up', 'A short wait hardly matters over a month. This law breaks somewhere else.']
        : ['The Moon comes back around', 'It keeps moving, and Earth keeps bending its path. One lap takes 27 days.'];
      if (law.rule === 'heavy' && r.kind === 'hit') return [`The Moon hits Earth in ${span(r.days)}`, 'In your universe, heavy things fall faster. Nothing you know is as heavy as the Moon.'];
      if (law.rule === 'curl') return r.kind === 'hit' ? [`The Moon hits Earth in ${span(r.days)}`, 'In your universe, motion keeps its curve, and Earth bends it even more.']
        : ['The Moon swoops in', `In your universe, motion keeps its curve, and Earth bends it even more. The Moon dives to ${Math.round(100 * r.nearest)}% of its distance and back.`];
      if (r.kind === 'hit') return [`The Moon hits Earth in ${span(r.days)}`, s === 'quit'
        ? 'In your universe, motion ends when nothing carries it. Nothing carries the Moon.'
        : 'In your universe, motion gets used up. The real Moon has kept moving for over four billion years.'];
      if (r.kind === 'still') return ['The Moon hangs still', 'In your universe, its motion ended and Earth\u2019s pull barely moves it. The real Moon laps Earth every 27 days.'];
      if (s === 'grow') return [`The Moon is gone in ${span(r.days)}`, 'In your universe, something keeps pushing, so it shot away.'];
      return ['The Moon drifts away', 'In your universe, a pull only sets a speed. Earth\u2019s pull out there is tiny, so the Moon\u2019s path barely bends.'];
    },
    jump(law, r) {
      return r.outcome === 'kept' ? ['You land where you left', 'You were moving with the ground, and you still are in the air.']
        : [`You land ${m(-r.shift)} to the west`, `In your universe, you lose the motion you shared with the ground. It slid away for ${r.seconds.toFixed(1)} seconds.`];
    },
    feather(law, r) {
      return r.outcome === 'kept' ? ['They land together', 'That is what the astronauts saw. Weight adds the same speed to both.']
        : [`The hammer wins by ${r.gap.toFixed(1)} seconds`, 'In your universe, heavy things fall faster. On Apollo 15, both hit the ground together.'];
    },
    hammer(law, r) {
      if (r.outcome === 'kept') return [`It lands ${m(r.far)} out, in the wedge`, 'Once it is let go, nothing bends its path to the side.'];
      if (r.kind === 'circles') return ['The hammer comes back around', `In your universe, motion keeps its curve. It never gets more than ${m(r.farthest)} from the thrower.`];
      return ['The hammer flies out sideways', `In your universe, circling things fly outward. It lands ${Math.round(r.off)}\u00b0 off the middle, and the wedge ends at 17\u00b0.`];
    },
  };

  // The second look: one question for each wrong idea a table drop can hide.
  const PROBE = {
    runner: {
      ask: 'Where does it land?', say: 'You\u2019re rolling on a skateboard. You let go of a ball, without throwing it. Draw its path to the floor.',
      right: ['It lands right beside you', 'The ball was moving with you, and it still is on the way down. Our universe does that too.'],
    },
    weights: {
      ask: 'Where is the small ball?', say: 'Two solid iron balls are let go together. One is about 16 times heavier, and it has just landed. Tap where the small one is now.',
      right: ['They land together', 'Weight pulls harder on the big one, but there is more of it to move. Our universe does that too.'],
    },
    string: {
      ask: 'Where does the ball go?', say: 'You\u2019re looking down at a ball circling on a string. The string snaps. Draw the path the ball takes next.',
      right: ['It goes straight on', 'With no string to bend its path, the ball keeps the direction it had. Our universe does that too.'],
    },
  };
  const WHY = {
    first: 'One falling ball can\u2019t show everything. Of my three checks, this one looks most likely to catch a hidden wrong idea.',
    slip: 'Your first line changed the ball\u2019s motion in the air, so I\u2019m checking motion somewhere else.',
    second: 'One more. I picked it from what\u2019s left, going by your last answer.',
    again: 'Same question, another try.',
    extra: 'The one check I haven\u2019t used yet.',
  };
  const PROBE_PROBLEM = {
    short: 'That line is very short. Start at the ball and draw a longer one.', start: 'Start your line at the ball.',
    floor: 'Keep going, all the way to the floor.', wild: 'I can\u2019t follow that line. Draw it once more, a bit smoother.',
  };

  // What a changed dial shows. The mark on the tab stays with the standard test.
  const DIAL = {
    basketball: (r) => r.kind === 'in' ? ['You scored', 'Your aim works in this universe. In a real gym, the first shot goes in too.']
      : [{ short: 'Short', long: 'Long', rim: 'Off the rim', board: 'Off the board', never: 'Still flying' }[r.kind] || 'Missed', 'Change the aim and it shoots again.'],
    car: (r) => { const [a, b] = r.cars; const s = (c) => c.stop === null ? 'never stopped' : `stopped at ${m(c.stop)}`;
      return r.outcome === 'kept' ? RESULT.car({ sideways: 'keep' }, r) : [`30 mph ${s(a)}, 60 mph ${s(b)}`, 'Can one set of brakes reach both marks?']; },
    moon: (r) => r.kind === 'hit' ? [`Hits Earth in ${span(r.days)}`, 'Can any speed keep it up?'] : r.kind === 'still' ? ['The Moon hangs still', 'Does any speed get it moving?'] : r.kind === 'left' || r.kind === 'drift' ? ['The Moon leaves', 'Try another speed.'] : r.outcome === 'kept' ? ['The Moon stays up', 'A steady circle.'] : ['A stretched orbit', 'It still comes back around.'],
  };

  const GUESS = { orbit: 'keep circling', hit: 'fall to Earth', left: 'fly away' };

  // A question about their own evidence, never the answer.
  const HINT = {
    quit: 'Your ball lost its sideways motion at the edge. What took it away?',
    fade: 'Your ball ran out of sideways motion. What used it up?',
    grow: 'Your ball gained sideways speed in the air. What was pushing it?',
    steady: 'Your ball fell the same distance every flash. Is that how falling feels from higher up?',
    wait: 'Your ball waited before it fell. What held it up?',
    carry: 'Your ball lost the motion it shared with you. What took it away?',
    heavy: 'Your heavy ball won. Now glue the light one to it. Does the pair fall faster, or does the light one hold it back?',
    curl: 'Your ball kept curving after the string snapped. What was still pulling on it?',
    out: 'Your ball flew outward. Which way was it already moving when the string snapped?',
  };

  const PROBLEM = {
    short: 'That line is very short. Draw from the ball to the floor.',
    start: 'Start your line at the ball.',
    floor: 'Keep going, all the way to the floor.',
  };

  const UNKNOWN = {
    up: 'Your ball climbs partway down. Nothing in my 12 laws lifts it.',
    back: 'Your ball turns back on itself. None of my 12 laws does that.',
    nofit: 'Your line and your flashes don\u2019t match any of my 12 laws closely enough.',
    many: 'Your drawing fits several laws about equally well. I won\u2019t guess.',
    input: 'I need a line to the floor and three flashes.',
  };

  root.WLWords = { START, RESULT, DIAL, HINT, PROBLEM, UNKNOWN, COMPANY, GUESS, PROBE, WHY, PROBE_PROBLEM };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module === 'object' && module.exports) module.exports = globalThis.WLWords;
