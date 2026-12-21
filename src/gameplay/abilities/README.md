# Movement abilities

Each ability is a module exporting `{ name, update(ctx) }`; `MovementSystem` runs them in `ABILITIES` order
(`index.js`) every fixed step, after it has computed the step context:

| ctx field | meaning |
|---|---|
| `game`, `id` | the game and the entity |
| `intent`, `mover`, `body`, `motion`, `t` | components (Intent, Mover, CharacterController, MotionData) and the tuning table |
| `h` | fixed step (s) |
| `dir`, `mag` | world wish direction (unit) and stick magnitude |
| `aimYaw`, `rel` | aim yaw (rad) and wish direction relative to it |
| `attacking`, `grip` | combat / equipment state |

An ability that takes over the body for the step (mantle) returns `'exclusive'`; later abilities and the
regular movement are skipped. Abilities communicate with presentation only through events on `game.events`
(`slide.start`, `mantle.start`, `jump.start`...), never by touching models or animators, so the same code runs
for NPCs, remote players and a headless server.
