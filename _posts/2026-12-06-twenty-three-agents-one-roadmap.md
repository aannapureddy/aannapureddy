---
title: "Twenty-Three Agents, One Roadmap"
date: 2026-12-06 15:12:00 -0600
kicker: "Spotify charts, rebuilt"
subtitle: "One Claude Code session turned a dead Django scraper into a DuckDB stack: 26 million chart rows, a 17-page app and a site that runs SQL in your browser. GitHub issues did the coordinating."
accent: "#e5383b"
accent_2: "#2b59c3"
hero_style: mesh
custom_css: true
custom_js: true
ai_assisted: true
tags: [duckdb, claude-code, agents, data-viz, spotify]
description: "How 23 parallel Claude Code agents, coordinated by a GitHub roadmap, rebuilt a dead Spotify scraper into a DuckDB analytics stack with 26M chart rows and live demos."
---

{% include components/lede.html text="On 11 June 2019, *Dance Monkey* entered the Spotify Top 200 in Australia and Sweden. Norway followed three days later, then Finland, then Lithuania. It reached the United States on day 50 and Nicaragua, the last country to fall, on day 164. I know this because twenty-three Claude Code agents spent a weekend turning a six-year-old, half-finished scraper of mine into a database that can answer the question." %}

The repo is [explore-spotify](https://github.com/aannapureddy/explore-spotify), a fork of a Django + MySQL + Celery project from March 2020 that was meant to write "the top 200 songs per country per week into a small mysql db". It never got far, and by now both of its data sources are gone: spotifycharts.com stopped serving CSV downloads, and Spotify removed audio features from its API for new apps. My whole prompt was a few lines long:

> Complete the repo here […]. Instead of postgres/mysql just use duckdb for simplicity. Go bananas on building this repo. Create many features and visualizations. Step 1 of this plan should be to create a roadmap on github using github specific tooling around issues/tasks etc. Then each new feature should be associated with that issue/task. Feel free to delegate subagents to accomplish tasks in parallel.

That last sentence turned out to be the interesting part. Before the details, here is what the result can do. Every square is one of the 68 countries with a Spotify Top 200 chart. The colours are the three songs that were #1 in the most countries that week.

{% include components/widget.html id="no1-world" title="#1 around the world · scrub or press play" fallback="/assets/posts/twenty-three-agents-one-roadmap/no1-world.png" alt="Tile map of 68 countries coloured by their #1 song in the week of 17 July 2017, when Despacito topped most of them." caption="*Data:* `worldmap_weekly` mart, 256 weeks from January 2017 to November 2021. The #1 is the track with the most Top 200 streams that week; versions of a song with different Spotify IDs count as one song. Hover or tap a square for that country's #1." size="wide" height="560" %}

Press play and watch the colours. *Shape of You* holds most of the map in early 2017. *Despacito* owns Latin America from January, and its Justin Bieber remix takes most of the rest of the world by May. Across the five years, *Shape of You* has the most country-weeks at #1 (542), then *Dance Monkey* (416) and *Señorita* (361). Italy, Japan and Brazil almost never join the crowd: in fewer than one week in fifteen does their #1 match the week's most common one.

## From a dead scraper to one DuckDB file

The rebuild is a single Python package (`uv`, Typer, DuckDB) that loads everything into one database file:

- **Charts.** The Kaggle *Spotify Charts* dump: 26,173,514 rows of daily Top 200 and Viral 50 charts for 69 countries plus Global, January 2017 to December 2021. The loader reads the 3.48 GB CSV in 17.6 seconds, all in DuckDB SQL inside one transaction.
- **Audio features.** A public Hugging Face dataset of 89,741 tracks across 114 genres, standing in for the API endpoint Spotify took away.
- **My own listening.** An importer for Spotify's Extended Streaming History export, and an OAuth client for the live API (top items, recent plays, playlists). Both write only to tables marked private. More on that below.

On top of that sit 31 SQL mart files, a 17-page Streamlit app, a DuckDB-WASM static site on [GitHub Pages](https://aannapureddy.github.io/explore-spotify/), and 427 tests.

{% include components/stats.html items="26.2M|daily chart rows;23|agents, up to nine at once;30|merged pull requests;427|tests, green in CI" %}

{% include components/figure.html src="/assets/posts/twenty-three-agents-one-roadmap/country-similarity.png" alt="Streamlit page titled Country Similarity, with headline numbers (67 countries compared, most similar pair El Salvador, most distinctive Turkey) above a clustered heatmap and dendrogram of country pairs." caption="One of the 16 Streamlit pages: country similarity, by the overlap of each country's Top 200 in 2021. The US is closest to Canada (Jaccard 0.66); Turkey, Japan, India and Brazil are the loners." size="wide" %}

## The roadmap was the orchestrator

Claude's first move wasn't code. It asked me three questions (which stack, which data sources, and who merges), then built a roadmap with `gh`: labels, four milestones, four epics with sub-issues, 26 feature issues with full specs in their bodies, a pinned tracker issue, and a Projects board. Every issue said which files it owned, which tables it would create and whether they were public or private, and how to check it against real data.

{% include components/figure.html src="/assets/posts/twenty-three-agents-one-roadmap/roadmap.png" alt="GitHub issue #31, titled Roadmap, marked Done. It lists the process (one issue, one branch, one PR with Closes #N) and checked-off issues grouped into Wave 1 Foundation, Wave 2 Ingestion and Wave 3 Analytics pages." caption="The pinned [Roadmap issue](https://github.com/aannapureddy/explore-spotify/issues/31), after the fact. Every box is an issue, a branch, a pull request and, usually, an agent." size="wide" %}

From then on the unit of work was the ticket. The contract fits in one line of `CONTRIBUTING.md`:

> One issue → one branch (`feat/<issue>-<slug>`) → one PR whose body says `Closes #<issue>`.

The work went out in waves, ordered by dependency rather than by feature. Claude wrote the foundation itself, because everything else imports it. Then four agents built the four loaders in parallel. Once those merged, Claude loaded the full real dataset into a shared database so that every later agent could test its page against 26 million real rows rather than a fixture. It then started the analytics pages six at a time, and at the peak nine agents were running at once. Each agent worked in its own git worktree from a shared instruction file. The file said: read the merged loaders before writing SQL, touch no file you don't own, check against the real data, open a PR, don't merge. After the first batch, Claude appended what that batch had learned to the same file, so the second batch started smarter.

Claude kept two jobs for itself: reviewing every PR and merging it. A small `merge.sh` waited for CI, squash-merged, and retried when two merges raced. For the privacy-critical export PR, it read the code itself before merging. Here is how the weekend went, in Pacific time:

{% include components/timeline.html items="Sat 11:33|Prompt. Three questions, then the roadmap: 4 epics, 26 issues, a pinned tracker, a board;Sat 11:48|Foundation merged. Four loader agents start in parallel;Sat 12:01|All four loaders merged. The shared 26M-row database is built and six page agents start;Sat 12:19|The usage limit stops every running agent mid-task. The first of three times;Sat evening|Agents resume where they stopped. Pages merge in clusters as CI goes green;Sun morning|I approve publishing the site. The last feature PRs merge and the first deploy fails;Sun 13:05|Deploy fixed, site boot sped up. 30 PRs merged, every roadmap issue closed" %}

My part was small but real. I picked the stack (Streamlit *and* a static DuckDB-WASM site), the sources, and the merge policy. I refreshed a `gh` token scope so it could create the board. I typed "keep going at 9:20, start the next batch when ready" when the usage limit hit. I said yes to publishing a public site, and later chose how to work around a dataset that disappeared. Everything else was the agents and the tickets.

## How a hit travels

Issue #14 asked for a page on how songs spread between countries. The idea is easy and the edge cases are not, and the agent's handling of them is my favourite thing in the repo. A country can't "first chart" a song on the day its own chart data begins, so the first 14 days of every country's data are censored, and so are the 14 days after any gap of more than a week. Countries whose data starts after a song's debut (South Korea, Russia, Ukraine, India, Egypt) don't count for that song at all. The widget below replays the result. Hatched squares charted the song but are censored.

{% include components/widget.html id="hit-spread" title="How a hit spreads · pick a song, press replay" fallback="/assets/posts/twenty-three-agents-one-roadmap/hit-spread.png" alt="Tile map showing the countries that charted Dance Monkey, shaded from red (early) to blue (late), with a step curve of countries charting it over 164 days." caption="*Data:* `diffusion_first_seen`, the first Top 200 day of each song in each country. Red squares charted it early and blue ones late; the outlined square is the origin. Below the map: countries charting it over time, with the day it entered the Global chart." size="wide" height="720" %}

The five songs spread in very different ways:

- ***Dance Monkey*** went from Australia through Scandinavia, entered the Global chart on day 37, reached the US on day 50 and reached Latin America last.
- ***Roses (Imanbek Remix)*** started in Lithuania and Latvia, took 113 days to reach half its countries, and only arrived in the US on day 138.
- ***Heat Waves*** is the slow burn. It charted in Australia and nowhere else for two months, and needed 408 days to reach its last country.
- ***Tusa*** charted in 17 countries on its first day, nearly all of them Latin American. Denmark and Finland took almost three months.
- ***Blinding Lights*** is the control: 54 countries on day zero. A global release by a major artist leaves nothing to replay.

That last pattern is common. It's why the page's "leading countries" view only counts hits that took at least a week to reach half their countries. Among those, the US charts 29% of them first and Canada 26%. The agent also noticed that New Zealand and Australia often lead by exactly one day, and flagged that as time zones, not taste.

## The sound of a country

Audio features come from a different dataset than the charts, so the two have to be joined. Joining on Spotify track IDs covered only **29.0%** of chart streams, because the same recording has different IDs in different markets and releases. Issue #10 added name-based matching on normalised titles and primary artists, with decorations like "feat." and "Remastered 2011" stripped out. That raised coverage to **44.2%**. The agent hand-checked 40 of the 7,169 new matches and found no wrong ones. It then showed that the rest of the gap can't be closed this way: none of the 400 most-streamed unmatched tracks are in the features dataset under any name.

So the fingerprints below cover a bit less than half of what each country streamed, and much less for some countries. Countries under 30% coverage are drawn hollow.

{% include components/widget.html id="sound-print" title="Sound fingerprints · pick a feature, tap a country" fallback="/assets/posts/twenty-three-agents-one-roadmap/sound-print.png" alt="Dot plot of danceability by country, grouped by region. Latin American countries cluster at the high end, Asian countries at the low end, and a dashed line marks the Global chart." caption="*Data:* `countrysound_monthly`, stream-weighted means over each country's Top 200 tracks with audio features, 2017–2021 (tempo excludes tracks whose tempo is 0). Hollow dots: under 30% of streams matched." size="wide" height="640" %}

The danceability view is the striking one. The 16 most danceable charts are all Latin American, with Paraguay on top (0.744 against 0.690 for Global), and Spain is the first country outside the region. Switch to *Major key* and Hong Kong, Japan and Taiwan lead, with about three quarters of their streams in major keys. Japan also has the most energetic chart of any country. On the same page, the agent's trend panels give a dull answer to "are hits getting sadder?": on the Global chart, valence barely moved between 2017 and 2021, while tempo went from 118.8 to 123.4 BPM.

## Keeping my listening out of it

Half of this project reads personal data: my streaming history and my live Spotify account. The other half publishes a website. The thing that keeps them apart is a convention set up in the very first PR, before any agent existed. Every table is registered as public or private when it's created:

**[`sql/schema/00_core.sql`](https://github.com/aannapureddy/explore-spotify/blob/master/src/explore_spotify/sql/schema/00_core.sql)**
```sql
CREATE TABLE IF NOT EXISTS table_registry (
    table_name  VARCHAR PRIMARY KEY,
    visibility  VARCHAR NOT NULL CHECK (visibility IN ('public', 'private')),
    source      VARCHAR NOT NULL,          -- core | charts | tracks | history | api | derived
    description VARCHAR
);
```

The site export (#26) is an allowlist in code. Each dataset is a name, a query, a row cap and the list of tables it reads. Before anything is written, each listed table has to be registered public, and the query text is scanned so it can't read a table it didn't list:

**[`explore_spotify/export.py`](https://github.com/aannapureddy/explore-spotify/blob/master/src/explore_spotify/export.py)**
```python
def check_dataset(ds: Dataset, registry: dict[str, str]) -> None:
    """Raise ExportError unless every object the dataset reads is declared and registered public."""
    declared = {s.lower() for s in ds.sources}
    undeclared = referenced_objects(ds.sql) - declared - {c.lower() for c in ds.ctes}
    if undeclared:
        raise ExportError(f"dataset {ds.name!r} reads undeclared objects: {sorted(undeclared)}")
    for src in sorted(declared):
        vis = registry.get(src)
        if vis is None:
            raise ExportError(f"dataset {ds.name!r}: source {src!r} is not in table_registry")
        if vis != "public":
            raise ExportError(f"dataset {ds.name!r}: source {src!r} is {vis}; only public data is exported")
```

A failed check means nothing gets written. The deploy workflow then runs a separate `verify-site` step. It checks the folder about to be published against a freshly initialised, empty database: every dataset must come from public tables, and the folder may contain no file the manifest doesn't list. On the live site, requesting `data/plays.parquet` returns a 404, as it should.

The personal pages are honest about their limits too. There's no real export or API credential on the machine that built them, so they were tested only with hand-written fixtures and synthetic plays. The PRs and the final report say so.

{% include components/callout.html type="warn" title="The dataset that vanished mid-build" body="The charts loader originally downloaded the Kaggle dump anonymously. By the second day that URL returned 404, so the first Pages deploy, which rebuilt the database in CI, failed in its build step. Kaggle had closed anonymous downloads. The fix splits the problem: the loader now needs a Kaggle login, and the site deploys the 10.1 MB of aggregated public Parquet from a `site-data` GitHub release, which `verify-site` checks before every deploy." %}

## Field notes

The agents did not get everything right the first time. These are the moments worth keeping.

**Two agents fixed the same bug.** The shared `norm_text` macro, used to build artist keys from names, deleted every non-Latin character. In the charts data that would have given 8,961 Korean, Japanese, Cyrillic and other artists the same ID, `name:`. The charts agent and the audio-features agent each found and fixed it, so their PRs conflicted. Claude kept the charts agent's version, because it also kept combining marks (`\p{M}`), which Thai and Devanagari names need.

**The usage limit is a scheduler.** Three times, every running agent stopped mid-task with "You've hit your 5-hour limit". Their work was saved, and after each reset Claude sent each one a short message saying where it had stopped and to carry on. One resumed agent turned up in Claude's own worktree instead of its own. Another found its worktree gone, and created a new one rather than touch another agent's uncommitted files.

**Too many test suites, ten cores.** With several agents running pytest at once, the load average hit 24, and local runs that take three minutes in CI dragged past 20. Claude checked `ps` to make sure nothing was stuck, then waited. CI stayed the source of truth.

**Cosine similarity likes white noise.** The "songs like X" page started with cosine similarity over feature vectors. On real data it put a track called *Buffered White Noise* (tempo 0) in *Bohemian Rhapsody*'s top five at 0.97, because cosine only compares direction. The agent kept cosine as the default and added Euclidean distance as an option, with a note explaining the difference.

**DuckDB 2 moved under everyone's feet.** The machine had DuckDB 2.0.1 while `pyproject.toml` allowed 1.x, so the agents collected rules that work on both, and the docs agent wrote them into `CONTRIBUTING.md`:

```text
- no arrow lambdas: list_transform(l, x -> x + 1)  → [x + 1 FOR x IN l]
- ORDER BY <col> can fail to bind with GROUP BY ALL → order outside a subquery
- `at` is reserved and can't name a CTE
- relations re-run on every call and have no fetchone() → use con.execute(...)
```

## The site boots in under a second

After the build I asked for one more thing: some pages load slowly, so speed them up if possible. The Streamlit pages were fine. Measured in a real browser on the full data, each was fully drawn in 0.2 to 1.1 seconds, or 1.8 seconds for the heaviest page on a cold server. The static site was the slow one. A phase profile on the live page showed why. At boot, DuckDB-WASM created nine views over the Parquet files one at a time, each over HTTP range requests, and that took 890 ms before any page could run a query. Fetching the same files whole and registering them as buffers took 53 + 63 ms.

The fix in #68 loads each dataset only when a query first mentions it:

**[`site/js/db.js`](https://github.com/aannapureddy/explore-spotify/blob/master/site/js/db.js)**
```js
function load(d) {
  if (!loaded.has(d.name)) {
    const p = (async () => {
      const r = await fetch(new URL(d.file, DATA_URL));
      if (!r.ok) throw new Error(`data/${d.file}: HTTP ${r.status}`);
      const buf = new Uint8Array(await r.arrayBuffer());
      const { db, conn } = await getDB();
      await db.registerFileBuffer(d.file, buf);
      await conn.query(`CREATE OR REPLACE VIEW "${d.name}" AS SELECT * FROM read_parquet('${d.file}')`);
    })();
    p.catch(() => loaded.delete(d.name)); // allow a retry after a network error
    loaded.set(d.name, p);
  }
  return loaded.get(d.name);
}
```

{% include components/compare.html left_title="Before (#60)" left="All 9 Parquet views bound at boot over sequential HTTP range requests. **Map first drawn after 2.7 s** (4.5 s in an earlier run)." right_title="After (#68)" right="Each dataset fetched whole, in parallel, the first time a query names it. The map needs 0.5 MB of the 10 MB. **Map first drawn after 0.74–0.84 s** live." %}

## What the tickets bought

Twenty-three agents writing code at the same time sounds like chaos, and in a chat window it would have been. Here every agent had a ticket that said what done looked like, a branch nobody else touched, a real dataset to check against, and a CI run that decided whether its work landed. The roadmap is still there with every box ticked, and each tick links to a PR that explains itself. Most of the cleverness in this project went into the tickets, not the agents.

[The site is live](https://aannapureddy.github.io/explore-spotify/), and so is [the repo](https://github.com/aannapureddy/explore-spotify). Go find out where your favourite song charted first.
