// Daily run: picks open issues that need the agent. Untriaged issues, those
// with a newer human comment, and those whose last run stopped before its
// label was set (whatever label they had before). All open issues are
// checked, oldest first; at most five are picked per day.
import { appendFileSync } from "node:fs";
import { gh, modeOf, readIssue } from "./issue.mjs";

const repo = process.env.GITHUB_REPOSITORY;
const open = JSON.parse(gh("issue", "list", "--state", "open", "--limit", "5000", "--json", "number", "--jq", "[.[].number] | sort"));
const picked = [];
for (const n of open) {
  if (picked.length >= 5) break;
  if (modeOf(readIssue(repo, n), "schedule") !== "skip") picked.push(n);
}
console.log(`Picked: ${picked.join(", ") || "none"}`);
appendFileSync(process.env.GITHUB_OUTPUT, `issues=${JSON.stringify(picked)}\n`);
