// Reads an issue and its comments, and works out how far triage has got.
import { execFileSync } from "node:child_process";

export const AGENT = "github-actions[bot]";
export const MARKER = "<!-- triage-agent";
/** Decision → the label that records it. */
export const LABELS = { "needs-info": "needs-info", "needs-decision": "needs-decision", ready: "ready", declined: "wontfix" };
export const DONE_LABELS = Object.values(LABELS);

export const gh = (...args) => execFileSync("gh", args, { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });

/**
 * The agent's own comments are recognized by their authenticated author
 * (this workflow's token) and the marker; text alone can be copied by anyone.
 */
const agentDecision = (c) => {
  if (c.user.login !== AGENT || c.user.type !== "Bot") return null;
  const m = /^<!-- triage-agent decision=([a-z-]+) -->/.exec(c.body);
  return m && Object.hasOwn(LABELS, m[1]) ? m[1] : null;
};

export function readIssue(repo, number) {
  const issue = JSON.parse(gh("api", `repos/${repo}/issues/${number}`));
  const comments = JSON.parse(gh("api", "--paginate", "--slurp", `repos/${repo}/issues/${number}/comments?per_page=100`)).flat();
  const ctx = {
    number: issue.number,
    open: issue.state === "open" && !issue.pull_request,
    title: issue.title,
    body: issue.body ?? "",
    author: issue.user.login,
    authorAssociation: issue.author_association,
    labels: issue.labels.map((l) => l.name),
    comments: comments.map((c) => ({
      id: c.id,
      author: c.user.login,
      association: c.author_association,
      bot: c.user.type === "Bot",
      decision: agentDecision(c),
      body: c.body,
    })),
  };
  // What the decision is based on. Labels are left out: apply.mjs reads them fresh.
  // Comment ids and texts: an edited comment changes the version too.
  ctx.version = JSON.stringify([ctx.open, ctx.title, ctx.body, ctx.comments.map((c) => [c.id, c.body])]);
  return ctx;
}

/** The agent's last comment, if it spoke last; `complete` when its label was also set. */
export function lastAgentWord(ctx) {
  const last = ctx.comments.at(-1);
  if (!last?.decision) return null;
  return { decision: last.decision, complete: ctx.labels.includes(LABELS[last.decision]) };
}

/**
 * What a run does with the issue: "triage" (ask the model), "resume" (the
 * agent commented but its label is missing) or "skip". A daily run skips
 * issues where the agent's answer is the last word and complete; any other
 * event (a new or edited comment or issue, a manual run) triages again.
 */
export function modeOf(ctx, event) {
  if (!ctx.open) return "skip";
  const agent = lastAgentWord(ctx);
  if (agent && !agent.complete) return "resume";
  if (agent && event === "schedule") return "skip";
  return "triage";
}
