/* Every sentence that depends on a law or a result. Plain words, short lines. */
(function (root) {
  'use strict';
  const m = (x) => `${x < 10 ? x.toFixed(1) : Math.round(x)} m`;
  const span = (days) => days >= 1 ? `${days.toFixed(1)} days` : days * 24 >= 1.5 ? `${Math.round(days * 24)} hours` : `${Math.max(1, Math.round(days * 1440))} minutes`;

  // Who thought so before. Each line has a source in CREDITS-product.md.
  const COMPANY = {
    'keep-accel': 'Galileo worked this out around 1609: sideways motion and falling, both at once.',
    'fade-wait': 'Daniel Santbech drew cannonballs this way in 1561. He knew better, but it made the sums easier.',
    'fade-accel': 'You have company. In one study of 135 students, about 22% drew a curve that ends straight down.',
  };

  const START = {
    basketball: ['Same shot, your law', 'In a real gym, this free throw goes in.'],
    car: ['Both cars brake at the line', 'One is going 30 mph, the other 60. The dotted marks show where real cars stop.'],
    moon: ['One month for your Moon', 'It starts where the real one is, at its real speed.'],
  };

  const RESULT = {
    basketball(law, r) {
      const s = law.sideways;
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
      if (r.kind === 'hit') return [`The Moon hits Earth in ${span(r.days)}`, s === 'quit'
        ? 'In your universe, motion ends when nothing carries it. Nothing carries the Moon.'
        : 'In your universe, motion gets used up. The real Moon has kept moving for over four billion years.'];
      if (r.kind === 'still') return ['The Moon hangs still', 'In your universe, its motion ended and Earth\u2019s pull barely moves it. The real Moon laps Earth every 27 days.'];
      if (s === 'grow') return [`The Moon is gone in ${span(r.days)}`, 'In your universe, something keeps pushing, so it shot away.'];
      return ['The Moon drifts away', 'In your universe, a pull only sets a speed. Earth\u2019s pull out there is tiny, so the Moon\u2019s path barely bends.'];
    },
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

  root.WLWords = { START, RESULT, DIAL, HINT, PROBLEM, UNKNOWN, COMPANY, GUESS };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module === 'object' && module.exports) module.exports = globalThis.WLWords;
