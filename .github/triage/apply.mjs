// Applies the triage agent's answer to an issue. The model only proposes;
// this script enforces the rules: allowed decisions, who may approve work,
// no mentions from the model, one comment per run.
import { readFileSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const LABELS = { "needs-info": "needs-info", "needs-decision": "needs-decision", ready: "ready", declined: "wontfix" };
const TRIAGE_LABELS = ["needs-info", "needs-decision", "ready"];
const MARKER = "<!-- triage-agent -->";

const ctx = JSON.parse(readFileSync(process.env.CONTEXT_FILE, "utf8"));
const raw = readFileSync(process.env.RESPONSE_FILE, "utf8");
const owner = process.env.OWNER;
const gh = (...args) => execFileSync("gh", args, { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });

function parse(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("no JSON object in the response");
  return JSON.parse(text.slice(start, end + 1));
}

let answer;
try {
  answer = parse(raw);
} catch (e) {
  console.log(`The model's answer could not be read (${e.message}); nothing changed.`);
  process.exit(0);
}

let decision = Object.hasOwn(LABELS, answer.decision) ? answer.decision : "needs-decision";
const reply = typeof answer.reply === "string" ? answer.reply.trim() : "";

// Who may move an issue forward is decided here, not by the model.
const trusted = ctx.authorAssociation === "OWNER" || (ctx.author === "github-actions[bot]" && ctx.labels.includes("dependencies"));
const humans = ctx.comments.filter((c) => !c.bot);
const ownerSpokeLast = humans.length > 0 && humans[humans.length - 1].association === "OWNER";
if (decision === "ready" && !trusted && !ownerSpokeLast) decision = "needs-decision";
if (decision === "declined" && !ownerSpokeLast) decision = "needs-decision";

// The model may not ping anyone: break @mentions and keep the comment bounded.
const safeReply = reply.replace(/@(?=[A-Za-z0-9-])/g, "@​").slice(0, 6000) || "(The triage agent gave no explanation.)";

const mention = decision === "needs-decision" ? `\n\n@${owner} – your decision is needed to continue.` : "";
const footer = `\n\n<sub>Automated triage → \`${LABELS[decision]}\`. Reply here to add information; the issue is looked at again after each reply.</sub>`;
const body = `${MARKER}\n${safeReply}${mention}${footer}`;

const remove = TRIAGE_LABELS.filter((l) => l !== LABELS[decision] && ctx.labels.includes(l));
const args = ["issue", "edit", String(ctx.number), "--add-label", LABELS[decision]];
for (const l of remove) args.push("--remove-label", l);
gh(...args);
gh("issue", "comment", String(ctx.number), "--body", body);
if (decision === "declined") gh("issue", "close", String(ctx.number), "--reason", "not planned");

console.log(`Issue #${ctx.number}: ${decision} (${answer.type ?? "?"})`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `#${ctx.number} → ${decision}\n`);
