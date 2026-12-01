"""The `required` job of CI waits for every other job: branch protection asks only for `required`, so a job missing
from its `needs` could fail without stopping a merge.   support/scripts/py support/scripts/ci-required.py [workflow]"""

import re
import sys

path = sys.argv[1] if len(sys.argv) > 1 else ".github/workflows/ci.yml"
text = open(path, encoding="utf-8").read()
body = text.split("\njobs:\n", 1)[1]
jobs = re.findall(r"^  ([A-Za-z0-9_-]+):\s*$", body, flags=re.M)
needs = re.search(r"^  required:\n(?:    .*\n)*?    needs: \[([^\]]*)\]", body, flags=re.M)
if not needs:
    sys.exit("the required job has no needs list")
listed = {n.strip() for n in needs.group(1).split(",")}
missing = sorted(set(jobs) - listed - {"required"})
if missing:
    sys.exit(f"required does not wait for: {', '.join(missing)}")
print(f"required waits for all {len(listed)} jobs: {', '.join(sorted(listed))}")

# Every workflow runs its steps with bash -eo pipefail: without it a failure inside a pipe (`| tee`) passes the step,
# as e2e-web did with 7 failed tests (2026-11-30).
from pathlib import Path

lax = [
    str(w)
    for w in sorted(Path(path).parent.glob("*.yml"))
    if not re.search(r"^defaults:\n  run:\n    shell: bash\n", w.read_text(encoding="utf-8"), flags=re.M)
]
if lax:
    sys.exit(f"without `defaults: run: shell: bash` (pipefail): {', '.join(lax)}")
print("every workflow runs with pipefail")
