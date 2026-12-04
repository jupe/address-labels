// Applies the triage agent's answer to an issue. The model only proposes;
// this script enforces the rules: allowed decisions, who may move an issue
// forward, no mentions, links or HTML from the model, and an order of
// operations that a later run can finish if this one stops halfway.
import { readFileSync, appendFileSync } from "node:fs";
import { DONE_LABELS, LABELS, gh, lastAgentWord, readIssue } from "./issue.mjs";

const repo = process.env.GITHUB_REPOSITORY;
const owner = process.env.OWNER;
const before = JSON.parse(readFileSync(process.env.CONTEXT_FILE, "utf8"));

// Read the issue again: if anything changed while the model was thinking,
// the run that the change started (queued behind this one) decides.
const now = readIssue(repo, before.number);
if (now.version !== before.version) {
  console.log(`Issue #${now.number} changed during triage; leaving it to the next run.`);
  process.exit(0);
}

function setLabel(decision) {
  const args = ["issue", "edit", String(now.number), "--add-label", LABELS[decision]];
  for (const l of DONE_LABELS) if (l !== LABELS[decision] && now.labels.includes(l)) args.push("--remove-label", l);
  gh(...args);
}

if (process.env.MODE === "resume") {
  const agent = lastAgentWord(now);
  if (agent && !agent.complete) setLabel(agent.decision);
  console.log(`Issue #${now.number}: finished the earlier run (${agent?.decision ?? "nothing to do"}).`);
  process.exit(0);
}

let answer;
try {
  const raw = readFileSync(process.env.RESPONSE_FILE, "utf8");
  answer = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
} catch (e) {
  console.log(`The model's answer could not be read (${e.message}); nothing changed.`);
  process.exit(0);
}

let decision = Object.hasOwn(LABELS, answer.decision) ? answer.decision : "needs-decision";

// Who may move an issue forward is decided here, not by the model.
const trusted = now.authorAssociation === "OWNER" || (now.author === "github-actions[bot]" && now.labels.includes("dependencies"));
const humans = now.comments.filter((c) => !c.bot);
const ownerSpokeLast = humans.length > 0 && humans.at(-1).association === "OWNER";
if (decision === "ready" && !trusted && !ownerSpokeLast) decision = "needs-decision";
if (decision === "declined" && !ownerSpokeLast) decision = "needs-decision";

const reply = sanitize(typeof answer.reply === "string" ? answer.reply : "") || "(The triage agent gave no explanation.)";
const mention = decision === "needs-decision" ? `\n\n@${owner} – your decision is needed to continue.` : "";
const next =
  decision === "declined" ? "The owner closes the issue." : "Reply here to add information; the issue is looked at again after each reply.";
const footer = `\n\n<sub>Automated triage → \`${LABELS[decision]}\`. ${next}</sub>`;

// Comment first, label last: an issue without its label is picked up again
// and finished (mode=resume) without asking the model twice.
gh("issue", "comment", String(now.number), "--body", `<!-- triage-agent decision=${decision} -->\n${reply}${mention}${footer}`);
setLabel(decision);

console.log(`Issue #${now.number}: ${decision} (${answer.type ?? "?"})`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `#${now.number} → ${decision}\n`);

/** Model text, made safe to post: no HTML, images, outside links or mentions; bounded length. */
export function sanitize(text) {
  const allowed = (url) => /^https:\/\/(jupe\.github\.io\/address-labels|github\.com\/jupe\/address-labels)([/?#]|$)/.test(url);
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\(([^)\s]*)[^)]*\)/g, (m, label, url) => (allowed(url) ? m : label))
    .replace(/\b(?:https?|ftp):\/\/[^\s)>\]]+/gi, (url) => (allowed(url) ? url : "(link removed)"))
    .replace(/@(?=[A-Za-z0-9-])/g, "@​")
    .trim()
    .slice(0, 6000);
}
