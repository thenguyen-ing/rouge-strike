# Rebuild skeleton-demo.html (one self-contained file) from demo.src.html + the modules the game uses. Run: python3 build.py
import os, re
os.chdir(os.path.dirname(os.path.abspath(__file__)))
UI = '../../src/ui/'
code = ''
for f in [UI + 'anime.js', UI + 'rig.js', UI + 'parts.js', UI + 'look.js', 'cast.js', UI + 'body.js', 'hype.js']:
    s = open(f).read()
    names = re.findall(r'^export (?:const|function|class) (\w+)', s, flags=re.M)
    for m in re.findall(r'^export \{([^}]*)\};?', s, flags=re.M): names += [n.strip() for n in m.split(',') if n.strip()]
    s = re.sub(r'^export \{[^}]*\};?', '', s, flags=re.M)
    s = re.sub(r"^import (\{[^}]*\}) from '[^']*?(\w+)\.js';", r'const \1 = M_\2;', s, flags=re.M)
    s = re.sub(r'^export ', '', s, flags=re.M)
    code += 'const M_%s = (() => {\n%s\nreturn { %s };\n})();\n' % (os.path.basename(f)[:-3], s, ', '.join(names))
code += 'const { CLIPS } = M_rig, { KITS } = M_parts, { CAST } = M_cast, { PLAY, lengthOf, stage, lineup, faces } = M_hype;\n'
open('skeleton-demo.html', 'w').write(open('demo.src.html').read().replace('/*CODE*/', code))
