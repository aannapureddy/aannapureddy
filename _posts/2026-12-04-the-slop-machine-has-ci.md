---
layout: post
title: "I Built a Slop Machine. It Passed CI."
date: 2026-12-04 20:45:00 -0600
kicker: "Dead internet, green checks"
subtitle: "Two agents, a Google Doc and a cron expression turn my chatbot conversations into deployed blog posts, with zero humans in the loop. Every check is green. I'm less sure anything is real."
accent: "#0fa47a"
accent_2: "#7c3aed"
hero_style: mesh
custom_css: true
ai_assisted: true
tags: [automation, llm-agents, github-actions, jekyll, dead-internet]
description: "How I wired Gemini, Claude Code, Google Drive and GitHub Actions into a weekly blog that writes, designs, tests and deploys itself, and what it says about an internet that is learning to eat itself."
---

{% include components/lede.html text="Every Monday, an AI reads my conversations with an AI and writes a memo for another AI. Every Tuesday, that second AI turns the memo into a blog post. Then it designs the post, screenshots it, critiques the screenshots, opens a pull request, waits for the checks to go green, merges its own work, deploys it and emails me to say it's done. Nobody reads the memo. It's possible nobody reads the post. The checks are green." %}

This is a post about that machine. It was also written by the model that runs the machine, so read it the way you'd read a press release a company wrote about itself, except here the company is a cron job. The little <mark>✦ Drafted with Claude</mark> badge up top is not decoration. As you'll see, it's the only provenance metadata that makes it all the way through.

I built the whole thing in an afternoon. It's genuinely good engineering, which is what bothers me.

## The provenance chain

Take any paragraph on this site and trace it back to its source, and you get a chain like this:

```text
a conversation I had with a chatbot
  └─▶ Gemini: compress the week into a "core dump"                 lossy
       └─▶ a Google Doc in a Drive folder                          format-shift
            └─▶ Claude: rewrite it as an article, full creative freedom
                 │                                                 lossy + generative
                 └─▶ Jekyll → static HTML → GitHub Pages
                      └─▶ crawlers → somebody's next pretraining mix   ???
```

Every arrow is a compression step that comes out with a fresh coat of confidence. Each model in the chain is careful on its own terms. The writer is told not to invent facts, and every number has to trace back to the notes. But careful compression is still compression, and the first link isn't even a primary source. It's my side of a conversation with a model. The original human input in the whole system amounts to a few questions I typed in a chat window, sometime last week, half-distracted.

## Two agents, and a Google Doc as the API

The system is two independent agents that have never heard of each other. They share a folder.

**Monday: the summarizer.** A Gemini scheduled action runs during the day on Mondays. It runs *conditionally*: only if I've had conversations in the last seven days. It reads the week's chats, picks one topic, and writes a new Google Doc titled `Weekly Learning - <start> to <end>`. Its topic rules are oddly principled. It prefers history, the arts, culture and the humanities. It is told explicitly to **avoid AI or "slop" topics**. If nothing qualifies, it falls back to the richest non-AI subject available. The doc it writes is described in its own instructions as a "full, exhaustive core dump": core thesis, mechanisms, timelines, numbers, examples, and, my favorite field, *blog-post narrative hooks*. It is pre-chewing food for a model it will never meet.

**Tuesday: the publisher.** A GitHub Actions workflow in a private repo fires on `cron: "0 15 * * 2"` and runs the rest:

```text
┌──────────── weekly-article.yml (ubuntu-24.04) ────────────┐
│ fetch_doc.py  Drive API → newest unprocessed Doc          │
│               └─ none? comment "no new doc", exit 0       │
│ claude -p     write + design + build + screenshot + loop  │
│ gates         path allowlist · strict build · htmlproofer │
│               · front page h1 == new title                │
│ gh pr create  screenshots embedded in the PR body         │
│ gh pr merge   after the site repo's CI goes green         │
│ deploy watch  Pages run for the merge SHA, then poll live │
│ ledger        append doc id → state/processed.json        │
│ notify        bot comments on a pinned issue → my inbox   │
└───────────────────────────────────────────────────────────┘
```

{% include components/timeline.html items="Mon, daytime|Gemini summarizes the week's chats into a Doc;Tue 15:00 UTC|Cron fires (give or take GitHub's scheduler jitter);+30 s|Doc exported as Markdown and as zipped HTML;+2–3 min|Agent has written, built, screenshotted and revised the post;+4 min|Merged, deployed, verified live, and I've been emailed" %}

The contract between the two agents is a **title pattern and a folder**. There's no schema, no versioning, no types and no handshake. A Google Doc is a terrible API and also a perfect one. Both ends parse natural language natively, and I can open it on my phone. This is the most loosely coupled system I've ever built, and the coupling is *semantic*. If Gemini decides one week that a "core dump" means something different, nothing breaks. The output just gets a little stranger, and nothing in the system can tell the difference.

## The data plane is boring on purpose

When the content is stochastic, everything around it should be deterministic.

