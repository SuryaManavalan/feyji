"""charkit: reusable SDF character kit (humanoid, face, garments, props, paint rules, specs)."""
from .sdf import *
from .face import Face
from .humanoid import Humanoid, A, nrm, side, align_z
from .garments import *
from .anatomy import *
from .hair import *
from .rags import *
from .props import *
from .bones import *
from .masks import *
from .paint import Paint, use_palette, solid, finish
from .spec import Piece, Character, Dangle, Socket, Prop
from .people import *
from .tribes import *
