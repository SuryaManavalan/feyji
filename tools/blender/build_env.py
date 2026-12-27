"""Environment kit pipeline (Blender, headless). Reads assets/environment/<kit>/spec.py; run mesh_env.py first.
usage: tools/blender/run.sh tools/blender/build_env.py <kit> low | bake | pixel | export | review | all"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path[:0] = [os.path.join(HERE, "lib"), os.path.join(ROOT, "tools"), HERE]
from stages.common import CH, STAGE
from stages.pixel import stage_pixel
from stages.env import stage_env_low, stage_env_bake, stage_env_export, stage_env_review

STAGES = {'low': stage_env_low, 'bake': stage_env_bake, 'pixel': stage_pixel if CH.pieces else (lambda: None),
          'export': stage_env_export, 'review': stage_env_review}
for st in (STAGES if STAGE == 'all' else STAGE.split(',')):
    print("=== STAGE", st, flush=True)
    STAGES[st]()
