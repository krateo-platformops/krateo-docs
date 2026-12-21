#!/usr/bin/env bash
# push-branch.sh <branch> <commit message>: commit all changes to a new branch and link the pull request form.
set -euo pipefail
branch=$1 message=$2
summary=${GITHUB_STEP_SUMMARY:-/dev/stdout}
if [ -z "$(git status --porcelain)" ]; then echo "Nothing to change." >> "$summary"; exit 0; fi
if git ls-remote --exit-code --heads origin "$branch" > /dev/null; then echo "Branch \`$branch\` already exists; nothing pushed." >> "$summary"; exit 0; fi
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git switch -c "$branch"
git add -A
git commit -m "$message"
git push origin "$branch"
echo "Pushed \`$branch\`. [Open the pull request](${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/compare/${branch}?expand=1)." >> "$summary"
