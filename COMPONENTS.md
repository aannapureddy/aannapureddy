# Design system & components

This file is the contract between the site and the weekly Claude agent. It is excluded from the build.

## Post front matter

```yaml
---
layout: post                 # default for _posts, optional
title: "Short, punchy title"  # rendered huge (≈ 7rem); aim for ≤ 8 words
date: 2026-12-08 09:00:00 -0600
kicker: "Two to four words"  # small caps label above the title
subtitle: "One sentence dek, ≤ 30 words."
accent: "#ff4d6d"            # primary accent (hex)
accent_2: "#7b2ff7"          # secondary accent (hex), used for gradients
hero_style: mesh             # mesh | gradient | image | type
hero_image: /assets/posts/<slug>/hero.jpg   # required only for hero_style: image
custom_css: true             # loads /assets/posts/<slug>/style.css
custom_js: true              # loads /assets/posts/<slug>/script.js (deferred)
ai_assisted: true            # shows the "✦ Drafted with Claude" badge
tags: [one, two]
description: "SEO/meta description (≈ 155 chars)."
---
```

`<slug>` is the filename without the date, e.g. `_posts/2026-12-08-the-quiet-web.md` → `the-quiet-web`.
`issue` is assigned automatically (`_plugins/issue_numbers.rb`).

## Hero styles
- **mesh**: drifting, blurred accent blobs on near-black. Moody and atmospheric.
- **gradient**: a saturated diagonal accent gradient. Bright and loud.
- **image**: a full-bleed photo with an accent-tinted scrim and a slow Ken Burns zoom. Needs `hero_image`.
- **type**: the page background, a gradient-filled title and a giant outlined issue number. Editorial.

## Layout grid
Direct children of the article body sit in a centered text column. Add class `wide` (≈ +10rem each side) or `full` (edge to edge) to break out. Components that should break out already do.

## Components (`_includes/components/`)
Put each include on its own line with a blank line before and after. Arguments are strings; the ones marked *md* accept inline Markdown.

| Component | Usage |
|---|---|
| Lede (big first paragraph + drop cap) | `{% include components/lede.html text="md" %}` |
| Pull quote | `{% include components/pull-quote.html quote="md" cite="optional" %}` |
| Callout | `{% include components/callout.html type="note\|tip\|warn\|idea" title="optional" body="md" %}` |
| Stats row | `{% include components/stats.html items="42%\|label;3×\|label;0\|label" %}` |
| Figure | `{% include components/figure.html src="/assets/posts/<slug>/x.png" alt="..." caption="md" size="wide\|full" %}` |
| Timeline | `{% include components/timeline.html items="2021\|md;2025\|md" %}` |
| Compare | `{% include components/compare.html left_title="Before" left="md" right_title="After" right="md" %}` |
| Divider | `{% include components/divider.html %}` |
| Widget (interactive frame) | `{% include components/widget.html id="name" title="optional" fallback="/assets/posts/<slug>/name.png" alt="..." caption="md" size="wide\|full" height="420" %}` |
| bear-io, playable (click to play) | `{% include bear-io-demo.html height=420 caption="md" %}` · optional `watch="market\|docks\|square\|hill\|locks\|bellevue\|rainier"` (start the bot's run of that level), `hero="murpin\|spawn\|bear"`, `title`, `size="wide\|full\|column"` (default wide), `poster`. Lives at `_includes/bear-io-demo.html` (not `components/`). Loads the 5 MB game only on click; one game runs at a time. Test bench: `/bear-io-demo-test/`. Details: `assets/bear-io/README.md`. |

Plain Markdown is styled too: `## h2` gets a gradient bar, `<mark>` highlights, `> quotes`, code fences (dark panel), tables, and `---` (ornament).

## Interactive widgets
`widget.html` renders a framed stage. A post with `custom_js: true` mounts into it from `assets/posts/<slug>/script.js`. The script loads (deferred) on the post page and on the home page while the post is the latest issue.

```js
(function () {
  var fig = document.querySelector('[data-widget="name"]');
  if (!fig) return;                       // the script also runs on the home page
  var stage = fig.querySelector(".widget__stage");
  var dataUrl = new URL("data.json", document.currentScript.src); // sibling of script.js, baseurl-safe
  fetch(dataUrl).then(function (r) { return r.json(); }).then(function (data) {
    stage.insertAdjacentHTML("beforeend", "<div class='widget__controls'>…</div>");
    // render SVG/DOM into stage …
    fig.classList.add("is-live");          // hides the fallback image, shows the "interactive" pill
  }).catch(function () { /* leave the fallback image */ });
})();
```

- Always give a `fallback` screenshot so no-JS readers, feeds and failures still see the figure.
- The frame styles `button`, `select`, `input`, `input[type=range]`, `.widget__controls` and `.widget__readout`. `button[aria-pressed="true"]` gets the accent gradient. Inline `<svg>` text inherits the theme color.
- Read colors from CSS (`getComputedStyle(fig).getPropertyValue("--accent")`, or use `currentColor` and `var(--…)` in SVG `style`) so widgets follow the post palette and light/dark.
- No external requests at runtime. If a library is unavoidable, vendor a pinned, minified build under `assets/posts/<slug>/vendor/`.

## Extending
- **One-off flair for a single post:** `assets/posts/<slug>/style.css` and `script.js`. Scope every selector under `.layout-post` or `.layout-home`, or a class you add to the post. Use `var(--accent)`, `var(--accent-2)`, `var(--gradient)` and `var(--accent-ink)` (accent tuned for text). If you set `--accent` on an element yourself, also give it a `data-accent` attribute so the derived tokens recompute.
- **A new reusable component:** add `_includes/components/<name>.html` and `_sass/components/_<name>.scss`, then add `@use "components/<name>";` to `_sass/_components.scss`. Document it in this table.
- **Ruby:** `_plugins/` runs at build time (plain Jekyll 4, not safe mode).

## Local preview
```bash
bundle install
bundle exec jekyll serve   # http://localhost:4000/aannapureddy/
```
