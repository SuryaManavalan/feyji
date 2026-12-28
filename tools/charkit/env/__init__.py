"""Environment kit builders: import everything a spec in assets/environment/<kit>/spec.py needs with
`from charkit.env import *`. See tools/README.md, "Environment kits"."""
import numpy as np
from ..sdf import *
from ..humanoid import A, nrm, align_z
from ..garments import tag
from ..paint import Paint, use_palette
from .kit import *
from .shapes import *
from .paint import ENV_PALETTE, stone, bark, timber, hide, plain, moss, wear
from .stonework import *
from .khmer import *
from .growth import *
from .camp import *
from .architecture import *
from .colossus import *
from .reef import *
from .foliage import Cards
from .flora import *
