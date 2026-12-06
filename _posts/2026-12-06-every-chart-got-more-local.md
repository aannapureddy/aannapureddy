---
title: "Every Country's Chart Got More Local"
date: 2026-12-06 15:12:00 -0600
kicker: "Five years of Spotify charts"
subtitle: "I loaded five years of daily Spotify charts from 69 countries into one DuckDB file. The world drifted apart, Christmas returns, and most hits reach half their countries on day one."
accent: "#e5383b"
accent_2: "#2b59c3"
hero_style: mesh
custom_css: true
custom_js: true
ai_assisted: true
tags: [spotify, music, data-viz, duckdb]
description: "Five years of daily Spotify charts from 69 countries: charts got more local, most hits land everywhere on day one, and Christmas always comes back."
---

{% include components/lede.html text="In 2017, the typical country's Spotify Top 200 got 31% of its streams from songs that weren't on that week's Global chart. By 2021 it was 49%. Every one of the 56 countries with charts in both years moved the same way. Japan went from 42% to 91%, and Greece from almost nothing to three quarters." %}

That's the finding I didn't expect when I put five years of daily Spotify charts into one database. The project is [explore-spotify](https://github.com/aannapureddy/explore-spotify), which started life in 2020 as a scraper I never finished. Now it's a [DuckDB](https://duckdb.org/) file with every daily Top 200 and Viral 50 chart from January 2017 to December 2021, a 16-page analysis app, and a [public site](https://aannapureddy.github.io/explore-spotify/) that runs SQL in your browser. Both of my original data sources are gone: spotifycharts.com no longer serves downloads, and Spotify stopped giving new apps audio features. So I picked two public replacements, the Kaggle *Spotify Charts* dump and an audio-features dataset on Hugging Face, and went looking for patterns.

{% include components/stats.html items="26.2M|daily chart rows;69|countries, plus Global;89.7k|tracks with audio features;5|years, 2017 to 2021" %}

## When the whole world agreed

Start with the old picture, when one song could own the planet. Each square below is one of the 68 countries with a Top 200 chart. The three songs that were #1 in the most countries that week get a colour. Press play.

{% include components/widget.html id="no1-world" title="#1 around the world · scrub or press play" fallback="/assets/posts/every-chart-got-more-local/no1-world.png" alt="Tile map of 68 countries coloured by their #1 song in the week of 17 July 2017, when Despacito topped most of them." caption="A country's #1 is the song with the most Top 200 streams that week, January 2017 to November 2021. Versions of a song with different Spotify IDs count as one song. Hover or tap a square for that country's #1." size="wide" height="560" %}

Early 2017 belongs to *Shape of You*. *Despacito* owns Latin America from January, and its Justin Bieber remix takes most of the rest of the world by May. Then the map starts to fracture, a few colours at a time.

Over the five years, *Shape of You* was #1 in more country-weeks (542) than any other song, ahead of *Dance Monkey* (416) and *Señorita* (361). On the Global chart it picked up 2.92 billion streams and sat in the Top 200 for 1,078 days without a break. It also holds the longest #1 run in any country in the data: 33 straight weeks in Japan. That's worth remembering for the next section. The record for days at #1 on the Global chart belongs to *Dance Monkey*, with 120. The longest unbroken #1 streaks were *rockstar* and *Shape of You*, at 97 days each.

The charts are also a graveyard of one-hit wonders. Of the 1,804 artists who made the Global chart, 55% did it with exactly one song. These are the biggest of them, by Global-chart streams:

| Artist | The one hit | Global-chart streams |
|---|---|---|
| Powfu | *death bed (coffee for your head)* | 997M |
| Masked Wolf | *Astronaut In The Ocean* | 742M |
| Dynoro | *In My Mind* | 670M |
| Y2K | *Lalala* | 592M |
| Wham! | *Last Christmas* | 578M |

Wham! were hardly a one-hit act in the 1980s, but only one of their songs made the Global chart in these five years. It comes back every December.

## Every chart got more local

Here's the measure behind the title. For every country and week, I took the share of its Top 200 streams that went to songs *not* on that week's Global Top 200. It's a rough proxy for local music, since the data has no language or nationality field. But it captures what I care about: how much a country listens to things the rest of the world doesn't.

{% include components/widget.html id="local-map" title="How local is each chart · pick a year" fallback="/assets/posts/every-chart-got-more-local/local-map.png" alt="Tile map of countries shaded by the share of their Top 200 streams from songs not on the Global chart in 2017, mostly pale, with Brazil, France, Finland and Turkey darker." caption="Share of each country's Top 200 streams from songs that weren't on the Global Top 200 that week, by calendar year. Countries with less than a quarter of a year of data are left out. Hover or tap a square to compare with its first year." size="wide" height="560" %}

Click from 2017 to 2021 and the map darkens everywhere. All 56 countries with charts in both years ended up more local. Greece went from 1% to 74%, Poland from 25% to 77%, and Japan from 42% to 91%. The country that barely moved, Finland (58% to 60%), was already one of the most local in 2017.

{% include components/callout.html type="note" title="Is it just short charts?" body="In 2017, Spotify's charts for smaller markets were often shorter than 200 songs, because only tracks above a stream threshold were listed. Greece averaged 73 songs a day that year. Short charts are dominated by global hits, which would exaggerate the trend. So I reran it on the 37 countries that already had full 200-song charts in 2017. All 37 still got more local, and the median went from 34% to 51%." %}

Across the whole period, the most local charts were Morocco (79%), Ukraine (78%), Thailand (76%) and Brazil (75%). The least local were Luxembourg (9%), the UAE (15%), Canada (17%) and the US (22%). The US is low partly by construction: the Global chart is built from everyone's streams, and the US alone accounts for 21% of all country-chart streams in the data. A song big in America is, almost by definition, on the Global chart.

The same split shows up when you compare whole charts. Measured by the overlap of their Top 200 songs in 2021, the US's closest match is Canada, with a Jaccard similarity of 0.65. The countries that share the least with everyone else are Turkey and Japan.

{% include components/figure.html src="/assets/posts/every-chart-got-more-local/country-similarity.png" alt="App page titled Country Similarity, with headline numbers (67 countries compared, most similar pair El Salvador, most distinctive Turkey) above a clustered heatmap and dendrogram of country pairs." caption="The country-similarity page in the app: Top 200 overlap for every pair of countries, clustered. Latin America, the German-speaking countries and the English-speaking countries form clear blocks." size="wide" %}

## How a hit travels

Songs still cross borders, and the order in which they do it is fun to watch. To see it, I recorded the first day each song appeared on each country's chart.

That needs one rule to be honest. A country can't "first chart" a song on the day its own data begins. So the first 14 days of every country's data are ignored, and so are the 14 days after any gap of more than a week. Countries whose data starts after a song's debut, like South Korea or Ukraine, don't count for that song at all. In the widget below, those countries are hatched.

{% include components/widget.html id="hit-spread" title="How a hit spreads · pick a song, press replay" fallback="/assets/posts/every-chart-got-more-local/hit-spread.png" alt="Tile map showing the countries that charted Dance Monkey, shaded from red (early) to blue (late), with a step curve of countries charting it over 164 days." caption="The first Top 200 day of each song in each country. Red squares charted it early and blue ones late; the outlined square is where it started. Below the map: the number of countries charting it over time, and the day it entered the Global chart." size="wide" height="720" %}

The five songs spread in very different ways:

- ***Dance Monkey*** started in Australia and Sweden on 11 June 2019. It reached Norway three days later, entered the Global chart on day 37 and the US on day 50, and arrived in Latin America last. Nicaragua was the final country, on day 164.
- ***Roses (Imanbek Remix)*** started in Lithuania and Latvia. It took 113 days to reach half its countries and only arrived in the US on day 138.
- ***Heat Waves*** is the slow burn. It charted in Australia and nowhere else for two months, and needed 408 days to reach its last country.
- ***Tusa*** charted in 17 countries on its first day, nearly all of them Latin American. Denmark and Finland took almost three months.
- ***Blinding Lights*** is the other extreme: 54 countries on day zero.

*Blinding Lights* is the normal case. Of the 2,780 songs that became global hits (they reached the Global Top 50 or charted in at least 30 countries), 1,968 (71%) reached half their eventual countries on their very first day. Big releases simply land everywhere at once. Only 406 took a week or more, and those are the ones where the question "who was first?" means anything. Among them, the US charted the song first 28% of the time, Canada 24% and Norway 18%. The most surprising name is Denmark: it was the *only* first country 29 times, nearly as often as the US (31).

## Christmas always comes back

Every December, a few dozen songs from decades ago climb back up the charts and then vanish in January. *All I Want for Christmas Is You* hit #1 on the Global chart every December from 2017 to 2021. *Last Christmas* peaked at #2 in all five of those Decembers and never once got to #1.

How much a country gives in to it varies enormously. I measured each country's December by the share of its Top 200 streams that went to holiday songs: tracks that get at least half of a year's streams in December, in at least two different years.

{% include components/widget.html id="xmas-map" title="The Christmas map · pick a December" fallback="/assets/posts/every-chart-got-more-local/xmas-map.png" alt="Tile map of countries shaded by the share of December 2020 streams from holiday songs: dark in the UK, Ireland, Austria, Canada and the Nordics, near zero across Latin America." caption="Share of each country's December Top 200 streams that went to holiday songs. Countries with fewer than 7 December chart days are left out. Hover or tap a square for its biggest holiday song." size="wide" height="560" %}

In December 2020, holiday songs took 45% of the UK's Top 200 streams, 42% of Austria's and 41% of Ireland's. In Argentina, Paraguay and Uruguay, it was under 0.1%. Latin America's December charts look like any other month's. Australia, where Christmas falls in summer, sits in between, at about 19%.

## What a country sounds like

The audio-features dataset gives each track numbers like danceability, energy, valence (how happy it sounds) and tempo. Weight those by streams and you get a sound for each country. There's a catch, though. The features dataset only covers about 44% of all Top 200 streams, and much less for some countries. Countries under 30% are drawn hollow below, so you know not to trust them much.

{% include components/widget.html id="sound-print" title="Sound fingerprints · pick a feature, tap a country" fallback="/assets/posts/every-chart-got-more-local/sound-print.png" alt="Dot plot of danceability by country, grouped by region. Latin American countries cluster at the high end, Asian countries at the low end, and a dashed line marks the Global chart." caption="Stream-weighted averages over each country's Top 200 tracks that have audio features, 2017–2021 (tempo leaves out tracks with a tempo of 0). Hollow dots: under 30% of streams matched." size="wide" height="640" %}

The danceability view is the striking one. The 16 most danceable charts are all Latin American, with Paraguay on top (0.744, against 0.690 for the Global chart), and Spain is the first country outside the region. Switch to *Valence* and Taiwan has the least cheerful chart in the data (0.425), followed by Hong Kong and Singapore, while Uruguay is the happiest (0.628). Japan has the most energetic chart of all. And around three quarters of the streams in Hong Kong, Japan and Taiwan are songs in a major key, more than anywhere else.

Hits didn't get much sadder, at least on the Global chart: valence went from 0.537 in 2017 to 0.525 in 2021. What changed is speed. The average tempo rose from 118.8 to 123.4 BPM, while danceability slipped from 0.698 to 0.670.

The same features power a "songs like this" page. My first version ranked songs by cosine similarity, and it made a ridiculous mistake on *Bohemian Rhapsody*.

{% include components/compare.html left_title="Cosine similarity" left="Compares only the *direction* of a song's feature profile. *Bohemian Rhapsody*'s #5 match: **Buffered White Noise**, a meditation track with a tempo of 0, at 0.966." right_title="Euclidean distance" right="Compares *where* the song sits. White noise is 3.94 away, while the real matches are all within 1.1. It drops out of the list." %}

White noise points the same way as a slow, quiet, acoustic rock ballad. It's just much more extreme. Cosine similarity can't tell those apart. I kept cosine as the default, because it finds good matches for most songs, and added Euclidean distance as a switch for cases like this.

## One file, and a site that runs SQL

Under all this is a single DuckDB file of 26,173,514 chart rows. I chose DuckDB because a database that's just a file is easy to copy, share and query from anywhere, and it's fast: the 3.5 GB charts CSV loads in under 20 seconds. The analysis pages run in [Streamlit](https://streamlit.io/). Six of them read my own listening history and Spotify account, so every table is tagged public or private. Only aggregates built from public tables are ever exported to the site, so my personal data never leaves my laptop.

The site is my favourite part. It runs [DuckDB-WASM](https://duckdb.org/docs/api/wasm/overview), the same database compiled for the browser, against about 10 MB of pre-aggregated Parquet files. There's no server, so your queries run on your own machine. To make it start fast, each file is downloaded only when a query first mentions it. The map needs half a megabyte of the ten, and draws in under a second.

**[`site/js/db.js`](https://github.com/aannapureddy/explore-spotify/blob/master/site/js/db.js)**
```js
function load(d) {
  if (!loaded.has(d.name)) {
    const p = (async () => {
      const r = await fetch(new URL(d.file, DATA_URL));
      const buf = new Uint8Array(await r.arrayBuffer());
      const { db, conn } = await getDB();
      await db.registerFileBuffer(d.file, buf);
      await conn.query(`CREATE OR REPLACE VIEW "${d.name}" AS SELECT * FROM read_parquet('${d.file}')`);
    })();
    // …
  }
  return loaded.get(d.name);
}
```

I built it over a weekend with Claude Code doing most of the typing. The questions, the data sources and the stack were my calls.

Five years of charts say the world is listening to more of its own music, not less. Except in December, when much of it sings along to Mariah Carey. [The site is live](https://aannapureddy.github.io/explore-spotify/), and so is [the repo](https://github.com/aannapureddy/explore-spotify). Go see what your country sounds like.
