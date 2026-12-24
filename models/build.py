"""Turns every part into a small binary file the site and the renderer both read.

    python build.py            all of them
    python build.py villa oak  just these

Trees also get a `.far` version with a twelfth of the leaves, for the horizon.

File: gzip of [uint32 header length][JSON header][uint16 x,y,z,shade per vertex][int8 normal xyz0][index]
"""
import gzip, json, struct, sys, os, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import kit, parts

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/kit')
os.makedirs(OUT, exist_ok=True)
FAR = ['cypress', 'olive', 'oak', 'pine', 'birch', 'blossom', 'bush', 'vines']
for name in sys.argv[1:] or [*parts.PARTS, *(f'{n}.far' for n in FAR)]:
    kit.FAR = 12 if name.endswith('.far') else 1
    kit.reset(zlib.crc32(name.encode()) % 9999)
    parts.R, parts.N = kit.R, kit.N
    parts.PARTS[name.split('.')[0]]()
    P, G, S, T = kit.gather()
    lo, hi = P.min(0), P.max(0)
    span = np.maximum(hi - lo, 1e-6)
    q = np.empty((len(P), 4), '<u2')
    q[:, :3] = np.round((P - lo) / span * 65535)
    q[:, 3] = np.round(S * 65535)
    n = np.zeros((len(P), 4), 'i1')
    n[:, :3] = np.round(np.clip(G, -1, 1) * 127)
    groups, idx, at = [], [], 0
    for s, t in sorted(T.items()):
        groups.append([s, at, len(t)])
        idx.append(t)
        at += len(t)
    idx = np.concatenate(idx).astype('<u2' if len(P) < 65536 else '<u4')
    head = json.dumps({'v': len(P), 'i': at, 'lo': [round(float(x), 5) for x in lo], 'span': [round(float(x), 5) for x in span], 'g': groups}, separators=(',', ':')).encode()
    head += b' ' * (-(len(head) + 4) % 8)
    raw = struct.pack('<I', len(head)) + head + q.tobytes() + n.tobytes() + idx.tobytes()
    z = gzip.compress(raw, 9, mtime=0)
    open(f'{OUT}/{name}.bin', 'wb').write(z)
    print(f'{name:14} {len(P):6} verts {at // 3:6} tris {len(z) // 1024:5} KB  {np.round(lo, 2)} {np.round(hi, 2)}', flush=True)
