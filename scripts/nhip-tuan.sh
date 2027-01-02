#!/usr/bin/env bash
set -euo pipefail

NGAY_CHO_DUYET=1
NGAY_CHO_SUA=2
NGAY_NHAP=7

if [ "$#" -lt 1 ]; then
  echo "Dung: $0 owner/repo [owner/repo ...]" >&2
  exit 2
fi
for cmd in gh jq; do
  command -v "$cmd" >/dev/null 2>&1 || { echo "Thieu $cmd" >&2; exit 2; }
done

for REPO in "$@"; do
  echo "=============================================================="
  echo "$REPO"
  echo "=============================================================="

  PRS=$(gh pr list -R "$REPO" --state open --limit 100 \
    --json number,title,author,createdAt,isDraft,reviewDecision,mergeable,statusCheckRollup,latestReviews)
  ISSUES=$(gh issue list -R "$REPO" --state open --limit 300 --json number,assignees,labels)

  echo
  echo "[1] SAN SANG GOP: da duoc duyet, khong xung dot, check xanh (chi con bam gop)"
  echo "$PRS" | jq -r '
    [ .[] | select(.isDraft | not)
          | select(.reviewDecision == "APPROVED" and .mergeable == "MERGEABLE")
          | select([.statusCheckRollup[]? | (.conclusion // .state)]
                   | all(. == "SUCCESS" or . == "NEUTRAL" or . == "SKIPPED")) ]
    | if length == 0 then "  (khong co)" else .[] | "  #\(.number)  \(.author.login)  \(.title[0:70])" end'

  echo
  echo "[2] DA DUYET NHUNG KHONG GOP DUOC: xung dot hoac check chua xanh"
  echo "$PRS" | jq -r '
    [ .[] | select(.isDraft | not)
          | select(.reviewDecision == "APPROVED")
          | select(.mergeable != "MERGEABLE"
                   or ([.statusCheckRollup[]? | (.conclusion // .state)]
                       | all(. == "SUCCESS" or . == "NEUTRAL" or . == "SKIPPED") | not)) ]
    | if length == 0 then "  (khong co)" else .[] | "  #\(.number)  \(.author.login)  mergeable=\(.mergeable)  \(.title[0:60])" end'

  echo
  echo "[3] CHO TAC GIA SUA: bi yeu cau sua qua $NGAY_CHO_SUA ngay"
  echo "$PRS" | jq -r --argjson ngay "$NGAY_CHO_SUA" '
    now as $now
    | [ .[] | select(.reviewDecision == "CHANGES_REQUESTED")
            | . as $p
            | ([ .latestReviews[]? | select(.state == "CHANGES_REQUESTED") | .submittedAt ] | max) as $t
            | select($t != null)
            | {n: $p.number, a: $p.author.login, d: (($now - ($t | fromdateiso8601)) / 86400 | floor), t: $p.title}
            | select(.d >= $ngay) ]
    | sort_by(-.d)
    | if length == 0 then "  (khong co)" else .[] | "  #\(.n)  \(.a)  \(.d) ngay  \(.t[0:60])" end'

  echo
  echo "[4] CHUA AI DUYET: PR khong nhap, mo qua $NGAY_CHO_DUYET ngay, chua co review nao"
  echo "$PRS" | jq -r --argjson ngay "$NGAY_CHO_DUYET" '
    now as $now
    | [ .[] | select(.isDraft | not)
            | select((.latestReviews | length) == 0)
            | {n: .number, a: .author.login, d: (($now - (.createdAt | fromdateiso8601)) / 86400 | floor), t: .title}
            | select(.d >= $ngay) ]
    | sort_by(-.d)
    | if length == 0 then "  (khong co)" else .[] | "  #\(.n)  \(.a)  \(.d) ngay  \(.t[0:60])" end'

  echo
  echo "[5] NHAP QUA LAU: PR nhap qua $NGAY_NHAP ngay"
  echo "$PRS" | jq -r --argjson ngay "$NGAY_NHAP" '
    now as $now
    | [ .[] | select(.isDraft)
            | {n: .number, a: .author.login, d: (($now - (.createdAt | fromdateiso8601)) / 86400 | floor), t: .title}
            | select(.d >= $ngay) ]
    | sort_by(-.d)
    | if length == 0 then "  (khong co)" else .[] | "  #\(.n)  \(.a)  \(.d) ngay  \(.t[0:60])" end'

  echo
  echo "[6] TAI THEO NGUOI (issue mo duoc gan / PR mo cua tac gia)"
  jq -rn --argjson issues "$ISSUES" --argjson prs "$PRS" '
    ([ $issues[] | .assignees[]?.login ] | group_by(.) | map({(.[0]): length}) | add // {}) as $i
    | ([ $prs[] | .author.login ] | group_by(.) | map({(.[0]): length}) | add // {}) as $p
    | (($i | keys) + ($p | keys) | unique)
    | map({u: ., i: ($i[.] // 0), p: ($p[.] // 0)})
    | sort_by(-.i)
    | .[] | "  \(.u)  issue=\(.i)  pr=\(.p)"'
  echo "$ISSUES" | jq -r '
    "  chua co nguoi nhan: \([ .[] | select((.assignees | length) == 0) ] | length) issue",
    "  chua co nhan:       \([ .[] | select((.labels | length) == 0) ] | length) issue"'
  echo
done
