"""blender -b --factory-startup -P build.py -- <specs.json> <folder> <machine>... : models a machine and packs it."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import diggers  # noqa: E402
import kit  # noqa: E402
import movers  # noqa: E402

specs, out, *names = sys.argv[sys.argv.index("--") + 1 :]
with open(specs) as f:
    D = json.load(f)
for name in names:
    kit.ready()
    make = getattr(diggers, name, None) or getattr(movers, name)
    kit.pack(make(D), os.path.join(out, name + ".bin"), D["CABS"][name]["at"][1])
