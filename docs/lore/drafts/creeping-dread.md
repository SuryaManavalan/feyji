# Draft: the creeping dread

Status: design draft, 2026-12-27; build steps 1 and 2 are in the game ([how](../../wiki/concepts/dread.md)), the rest is not. (proposed) throughout. Tone rules: [cosmic horror](../themes/cosmic-horror.md).
Asked for: not only at the end. Every now and then the player should feel creepy, realise these are *real cannibals*, and have it creep
in and out like something at the back of the mind.

## The shape
One hidden value, `dread` (0-1), as a service. Views read it; nothing displays it.

- **Floor:** rises a little with each kill (0 to about 0.25), jumps after the last, goes to 0 when the shrine is done.
- **Swell:** a moment pushes it up over 4-8 s, holds, and lets go over 10-20 s. Slow enough that the player isn't sure when
  it started.
- **Rarity is the effect.** At least 70-120 s between swells, never the same moment twice running, none in a fight or just
  after a death. About one chance in three passes with nothing, so no place is reliably scary.
- **It ends with relief:** the music comes back in full and the birds restart. The jolly game is the contrast.

## What every swell does (felt, not noticed)
| | how | cost |
|---|---|---|
| Birds and insects thin out, then stop | `AmbienceSystem`: scale beds, skip calls | small |
| The drone sags about a third of a semitone and drifts back | detune on the drone's source in `Music.js`; it has no beat, so it can't fall out of step | small |
| Melodies turn sour | every tune is written as steps of one scale (`synth.py` `SCALE` 0 2 4 7 11). Render a second set at 0 2 3 6 11: the same tunes with the third and fifth lowered, which spells a diminished chord. Drone and bass need the lowered fifth too | medium: rendering, about twice the music files |
| Edges close in | colour drains and darkens from the rim inward, with slow, uneven movement in it: one small shader pass after bloom. The world folds into patterns with it (built 2026-12-27) | medium |

Tunes change only every 8 bars (about 14.5 s), so quick swells use the drone and birds; the sour set is for long ones and
the walk to the shrine.

## Moments (noticed)
**Being watched**
- Your footsteps stop, and one more step lands behind you. (`WorldSounds`; cheap, and probably the best on this list)
- A stick watcher you passed is facing you when you look back. Only moves while off screen.
- An islander stands in the open, far off, not hiding, not running. It looks at you with its head tilted and walks away.

**They are people** (this is where "real cannibals" lands)
- From the camp, before you see it: someone humming, tender, like to a child. It stops when you step on a twig.
- An islander turning the spit, unhurried, tasting. It offers some to the one beside it.
- Places laid in a circle round the pit, one more than there are islanders.
- By the bones, things that were somebody's: an oar, a Tamil earring, a very small sandal.
- One you wounded stops screaming and speaks: quiet, level, in its own tongue, as if explaining.

**It is in you** (rare early, common after the last kill)
- After a kill, for a third of a second, the prompt under the crosshair reads `E  Eat`. Later it stays longer. It is drawn
  exactly like every other prompt.
- The health bar shows a little more missing than there is, but only beside a body.
- Hit sounds in the reward ladder turn slightly wet and slightly nicer.

## The walk to the shrine
Dread no longer lets go. The stages follow the distance left, not a clock, and nothing can be failed.
1. **Clear.** Sounds sharpen and colours are richer. It feels *good*. The music is only the drone.
2. **Sensible.** The sour tunes. The prompt offers things: `Rest a while`, `They will understand`.
3. **Large.** The horizon sits too high. Something behind the sky turns with you. The path seems longer; it isn't.
4. **Seated.** The stone drops. One full second of silence, then one real bird.

## Rules
- Never remark on it: no text, icon, achievement or hero line.
- Suggest, don't show gore.
- An options switch for screen effects, visions that fade and never strobe, for people who get ill or are sensitive.
- Must stay cheap: no extra scene renders; the screen pass off on `low`, where sound carries it.

## Build order
1. `dread` service (floor, swells, cooldowns) with a headless test, and a debug key to force a swell.
2. Birds, drone sag, extra footstep, screen edges. **Stop and play it.** If this doesn't creep, nothing later will save it.
3. Turning watchers, the distant islander, camp humming, the `Eat` flicker.
4. Sour music set, new dialogue, Sattan in the yard, the walk.
5. Camp scenes that need new clips (tending the spit) and props (oar, earring, sandal).

## For the user to decide
- **What happens if the player presses `Eat`?** Suggestion: it works. It heals fully and feels wonderful, dread's floor rises for
  good, and the crew are different with you afterwards. Nobody ever mentions why.
