// NPC behaviours by name (brain.kind): each module exports { defaults (tuning), initial (state), update(ctx) ->
// next state }. update writes only the NPC's Intent (through ai/steer.js); NpcBrainSystem runs it every step.
import * as scared from './scared.js';
import * as fighter from './fighter.js';
import * as darter from './darter.js';
import * as shade from './shade.js';

export const BEHAVIORS = { scared, fighter, darter, shade };
