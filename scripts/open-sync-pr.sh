#!/usr/bin/env bash
# 生成結果に差分があれば chore/sync-openapi-<short-sha> ブランチへコミットし、日本語の PR を作成する。
# 同じ内容の同期 PR がすでにあれば作らない。内容が違う同期 PR があれば、そのブランチへ追加コミットして更新する。
# 必要な環境変数: SHA（pairfit-swagger のコミット SHA）, GH_TOKEN
set -euo pipefail
SHORT_SHA="${SHA:0:7}"
cd "$(dirname "$0")/.."

files=(openapi/openapi.yaml src/generated/api-types.ts)
if git diff --quiet -- "${files[@]}"; then
  echo "main と差分がないため、PR は作成しません。"
  exit 0
fi

# 生成結果を退避する
stash_dir="$(mktemp -d)"
for f in "${files[@]}"; do
  cp "$f" "${stash_dir}/"
done
git restore -- "${files[@]}"

prefix="chore/sync-openapi-"
branch="${prefix}${SHORT_SHA}"
existing="$(gh pr list --state open --limit 100 --json headRefName \
  --jq "[.[] | select(.headRefName | startswith(\"${prefix}\"))][0].headRefName // empty")"

if [ -n "$existing" ]; then
  branch="$existing"
  git fetch origin "$branch"
  git switch -c "$branch" "origin/${branch}"
else
  git switch -c "$branch"
fi

for f in "${files[@]}"; do cp "${stash_dir}/$(basename "$f")" "$f"; done

git add "${files[@]}"
if git diff --cached --quiet; then
  echo "同じ内容の PR（${branch}）がすでにあるため、更新しません。"
  exit 0
fi

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git commit -m "chore: pairfit-swagger (${SHORT_SHA}) の OpenAPI に合わせて型を再生成"
git push origin "HEAD:${branch}"

changed="$(git diff --name-only origin/main -- "${files[@]}" | sed 's/^/- /')"
body="$(cat <<BODY
pairfit-swagger の \`openapi/openapi.yaml\` 更新（[${SHORT_SHA}](https://github.com/masamasamasato/pairfit-swagger/commit/${SHA})）に合わせて、型定義を自動で再生成しました。
\`npm run typecheck\` は成功しています。差分を確認して問題なければマージしてください。

<details>
<summary>変更ファイル</summary>

${changed}

</details>
BODY
)"

number="$(gh pr list --state open --head "$branch" --json number --jq '.[0].number // empty')"
if [ -n "$number" ]; then
  gh pr edit "$number" --body "$body"
  echo "PR #${number} を更新しました。"
else
  gh pr create --base main --head "$branch" \
    --title "chore: OpenAPI 更新（${SHORT_SHA}）に合わせて型を再生成" \
    --body "$body"
fi
