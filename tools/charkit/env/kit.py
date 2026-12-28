"""Environment kit spec types. A Kit is a family of static models (rocks, ruins, trees, ...) that share one baked
atlas and are exported as one GLB with a node per model, so the game can instance them cheaply.

Model space: metres, Z-up, origin on the ground at the model's footprint centre. Models reach a little below z = 0
so they sit on uneven terrain."""
from dataclasses import dataclass, field
from typing import Callable, Optional
from ..spec import Piece


@dataclass
class EnvPiece(Piece):
    """A Piece with environment-scale defaults. Its geometry comes from one of:
      sdf          sculpted, meshed at lo_step (and hi_step), decimated to `budget`
      sdf + low    sculpted bake source, hand-built low mesh: low() -> (v, f) (poles, planks)
      surf         parametric sheet: surf('hi' | 'lo') -> (v, f, tags) (hides, cloth)
    cage: bake ray distance in metres (default: from lo_step)."""
    sdf: Callable = None
    budget: int = 300
    mat: str = 'env_stone'
    paint: Callable = None
    lo_step: float = 0.02
    low: Optional[Callable] = None
    surf: Optional[Callable] = None
    cage: float = None
    ray: float = None                  # how far bake rays may travel (default 3 x cage; more where chunks are missing)
    bounds: Optional[tuple] = None     # (lo, hi) to look for the sculpt in, when it lies outside the usual 14 m box
    crisp: bool = True                 # hand-built low meshes: hard edges (planks); False = smooth, edges come from the normal map


@dataclass
class Model:
    pieces: dict = field(default_factory=dict)         # name -> EnvPiece
    foliage: Optional[Callable] = None                 # () -> foliage.Cards (alpha-cut leaves, own material)
    colliders: list = field(default_factory=list)      # see box_col / cyl_col / ball_col
    sockets: dict = field(default_factory=dict)        # name -> (point, direction): places the game attaches things to
    note: str = ''


@dataclass
class Kit:
    name: str
    models: dict                                       # name -> Model
    palette: dict
    texture_res: int = 2048
    leaf_atlas: str = 'foliage'                        # which sprite sheet its leaves come from (leafart.ATLASES)
    style: dict = field(default_factory=lambda: {
        # light from straight above: placed models are turned to any yaw, so nothing may favour one side
        'tone': dict(steps=3, strength=0.14, warm=0.04, light=(0, 0, 1), top=0.06),
        'pixel': dict(res=1024, colors=64, contrast=1.08, saturation=1.10),
        'outline': dict(width=0.014, color=(0.05, 0.04, 0.03)),
    })
    body = None
    kind = 'kit'

    @property
    def pieces(self):
        """Flat '<model>__<piece>' -> EnvPiece view: what the shared pipeline stages work on."""
        return {f"{m}__{p}": pc for m, md in self.models.items() for p, pc in md.pieces.items()}


# ---- colliders, in model space (Z-up); the export converts them for the game
def box_col(c, half, yaw=0.0, pitch=0.0, climb=True):
    """Box: centre, half extents, yaw about +Z then pitch about its own X (degrees; ramps, leaning slabs).
    climb=False: the game won't let anyone mantle up it (a ship's side: board by the plank)."""
    return dict(type='box', c=tuple(c), half=tuple(half), yaw=yaw, pitch=pitch, **({} if climb else {'climb': False}))


def cyl_col(c, r, half_h, climb=True):
    """Upright cylinder: centre, radius, half height. climb=False as for box_col."""
    return dict(type='cylinder', c=tuple(c), r=r, half=half_h, **({} if climb else {'climb': False}))


def ball_col(c, r):
    return dict(type='sphere', c=tuple(c), r=r)


def hull_col(lo=(-99, -99, -99), hi=(99, 99, 99)):
    """Convex hull (26-plane) measured from the model's finished low mesh, using its vertices inside the box lo..hi:
    rocks and rubble you can stand on. Use one per lump for shapes made of several."""
    return dict(type='hull', lo=tuple(lo), hi=tuple(hi))
