# Kat’s first solo

A replay of Kat’s first solo flight in N84DL at Oakland (KOAK) on November 28, 2026.
Published at https://katsfirstsolo.com/ through GitHub Pages.

One continuous experience: the airplane flies its recorded ADS-B track over a 3D map of
Oakland, slowing to real time for every radio call, cockpit-film excerpt and ramp clip, and
flying through the quiet stretches in between. Nick, the instructor, gets out at the run-up
and waits (visibly) until Tower spots him walking back.

The radio sequence contains 58 calls attributed to N84DL and three adjacent pilot clips near
the solo departure that the provider did not attribute or transcribe. Their descriptive labels
are inferred from the surrounding Tower replies; the original audio plays in the replay.

## Layout

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | Page shell and styles |
| `js/story.js` | Who said what, chapters, the non-radio moments, Nick’s moods |
| `js/scene.js` | three.js stage: terrain, track, Cessna, camera, map labels |
| `js/app.js` | The player: clock, audio, timeline, radio log, collection |
| `js/nick.js` | Nick’s cartoon (SVG) |
| `data.js` | ADS-B track, radio call list, media list |
| `calls-meta.js` | Clip durations and waveform bars — rebuild with `python3 tools/build_meta.py` |
| `elevation.js` | USGS 3DEP elevation grid |
| `map/` | USGS aerial imagery (whole area + a sharper airport inset, two sizes each) |
| `map-image.js` | Embedded low-res aerial, used only when the page is opened from `file://` |
| `clips/`, `media/` | Original radio clips, cockpit film, ramp footage, score |

No build step. Preview locally with `python3 tools/serve.py` (it supports HTTP range requests,
which the cockpit film needs to seek). The About panel on the page explains the data caveats.
