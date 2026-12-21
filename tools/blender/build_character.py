"""Generic character pipeline (Blender, headless). Reads assets/characters/<name>/spec.py.
usage: tools/blender/run.sh tools/blender/build_character.py <name> <stage>
stages:
  low     decimate SDF meshes to budgets, UV-unwrap into one atlas         -> out/<name>/low.blend
  bake    paint + bake hi -> lo (AO, normal, colour, rough/metal), composite -> out/<name>/tex/*.png
  rig     join, final material, armature + weights, procedural animations  -> out/<name>/rigged.blend
  export  GLB + sidecar json                                                -> public/models/<name>.glb
  review  render turnaround of the rigged character (+ animation frames)    -> out/<name>/review/
  all     low, bake, rig, export, review
The stages live in tools/blender/stages/ (one module per stage; common.py holds the loaded spec and paths)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path[:0] = [os.path.join(HERE, "lib"), os.path.join(ROOT, "tools"), HERE]
from stages.common import CH, BODY, NAME, STAGE, IS_PROP, OUT, SDF, TEX, npz, subdivide, mesh_from
from stages.primitives import make_primitive
from stages.bake import set_paint
from stages.low import stage_low
from stages.bake import stage_bake
from stages.pixel import stage_pixel
from stages.rig import stage_rig
from stages.export import stage_export, stage_prop_export
from stages.review import stage_review, stage_prop_review
# (CH, BODY, OUT, SDF, npz, subdivide, mesh_from, make_primitive, set_paint are also used by lab_render.py)

STAGES = {'low': stage_low, 'bake': stage_bake, 'pixel': stage_pixel, 'rig': stage_rig, 'export': stage_export,
          'review': stage_review}
ORDER = ['low', 'bake', 'pixel', 'rig', 'export', 'review']
if IS_PROP:            # props: no rig; static export in socket space
    STAGES.update(rig=lambda: None, export=stage_prop_export, review=stage_prop_review)
    ORDER.remove('rig')
for st in (ORDER if STAGE == 'all' else [STAGE] if STAGE in STAGES else []):
    print("=== STAGE", st, flush=True)
    STAGES[st]()
