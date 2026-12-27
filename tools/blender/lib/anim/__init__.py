"""Procedural animation library for the charkit humanoid rig (in-place loops, Mixamo bone names).

Cycles are data: per-bone channels of key poses at gait phases, interpolated with periodic splines
(hand-keyed timing instead of sine waves). Side channels are written for the LEFT side; the right side
plays half a cycle later with lateral axes mirrored. Then three passes add weight and life:
  ground  - pins the lowest heel/ball/toe to the floor on stance frames (bounce comes from the legs)
  ik      - 2-bone IK targets (e.g. a hand resting on a sword hilt)
  dangles - spring-simulated secondary bones (scabbards, panels, tassels) driven by the animated parent

Rotation conventions (armature-space axes at the bone's rest frame; character faces -Y, left = +X):
  X  down-pointing limb: - forward / + back; up-pointing bones: + lean forward; knee (Leg): + flex;
     foot: + toe down, - toe up; ForeArm: - flex elbow
  Y  pelvis/spine roll: + drops the character's left (+X) side; left arm (pointing out): + brings it down
  Z  twist: + turns the left side backward
Motion parameters (Character.motion) scale channel groups, e.g. {'walk': {'stride': 0.9, 'arm': 1.3}}."""

# Package layout (the flat `import anim` API is re-exported below):
#   poser.py       axes, Poser (FK / 2-bone IK / orient / key), base_pose
#   channels.py    periodic spline (cyc) + apply_channels
#   procedural.py  hand-keyed cycle tables (WALK, RUN, IDLE, ATTACK_*, JUMP)
#   clips.py       pre-made clip definitions (CLIP_*, DIRECTIONAL, MOVES), SOURCES, sample_source
#   holds.py       apply_hold (IK / aim / follow-grip layers)
#   ground.py      contact_points, lowest_contact
#   dangles.py     simulate_dangles
#   library.py     CYCLES registry, DEFAULTS, merge, available
#   bake.py        bake_cycle
from .poser import X, Y, Z, AXES, Poser, base_pose
from .channels import cyc, apply_channels
from .procedural import A_, J_, WALK, RUN, IDLE, ATTACK_PUNCH, ATTACK_SWING, ATTACK_THRUST, JUMP
from .clips import (SOURCES, source_file, CLIP_IDLE, CLIP_WALK, CLIP_RUN, CLIP_JUMP_UP, CLIP_JUMP_LAND, CLIP_SLASH, CLIP_PUNCH,
                    CLIP_DRAW, _gait, DIRECTIONAL, MOVES, sample_source)
from .holds import _keyed_dir, apply_hold
from .ground import contact_points, lowest_contact
from .dangles import simulate_dangles
from .library import CYCLES, DEFAULTS, merge, available
from .bake import _fcurves, bake_cycle