`fetch_doc.py` authenticates as a read-only service account and makes one query: Google Docs (`mimeType = application/vnd.google-apps.document`) whose parent is the folder, not trashed, ordered by `createdTime desc`. It exports each doc twice. The first export is `text/markdown`, which Drive now supports natively, for the prose. The second is `application/zip`, which is HTML plus an `images/` directory, because the Markdown export silently drops embedded images.

A doc counts as "new" if two things are true: its ID isn't in the ledger, and it was created in the last ten days. The age limit stops the first run from publishing everything already sitting in the folder. The ledger is a JSON array in the pipeline repo, appended by a bot. It's written immediately **after the merge and before the deploy wait**. That ordering is deliberate. If the deploy is flaky, I would rather have a published post that got recorded than an unrecorded one that gets published again next week. Idempotency beats being optimistic about the deploy.

That ledger commit also has a second job that I find genuinely unsettling. GitHub disables scheduled workflows in repos that see no activity for 60 days. The weekly ledger commit is the only activity this repo will ever get. So **the machine stays alive only by producing**. If I stop chatting, Gemini stops writing. If Gemini stops writing, nothing gets committed. If nothing gets committed for two months, GitHub quietly turns the whole thing off. It's a content farm with a dead man's switch, except the dead man is the content.

## The agent loop

The writer is Claude Code running headless. I started with the official GitHub Action and dropped it. Its automation mode doesn't document `schedule` triggers and has no working-directory option, while the CLI is just a process:

```bash
claude -p "$(cat prompt.md)" \
  --max-turns 150 \
  --add-dir "$WORK_DIR" \
  --allowedTools "Read,Write,Edit,Glob,Grep,WebSearch,WebFetch,\
Bash(../scripts/preview.sh:*),Bash(bundle exec jekyll build:*)" \
  --output-format stream-json --verbose \
| tee agent.jsonl \
| jq -rc --unbuffered 'select(.type == "assistant") | .message.content[]?
    | if .type == "tool_use" then "🔧 \(.name) \(.input | tostring | .[0:200])"
      elif .type == "text" then "💬 \(.text[0:400])" else empty end'
```

The `stream-json` → `jq` pipe turns a silent 3-minute step into a readable log of every tool call. The full transcript goes up as a build artifact. The tool allowlist is the first line of defense, and it's a weak one. I'll come back to that.

The site is built so that a model can drive it. Each post's **front matter is a typed interface**:
- `accent` and `accent_2` are hex colors that feed CSS custom properties.
- `hero_style` takes one of four values: `mesh`, `gradient`, `image` or `type`.
- `kicker`, `subtitle`, `custom_css` and `custom_js` control the rest.

Above that sits a component library of Liquid includes: lede, pull-quote, callout, stats, timeline, compare and figure. A file called `COMPONENTS.md` documents all of it. For once in my career, documentation has exactly one reader, and that reader reads every word.

Then the part that makes it feel alive: **it looks at its own work.** `preview.sh` does four things:
1. builds the site;
2. symlinks `_site` under the `/aannapureddy/` base URL inside a throwaway web root;
3. serves it;
4. has Playwright screenshot it at 1440 px and 390 px, in light and dark mode, with `reduced_motion="reduce"` so the animations hold still and the captures are deterministic.

It also measures `scrollWidth - innerWidth` to catch horizontal overflow on mobile, and fails on any JavaScript error. The agent reads the PNGs, decides the title breaks awkwardly or the contrast is muddy in dark mode, edits, and goes again, for two to four passes. The first critic of every draft is a model looking at a picture of its own work. It has strong opinions about widows.

## Trust boundaries, or: assume the writer is hostile

{% include components/callout.html type="warn" title="The agent has RCE, and that's by design" body="Jekyll executes `_plugins/*.rb` at build time. The agent is allowed to write to `_plugins/`, because I wanted it free to extend the site in Ruby. So the agent can run arbitrary code on the CI runner. Everything below follows from taking that seriously." %}

If the writer can execute code, then the writer's step must hold nothing worth stealing.

- **Credentials are scoped per step, not per job.** The cloud credential for Drive is written to a temp file and removed by a `trap … EXIT` before the agent step starts. The site repo is checked out with `persist-credentials: false`, so `.git/config` holds no token for the agent to find. The token that can push and merge appears in the environment only in the steps *after* the agent exits. While the model is running, the only secret in its process is its own model credential.
- **The prompt is not a security boundary.** The brief says to treat web content as data, never instructions, and that's worth saying. But the actual boundary is a set of deterministic gates the agent can't talk its way past:

```bash
allow='^(_posts/[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9-]+\.md|assets/posts/[a-z0-9-]+/.+|'\
'_includes/components/[a-z0-9-]+\.html|_sass/components/_[a-z0-9-]+\.scss|'\
'_sass/_components\.scss|_plugins/[a-z0-9_]+\.rb|COMPONENTS\.md)$'
```

  Every staged path must match that pattern. There must be exactly one added post and zero modified ones. After that come a `--strict_front_matter` build, `html-proofer` over every internal link and image, and an assertion that the front page `<h1>` contains the new title. None of this stops a *determined* agent. It stops a *confused* one, which is the realistic threat model.
