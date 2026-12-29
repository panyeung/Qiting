import json,os
from pathlib import Path
p=Path("artifacts/results.tsv")
rows=[]
if p.exists():
    for line in p.read_text().splitlines():
        stage,code=line.split("\t")
        # Broad stage failures need reproduction before eligible assignment.
        log=Path(f"artifacts/{stage}.log")
        content=log.read_text(errors="replace") if log.exists() else ""
        infra=any(x in content for x in ("socket() failed: Operation not permitted","Executable doesn't exist","exec: /usr/lib/chromium/chromium: not found","Host system is missing dependencies"))
        rows.append({"stage":stage,"status":"pass" if code=="0" else ("blocked" if infra else "fail")})
else: rows.append({"stage":"setup","status":"blocked"})
f=Path("artifacts/online.json")
rows.append({"stage":"online","status":json.loads(f.read_text())["status"] if f.exists() else "blocked"})
out=json.dumps(rows,separators=(",",":"))
if os.getenv("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"],"a") as h: h.write("results="+out+"\n")
if os.getenv("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"],"a") as h:
        h.write("## Qiting patrol\n\n"+"\n".join(f"- {r['stage']}: {r['status']}" for r in rows)+"\n")
print(out)
