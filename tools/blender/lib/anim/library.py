"""Cycle registry (name -> procedural table or clip definition), defaults, motion-parameter merge."""
from .procedural import WALK, RUN, IDLE, ATTACK_PUNCH, ATTACK_SWING, ATTACK_THRUST, JUMP, TALK
from .clips import (source_file, CLIP_IDLE, CLIP_WALK, CLIP_RUN, CLIP_JUMP_UP, CLIP_JUMP_LAND, CLIP_SLASH,
                    CLIP_PUNCH, CLIP_JAB_L, CLIP_BACKSLASH, CLIP_DRAW, CLIP_BOW_DRAW, CLIP_BOW_AIM, CLIP_BOW_AIM_UP,
                    CLIP_BOW_AIM_DOWN, CLIP_BOW_SHOOT, CLIP_THROW, DIRECTIONAL, MOVES, ZOMBIE, ACTING)


def available(name):
    """A cycle can be baked: procedural, or its source clip is on disk."""
    c = CYCLES.get(name)
    return c is not None and bool('source' not in c or source_file(c['source']))


CYCLES = {'walk': CLIP_WALK, 'run': CLIP_RUN, 'idle': CLIP_IDLE, 'jump_up': CLIP_JUMP_UP, 'jump_land': CLIP_JUMP_LAND,
          'attack': CLIP_PUNCH, 'attack2': CLIP_JAB_L, 'attack_slash': CLIP_SLASH, 'attack_backslash': CLIP_BACKSLASH, 'attack_punch_proc': ATTACK_PUNCH, 'draw': CLIP_DRAW,
          'ranged_draw': CLIP_BOW_DRAW, 'ranged_aim': CLIP_BOW_AIM, 'ranged_aim_up': CLIP_BOW_AIM_UP,
          'ranged_aim_down': CLIP_BOW_AIM_DOWN, 'ranged_shoot': CLIP_BOW_SHOOT, 'throw': CLIP_THROW,
          # procedural library (still available, e.g. for characters without clips)
          'walk_proc': WALK, 'run_proc': RUN, 'idle_proc': IDLE, 'talk': TALK, 'jump_proc': JUMP,
          'attack_swing': ATTACK_SWING, 'attack_thrust': ATTACK_THRUST,
          **DIRECTIONAL, **MOVES, **ZOMBIE, **ACTING}
DEFAULTS = {'fps': 30, 'arms_down': 22.0}


def merge(params):
    out = dict(DEFAULTS)
    for k, v in (params or {}).items():
        out[k] = dict(v) if isinstance(v, dict) else v
    return out
