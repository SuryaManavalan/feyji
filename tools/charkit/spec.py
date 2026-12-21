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
    box: tuple = None                  # (lo, hi) meshing search box when the piece leaves the body's box (props)
    hi_step: float = None              # finer voxel size for the bake source only (geometric folds, grooves)
    hi_regions: list = field(default_factory=list)   # [(lo, hi, step)] finer bake-source regions
    density: float = 1.0               # UV texel density weight
    density_regions: list = field(default_factory=list)  # [(lo, hi, weight)] boxes with their own density
    keep_regions: list = field(default_factory=list)     # [(lo, hi, tris)] boxes decimated to their own budget
    primitive: Optional[Callable] = None   # Blender-side builder instead of an SDF (e.g. 'eyes')
    hi_subdiv: int = 0                     # midpoint-subdivide bake sources before painting (crisper paint)


@dataclass
class Dangle:
    """Secondary-motion bone: hanging gear swings on a damped spring driven by the animated parent.
    pivot/tip: world points at rest, or None to take them from the pieces' geometry (top / bottom centre).
    blend: (d0, d1) metres along pivot->tip over which weights fade from the piece's own rig to this bone
    (None = the pieces move rigidly with it). radius: only vertices within this distance of the axis.
    freq: natural frequency (Hz), damping: ratio (0..1), limit: max swing (deg),
    colliders: bones whose capsules (bone segment + radius) push the tip away (e.g. thighs vs a front panel)."""
    name: str
    parent: str
    pieces: list
    pivot: Optional[tuple] = None
    tip: Optional[tuple] = None
    blend: Optional[tuple] = None
    radius: Optional[float] = None
    freq: float = 1.8
    damping: float = 0.25
    limit: float = 35.0
    colliders: list = field(default_factory=list)    # [(bone, radius)]


@dataclass
class Character:
    name: str
    body: object                       # charkit.Humanoid
    pieces: dict                       # name -> Piece (must include 'body' with rig='skin')
    palette: dict
    texture_res: int = 2048
    # look: tone = painted value-step kwargs (paint.tone_colors) or None; pixel = texture pixelation
    # (res: final atlas size, colors: palette size, contrast/saturation boosts, nearest filtering);
    # outline = in-game ink outline (width in metres, colour)
    style: dict = field(default_factory=lambda: {
        'tone': dict(steps=3, strength=0.22),
        'pixel': dict(res=512, colors=64, contrast=1.10, saturation=1.15, sharpen=0.0),
        'outline': dict(width=0.012, color=(0.05, 0.035, 0.03)),
    })
    anims: tuple = ('idle', 'walk', 'run')
    motion: dict = field(default_factory=dict)       # overrides for the procedural animation library
    dangles: list = field(default_factory=list)      # [Dangle] secondary-motion bones
    transfer_from: str = 'body'                      # piece whose skin weights 'transfer' pieces copy
    ik: dict = field(default_factory=dict)           # {cycle: [(upper, lower, wrist_target, pole_dir)]}
