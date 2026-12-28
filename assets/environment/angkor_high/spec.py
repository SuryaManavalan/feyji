"""The high parts of the great temple (towers, gates, corner pavilions): described with the rest in ../angkor/spec.py, baked into an atlas of their own."""
import importlib.util, os
_s = importlib.util.spec_from_file_location('angkor_spec', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'angkor', 'spec.py'))
_m = importlib.util.module_from_spec(_s); _s.loader.exec_module(_m)
KIT = _m.HIGH_KIT
