"""Character spec types shared by the SDF meshing (WSL python) and the Blender pipeline."""
from dataclasses import dataclass, field
from typing import Callable, Optional


@dataclass
class Piece:
    sdf: Callable                      # () -> SDF function (built lazily)
    budget: int                        # low-poly triangle budget
    mat: str                           # material class (see tools/blender/lib/matlib.py)
    paint: Callable                    # (v, tags) -> (col, rough, metal, aux)
    rig: str = 'transfer'              # 'skin' | 'transfer' | '<BoneName>' (rigid)
    lo_step: float = 0.003             # voxel size of the meshing used for the low-poly base + bake source
    hi_regions: list = field(default_factory=list)   # [(lo, hi, step)] finer bake-source regions
    density: float = 1.0               # UV texel density weight
    density_regions: list = field(default_factory=list)  # [(lo, hi, weight)] boxes with their own density
    keep_regions: list = field(default_factory=list)     # [(lo, hi, tris)] boxes decimated to their own budget
    primitive: Optional[Callable] = None
    hi_subdiv: int = 0          # midpoint-subdivide bake sources before painting (crisper painted detail)   # Blender-side builder instead of an SDF (e.g. eyeballs)


@dataclass
class Character:
    name: str
    body: object                       # charkit.Humanoid
    pieces: dict                       # name -> Piece (must include 'body' with rig='skin')
    palette: dict
    texture_res: int = 2048
    anims: tuple = ('idle', 'walk', 'run')
    motion: dict = field(default_factory=dict)       # overrides for the procedural animation library