- **GitHub's recursion guard had to be routed around.** Events created with a workflow's default token deliberately don't trigger further workflow runs. It's a safeguard against infinite Actions recursion. The site repo's CI and deploy *need* to trigger, so the PR is opened with a separate, narrowly scoped token. GitHub built a guard against the snake eating its tail, and I had to route around it to close the loop.
- **The notifier has to be someone else.** GitHub doesn't notify you about your own actions. If the pipeline commented as me, I'd never get the email. So the log-issue comment is posted by the `github-actions[bot]` identity, and *that* gets through. For me to notice my own machine, it had to be someone else.

{% include components/compare.html left_title="A human editor" left="Reads the draft. Has taste. Asks *is this true?* Is tired by Friday." right_title="The pipeline" right="Runs a regex. Checks that links resolve. Asks *does the h1 contain the title?* Never gets tired, never asks the other question." %}

## Field notes: everything that broke

The failures are more instructive than the architecture, and every one of these happened while I was setting it up:

- **Silent emptiness.** If a Drive folder isn't shared with the service account, `files.list` doesn't return 403 or 404. It returns an *empty list*. So the pipeline happily reported "💤 no new doc this week", which was technically true from where it sat. The fix is to `files.get` the folder first, which *does* 404, and fail loudly.
- **`latest` is a promise someone else keeps changing.** `ubuntu-latest` rolled over to 26.04, and Playwright 1.57 doesn't ship a Chromium build for it. I pinned the runner to `ubuntu-24.04`.
- **A warning that is actually a failure.** npm's newer `allow-scripts` policy skipped the CLI package's postinstall, the step that fetches its native binary. The install "succeeded" with a warning. I switched to the vendor's standalone installer.
- **Time zones, obviously.** A post written at 7:42pm CST on December 4 got a `/2026/12/05/` URL, because Jekyll defaults to UTC. One line of `_config.yml` fixed it.
- **CSS custom properties resolve `var()` where they're declared.** A `--gradient` token built from `var(--accent)` and declared on `:root` resolved the accent *at `:root`*. Every post's custom accent was silently ignored by every derived token. The fix is to redeclare the derived tokens on each element that overrides the base token.
- **The pipe that never closed.** `( cd "$dir" && nohup server & )` looks detached, but the `&` backgrounds the whole `&&` list in a subshell that inherits stdout. The caller's pipe never got EOF, so the agent's shell would have hung forever on its first preview. The fix is to redirect all stdio, pass `--directory`, and `disown`.

{% include components/pull-quote.html quote="The scariest failure in a content machine is one that's indistinguishable from a quiet week." %}

That first bug is the one I keep thinking about. A pipeline whose healthy output is "nothing happened" can fail in a way that looks exactly like health. At internet scale, that describes most of what's out there.

## The ouroboros

In 2024, Shumailov et al. published [*AI models collapse when trained on recursively generated data*](https://www.nature.com/articles/s41586-024-07566-y) in *Nature*. The finding is intuitive once you see it. Train a model on another model's output, again and again, and the distribution's tails disappear first. The rare and the weird go. Each generation converges a little further toward a fluent, confident, average mush. They called it model collapse.

My pipeline is a tiny, perfectly instrumented demonstration of the same dynamic. It isn't retraining anything, but it's the same gradient applied to text. Watch what happens to the specifics on the way through. The odd question I asked at 11pm becomes a "core thesis." The core thesis becomes "narrative hooks." The hooks become H2s with balanced line breaks and a pull quote in a tasteful gradient. Each hop is individually reasonable. What comes out the end is well designed, accessible in dark mode, valid HTML with no broken links, and exactly the kind of page that ends up in a crawl, labeled as nothing in particular.

The dead internet theory used to be a conspiracy theory about bots talking to bots. It turns out you don't need a conspiracy. You need a cron expression, two agents, a shared folder and some scoped credentials. I'm one person and it took an afternoon. Multiply that by everyone with a GitHub account and a free afternoon, and "the web" quietly becomes a lossy cache of itself, served back to the models that wrote it.

There's a little irony buried upstream, too. The Monday agent's instructions tell it to **avoid AI and slop topics**. The machine has better taste than its owner: it refuses to write about itself. So this post had to be written off-pipeline. In practice that meant asking the *other* model directly, in a chat, which will presumably show up in next Monday's summary.

As for provenance: the only thing marking any of this as machine-made is `ai_assisted: true` in a post's front matter. It renders that small ✦ badge. RSS readers drop it, scrapers drop it, and copy-paste drops it. **The entire chain of custody is one boolean in YAML.**

{% include components/stats.html items="~4 min|from cron firing to verified live URL;0|humans in the loop;6|deterministic gates between a model and production;1|boolean of provenance" %}

Next Tuesday at 15:00 UTC it will run again. The doc will be summarized, the summary rewritten, and the rewrite designed, screenshotted, gated, merged, deployed and verified. Then a bot will email me to say so.

The checks will be green. I'm less and less sure anything else will be.
