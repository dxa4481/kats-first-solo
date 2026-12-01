/* Kat's first solo — the story: who said what, the chapters, the moments, and Nick's mood. */
(() => {
  const KFS = (window.KFS = window.KFS || {});
  const d = window.SOLO_DATA;
  const meta = window.SOLO_CALL_META || [];

  /* Pacific Standard Time (UTC−8) on 28 Nov 2026 → epoch seconds. */
  const at = (h, m, s = 0) => Date.UTC(2026, 10, 28, h + 8, m, s) / 1000;
  const NOON = at(12, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  /* "2:31:07" / "2:31 PM" without allocating a formatter every frame. */
  function clock(t, secs = true, suffix = false) {
    const total = Math.max(0, Math.floor(t - NOON));
    const h = Math.floor(total / 3600) || 12;
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${h}:${pad(m)}${secs ? ':' + pad(s) : ''}${suffix ? ' PM' : ''}`;
  }

  /* Speakers were separated by voice pitch (Kat ≈ 215 Hz, controllers ≈ 100–130 Hz)
     and checked against the phraseology. Index = position in data.js. */
  const KAT = new Set([0, 5, 7, 9, 11, 13, 15, 17, 19, 21, 22, 24, 26, 31, 33, 35, 37, 39, 41, 43, 46, 47, 51, 55]);
  const who = (i, c) => c.speaker_role || (i === 1 ? 'ground' : i === 44 ? 'unknown' : KAT.has(i) ? 'kat' : 'tower');
  const SPEAKER = { kat: 'Kat', tower: 'Oakland Tower', ground: 'Oakland Ground', unknown: 'On frequency' };

  /* Light, obvious fixes to the automated transcript (place name, callsign, digits). */
  const tidy = (text) =>
    text
      .replace(/Colosseum/g, 'Coliseum')
      .replace(/^5084DL$/, '500, 84DL')
      .replace('Cessna 83DL', 'Cessna 84DL')
      .replace(/^Inintelligible$/, '(unreadable)')
      .replace('J S X', 'JSX')
      .replace('thats', 'that’s')
      .replace('remain remain', 'remain')
      .replace('let me let me', 'let me')
      .replace(/'/g, '’');

  const calls = [];
  d.calls.forEach((c, i) => {
    const prev = d.calls[i - 1];
    if (prev && prev.audio === c.audio) return; // same capture listed twice by the provider
    const dur = meta[i] ? meta[i].dur : 4;
    const role = who(i, c);
    calls.push({
      kind: 'radio',
      i,
      who: role,
      speaker: c.speaker_label || SPEAKER[role],
      text: tidy(c.text),
      audio: c.audio,
      bars: meta[i] ? meta[i].bars : [],
      dur,
      e: c.t, // provider timestamps mark the END of each transmission
      s: Math.max(d.start, c.t - dur),
    });
  });
  calls.sort((a, b) => a.s - b.s);

  /* Key flight events, read off the ADS-B track. */
  const EV = {
    firstTakeoff: at(14, 29, 30),
    lastDualLanding: at(14, 54, 38),
    nickOut: at(14, 59, 10),
    soloRoll: at(15, 2, 19),
    soloAirborne: at(15, 3, 19),
    soloLandings: [at(15, 7, 13), at(15, 15, 4), at(15, 19, 13), at(15, 23, 13)],
    nickWalks: at(15, 23, 40),
  };

  const chapters = [
    { t: at(14, 19, 0), title: 'The first call', blurb: 'Kat calls Oakland Ground from Signature and asks to taxi.' },
    { t: at(14, 27, 54), title: 'Up into the pattern', blurb: 'Cleared for takeoff, runway 28R. Nick is in the right seat.' },
    { t: at(14, 34, 58), title: 'Circles over the Coliseum', blurb: 'Tower asks for two left 360s to make room for arriving jets.' },
    { t: at(14, 43, 33), title: 'Lap after lap', blurb: 'Three more trips around the pattern with Nick.' },
    { t: at(14, 52, 46), title: 'Full stop, taxi back', blurb: 'The last landing with an instructor aboard.' },
    { t: EV.nickOut, title: 'Nick gets out', blurb: 'At the run-up area, the right seat empties.', nick: true },
    { t: at(15, 0, 55), title: 'The first solo request', blurb: 'A recovered pilot clip plays here. Its words were not reliably transcribed.' },
    { t: at(15, 1, 51), title: 'Kat goes solo', blurb: 'Cleared for takeoff. This time she is alone.', solo: true },
    { t: at(15, 9, 22), title: 'A 360, alone', blurb: 'Tower sends her around the Coliseum for spacing.' },
    { t: at(15, 10, 59), title: 'Follow the Gulfstream', blurb: 'Extend downwind. Caution, wake turbulence.' },
    { t: at(15, 20, 46), title: '“This will be a full stop”', blurb: 'One more approach, and then she is done.' },
    { t: at(15, 23, 13), title: 'Back on the ground', blurb: 'Four solo landings. N84DL rolls out on 28R.' },
    { t: at(15, 24, 1), title: 'So, where’s Nick?', blurb: 'Tower goes looking for the instructor.' },
  ];

  /* Moments between the radio calls. Cockpit film is timed to the track; ramp footage is not. */
  const RAMP = 'Filmed from the ramp that afternoon · exact moment not recorded';
  const extras = [
    { kind: 'photo', s: at(14, 45, 50), dur: 5.5, media: 15, title: 'Seen from the ramp', note: 'Photo from that afternoon · exact moment not recorded' },
    { kind: 'nick', s: EV.nickOut, dur: 11, title: 'Nick gets out' },
    { kind: 'cockpit', s: at(15, 2, 58), dur: 20, title: 'Alone in the cockpit', note: 'Kat’s cockpit camera · synced to the flight' },
    { kind: 'clip', s: at(15, 6, 52), media: 7, title: 'On final', note: RAMP },
    { kind: 'cockpit', s: at(15, 9, 34), dur: 12, title: 'The view from her seat', note: 'Kat’s cockpit camera · synced to the flight' },
    { kind: 'photo', s: at(15, 12, 20), dur: 5.5, media: 17, title: 'Sharing the sky with jets', note: 'Photo from that afternoon · exact moment not recorded' },
    { kind: 'clip', s: at(15, 14, 45), media: 3, title: 'Touch and go', note: RAMP },
    { kind: 'clip', s: at(15, 19, 0), media: 1, title: 'Rolling past the hangars', note: RAMP },
    { kind: 'cockpit', s: at(15, 22, 55), dur: 30, title: 'The last landing', note: 'Kat’s cockpit camera · synced to the flight' },
    { kind: 'clip', s: at(15, 24, 40), media: 13, title: 'Taxiing in', note: RAMP },
  ];
  extras.forEach((m) => {
    if (m.kind === 'clip') m.dur = d.media[m.media].duration;
    m.e = m.s + m.dur;
  });

  const moments = calls.concat(extras).sort((a, b) => a.s - b.s);
  moments.forEach((m, n) => (m.n = n));

  /* Nick's inner life is, of course, invented. */
  const nickMoods = [
    [EV.nickOut, 'Out of the airplane. Not happy about it.'],
    [at(15, 0, 25), 'Arms crossed. Pretending not to watch.'],
    [EV.soloRoll, 'She’s rolling. He has stopped breathing.'],
    [EV.soloAirborne, 'Wheels up. Face: still red.'],
    [at(15, 5, 20), 'Pacing the run-up.'],
    [EV.soloLandings[0], 'One landing. He counted.'],
    [at(15, 9, 26), 'A 360?! Veins: visible.'],
    [at(15, 11, 57), '“Caution wake turbulence.” Steam: visible.'],
    [EV.soloLandings[1], 'Two landings. Still pacing.'],
    [EV.soloLandings[2], 'Three. Checking his watch.'],
    [at(15, 20, 53), '“Full stop.” Finally.'],
    [EV.soloLandings[3], 'Down safe. He will deny smiling.'],
    [at(15, 24, 5), 'Tower is looking for him.'],
    [at(15, 24, 36), 'Spotted: walking back.'],
  ];
  const nickMood = (t) => {
    let line = nickMoods[0][1];
    for (const [when, text] of nickMoods) if (t >= when) line = text;
    return line;
  };

  function phase(t) {
    if (t < EV.firstTakeoff) return { key: 'dual', label: 'Taxi out · with Nick' };
    if (t < EV.lastDualLanding) return { key: 'dual', label: 'Pattern work · with Nick' };
    if (t < EV.nickOut) return { key: 'dual', label: 'Taxi back · with Nick' };
    if (t < EV.soloRoll) return { key: 'handoff', label: 'Right seat: empty' };
    if (t < EV.soloLandings[3]) return { key: 'solo', label: 'Kat · flying solo' };
    return { key: 'solo', label: 'Solo complete' };
  }

  KFS.story = { at, clock, calls, chapters, extras, moments, EV, nickMood, phase, start: d.start, end: d.end };
})();
