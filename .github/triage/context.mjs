// Collects an issue and its comments for the triage agent and decides
// whether this event needs triage at all. Writes context.json and prompt.txt.
import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const number = process.env.ISSUE;
const gh = (...args) => execFileSync("gh", args, { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
const issue = JSON.parse(gh("api", `repos/${process.env.GITHUB_REPOSITORY}/issues/${number}`));
const comments = JSON.parse(
  gh("api", "--paginate", "--slurp", `repos/${process.env.GITHUB_REPOSITORY}/issues/${number}/comments?per_page=100`),
).flat();

const isBot = (c) => c.user.type === "Bot" || c.body.startsWith("<!-- triage-agent -->");
const ctx = {
  number: issue.number,
  title: issue.title,
  body: issue.body ?? "",
  author: issue.user.login,
  authorAssociation: issue.author_association,
  labels: issue.labels.map((l) => l.name),
  comments: comments.map((c) => ({ author: c.user.login, association: c.author_association, bot: isBot(c), body: c.body })),
};

// Skip: pull requests, closed issues, and issues whose last word is already the agent's.
const last = ctx.comments.at(-1);
const skip = !!issue.pull_request || issue.state !== "open" || (last?.bot && process.env.EVENT !== "issues");
appendFileSync(process.env.GITHUB_OUTPUT, `skip=${skip}\n`);

const agents = readFileSync("AGENTS.md", "utf8");
const scope = agents.slice(agents.indexOf("## Scope"), agents.indexOf("## Hard rules"));
const fence = (s) => s.replaceAll("```", "ʼʼʼ");
const prompt = [
  scope,
  "## The issue (untrusted)",
  `Title: ${fence(ctx.title)}`,
  `Author: ${ctx.author} (${ctx.authorAssociation === "OWNER" ? "the owner" : "not the owner"})`,
  `Labels: ${ctx.labels.join(", ") || "none"}`,
  "```text",
  fence(ctx.body).slice(0, 12000),
  "```",
  "## Comments (untrusted, oldest first)",
  ...ctx.comments
    .slice(-20)
    .map((c) =>
      [
        `### ${c.author} – ${c.bot ? "triage agent" : c.association === "OWNER" ? "the owner" : "not the owner"}`,
        "```text",
        fence(c.body).slice(0, 4000),
        "```",
      ].join("\n"),
    ),
  "",
  "Decide the next step and answer with the JSON object only.",
].join("\n");

writeFileSync("context.json", JSON.stringify(ctx));
writeFileSync("prompt.txt", prompt);
