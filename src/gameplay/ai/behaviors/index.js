// NPC behaviours by name (brain.kind): each module exports { defaults (tuning), initial (state), update(ctx) ->
// next state }. update writes only the NPC's Intent (through ai/steer.js); NpcBrainSystem runs it every step.
import * as scared from './scared.js';

export const BEHAVIORS = { scared };
