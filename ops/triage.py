"""Create/update stage incidents, never assign unconfirmed failures to Hermes."""
import os,json,subprocess
ALLOWED = {
    "setup", "assets", "build", "simulation", "browser", "smoke", "living",
    "display", "seasons", "acting", "migration", "upgrade", "stage",
    "preview", "walk", "camera", "triage", "online",
}
def gh(*args):
    return subprocess.check_output(["gh",*args],text=True)
repo=os.environ["GITHUB_REPOSITORY"]
run=os.environ["GITHUB_RUN_ID"]
url=f"https://github.com/{repo}/actions/runs/{run}"
rows=json.loads(os.environ.get("PATROL_RESULTS") or '[{"stage":"setup","status":"blocked"}]')
# Validate the entire batch before the first issue write.
for row in rows:
    stage,status=row["stage"],row["status"]
    if stage not in ALLOWED or status not in {"pass","fail","blocked"}: raise ValueError("invalid result")
for row in rows:
    stage,status=row["stage"],row["status"]
    if status=="pass": continue
    title=f"[QA incident] {stage}: {status}"
    body=f"Automated patrol found a {status} stage.\n\nRun: {url}\n\nCodex QA: inspect evidence, distinguish infrastructure from reproducible product bug. Only then record a distinct issue with reproduction; an authorized maintainer may apply for:agent per docs/AGENT-WORKFLOW.md. Do not auto-close this incident."
    issues=json.loads(gh("issue","list","--repo",repo,"--state","open","--search",f'in:title "{title}"',"--json","number,title","--limit","100"))
    found=next((i for i in issues if i["title"]==title),None)
    if found: gh("issue","comment",str(found["number"]),"--repo",repo,"--body",f"Repeated observation: {url}")
    else: gh("issue","create","--repo",repo,"--title",title,"--body",body,"--label","qa:triage")
