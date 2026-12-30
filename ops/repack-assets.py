#!/usr/bin/env python3
"""After a deliberate re-export, repack all four source assets into versioned blocks."""
from hashlib import sha1, sha256
from pathlib import Path
import json

manifest = Path("assets/chunk-manifest.json")
assets = [Path("assets/Qiting.blend"), Path("assets/Estate.glb"),
          Path("assets/Mochi.glb"), Path("assets/Pochi.glb")]
if not all(p.is_file() and not p.is_symlink() and p.stat().st_size > 20 for p in assets):
    raise ValueError("All four exports must be present before repacking")
files = []
for p in assets:
    data = p.read_bytes()
    parts = []
    for offset in range(0, len(data), 6000000):
        block = data[offset:offset+6000000]
        dst = Path(f"assets/chunks/{p.name}.part{len(parts):03d}")
        if dst.is_symlink():
            raise ValueError(dst)
        dst.write_bytes(block)
        blob_id = sha1(f"blob {len(block)}".encode() + bytes(1) + block).hexdigest()
        parts.append(dict(path=str(dst), length=len(block), sha256=sha256(block).hexdigest(),
                          git_sha=blob_id, offset=offset))
    files.append(dict(path=str(p), length=len(data), sha256=sha256(data).hexdigest(), parts=parts))
manifest.write_text(json.dumps(dict(version=1,files=files), indent=2)+"\n")
