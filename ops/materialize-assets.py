#!/usr/bin/env python3
"""Restore the four split source assets losslessly; verify every part and whole file."""
import hashlib
import json
import os
import tempfile
from pathlib import Path

ROOT = Path.cwd()
manifest = json.loads((ROOT / "assets/chunk-manifest.json").read_text())
assert manifest["version"] == 1
EXPECTED = {"assets/Qiting.blend", "assets/Estate.glb", "assets/Mochi.glb", "assets/Pochi.glb"}
if {f["path"] for f in manifest["files"]} != EXPECTED or len(manifest["files"]) != len(EXPECTED):
    raise ValueError("Unexpected asset manifest target")
def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()
for entry in manifest["files"]:
    target = ROOT / entry["path"]
    if target.is_symlink():
        raise ValueError("Do not overwrite a symlink")
    if target.exists() and (target.stat().st_size != entry["length"] or digest(target) != entry["sha256"]):
        raise ValueError(f"Edited or invalid original: {target}; preserve it separately")
    total = 0
    whole = hashlib.sha256()
    fd, temp = tempfile.mkstemp(prefix=".restore-", dir=target.parent)
    try:
        with os.fdopen(fd, "wb") as output:
            for index, part in enumerate(entry["parts"]):
                expected = f"assets/chunks/{target.name}.part{index:03d}"
                if part["path"] != expected or part["offset"] != total:
                    raise ValueError("Unexpected part path or offset")
                data = (ROOT / expected).read_bytes()
                if len(data) != part["length"] or hashlib.sha256(data).hexdigest() != part["sha256"]:
                    raise ValueError(f"Asset block checksum mismatch: {expected}")
                whole.update(data)
                total += len(data)
                output.write(data)
        if total != entry["length"] or whole.hexdigest() != entry["sha256"]:
            raise ValueError(f"Restored asset mismatch: {target}")
        if not target.exists():
            os.replace(temp, target)
        print(f"Verified {entry['path']} ({total} bytes, SHA-256 {whole.hexdigest()})")
    finally:
        if os.path.exists(temp):
            os.unlink(temp)
