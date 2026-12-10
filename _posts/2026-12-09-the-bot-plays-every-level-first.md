---
title: "The Bot Plays Every Level First"
date: 2026-12-09 23:05:00 -0600
kicker: "bear-io · part 2 of 2"
subtitle: "A beam search plays every level of my Rust platformer before anyone else does. It proves each level beatable, each trick necessary and each bean reachable, and it sets the par times."
accent: "#d39a12"
accent_2: "#2e7d5b"
hero_style: mesh
custom_css: true
custom_js: true
ai_assisted: true
tags: [gamedev, game-design, search, rust, bear-io]
description: "How a beam search over a deterministic Rust platformer proves levels beatable and tricks necessary, sets par times, and found jumps and beans only a bot could reach."
---

{% include components/lede.html text="[Part 1](https://aannapureddy.github.io/aannapureddy/2026/12/09/a-platformer-you-can-diff/) covered how bear-io is built: all of its gameplay is one deterministic Rust function. This part is about what that makes possible. If the same inputs always give the same game, a program can play the game thousands of times, try every option and report back. bear-io's bot plays every level as every hero before any person does. Its runs are the test suite, the par times and the game's *Watch the bot* mode." %}

<figure class="shot wide">
  <img src="{{ '/assets/posts/the-bot-plays-every-level-first/watch-the-bot.webp' | relative_url }}" alt="Bear runs along a brick street at night beside a totem pole, with the caption bar THE BOT IS PLAYING, hold F: fast forward." width="1280" height="720">
  <figcaption>Press B on the level map and the game plays the bot's recording of that level. The game draws every frame; the bot only chose the keys.</figcaption>
</figure>

{% include bear-io-demo.html watch="rainier" hero="murpin" height=540 caption="The real game, in this page, replaying the bot's no-hit run of Mt. Rainier as Murpin. Hold F to fast-forward." %}

{% include components/stats.html items="21|bot runs: every level, every hero, no hits;168k|moves the bot tried to cross one fish gap;11 KB|all 21 recordings, combined;18|Golden Bean huts only one hero could open" %}

## How the bot plays

The bot never looks at pixels. It works on the simulation directly. Every round it takes up to 300 saved game states. It tries each of nine moves on each one, holding the keys for 8 frames, and throws away any attempt in which the hero got hurt or died. It then keeps the 300 survivors that got furthest right. That's a [beam search](https://en.wikipedia.org/wiki/Beam_search), and it costs nothing but CPU, because one simulation step takes about a microsecond.

<figure class="dg">
<svg class="dg-small" viewBox="0 0 440 560" role="img" aria-label="The beam search loop. Start from up to 300 states. Try 9 moves on each for 8 frames using World::step. Drop any that got hurt or died. Rank by how far right. Keep at most 2 per 6-pixel cell, the best 300. If the goal is reached, follow the parents back to get the winning line; otherwise repeat.">
  <defs><marker id="ah2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="dg-ah"/></marker></defs>
  <rect class="dg-box dg-core" x="40" y="6" width="360" height="62" rx="12"/>
  <text class="dg-h" x="220" y="32" text-anchor="middle">the frontier: up to 300 states</text>
  <text class="dg-s" x="220" y="54" text-anchor="middle">each a full copy of the World</text>
  <path class="dg-ln" d="M220 68 V96" marker-end="url(#ah2)"/>
  <rect class="dg-box" x="40" y="100" width="360" height="74" rx="10"/>
  <text class="dg-h" x="220" y="126" text-anchor="middle">try 9 moves on each</text>
  <text class="dg-s" x="220" y="148" text-anchor="middle">wait · left · right · jump · left/right jump</text>
  <text class="dg-s" x="220" y="166" text-anchor="middle">ability · ability + run · ability + jump</text>
  <path class="dg-ln" d="M220 174 V202" marker-end="url(#ah2)"/>
  <rect class="dg-box" x="40" y="206" width="360" height="56" rx="10"/>
  <text class="dg-code" x="220" y="232" text-anchor="middle">8 × World::step(&amp;input)</text>
  <text class="dg-s" x="220" y="252" text-anchor="middle">0.13 s of game time per move</text>
  <path class="dg-ln" d="M220 262 V290" marker-end="url(#ah2)"/>
  <rect class="dg-box dg-badbox" x="40" y="294" width="360" height="44" rx="10"/>
  <text class="dg-h dg-badt" x="220" y="322" text-anchor="middle">hurt or dead? thrown away</text>
  <path class="dg-ln" d="M220 338 V366" marker-end="url(#ah2)"/>
  <rect class="dg-box" x="40" y="370" width="360" height="74" rx="10"/>
  <text class="dg-h" x="220" y="396" text-anchor="middle">rank by how far right</text>
  <text class="dg-s" x="220" y="418" text-anchor="middle">at most 2 per 6 × 6 px cell, so the</text>
  <text class="dg-s" x="220" y="436" text-anchor="middle">beam doesn't fill up with near-copies</text>
  <path class="dg-ln" d="M220 444 V472" marker-end="url(#ah2)"/>
  <rect class="dg-box dg-goodbox" x="40" y="476" width="360" height="58" rx="10"/>
  <text class="dg-h" x="220" y="500" text-anchor="middle">goal reached?</text>
  <text class="dg-s" x="220" y="522" text-anchor="middle">yes: walk the parents back to get the run</text>
  <path class="dg-ln dg-acc" d="M40 418 H14 V37 H36" marker-end="url(#ah2)"/>
  <text class="dg-s dg-ink" x="10" y="250" transform="rotate(-90 10 250)" text-anchor="middle">no: best 300 become the next frontier</text>
</svg>
<figcaption>One round of the search. The real loop is in <code>playthrough.rs</code>; it also packs the saved states into an arena every 25 rounds so memory stays flat.</figcaption>
</figure>

Here is that loop on a real stretch: Murpin, Pike Place Market, columns 100 to 152, the gap where a fishmonger throws fish you can stand on. Each dot is a state the search kept. Scrub through the rounds and watch the beam pile up at the water, then find its way across.

{% include components/widget.html id="beam" fallback="/assets/posts/the-bot-plays-every-level-first/beam.webp" title="The bot's search, round by round · Pike Place Market, columns 100 to 152" alt="A side view of the level around the fish gap, with dots for every state the beam search kept in one round, and the winning line drawn when the search ends." caption="Real data: the bot's search loop run with a recorder attached (positions rounded to 4 px). The fish and fishmongers in the replay come from the same run." size="wide" height="420" %}

The search took 66 rounds, tried 168,392 moves and ran 1.33 million simulation steps. The line it found takes 8.9 seconds. Most of its 67 moves are *Right*, but at the water it plays *Jump*, *LeftJump*, *Wait*, *Wait*: it backs off and stands at the edge until a fish lands.

## Proofs that work in both directions

Once a search can play the game, a level design becomes a claim the test suite can check. bear-io's slow tests make two kinds:

<figure class="dg">
<svg class="dg-small" viewBox="0 0 440 330" role="img" aria-label="Two kinds of proof. Beatable: the level as shipped, the bot finds a run with no hits for every hero, and the test passes. Required: the level with every fishmonger deleted, the same search runs 200 rounds and finds nothing, and the test passes.">
  <defs><marker id="ah3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="dg-ah"/></marker></defs>
  <text class="dg-h dg-ink" x="105" y="22" text-anchor="middle">Beatable</text>
  <text class="dg-h dg-ink2" x="335" y="22" text-anchor="middle">Required</text>
  <rect class="dg-box" x="4" y="38" width="202" height="70" rx="10"/>
  <text class="dg-t" x="105" y="66" text-anchor="middle">the level as shipped</text>
  <text class="dg-code" x="105" y="92" text-anchor="middle">level1.txt</text>
  <rect class="dg-box" x="234" y="38" width="202" height="70" rx="10"/>
  <text class="dg-t" x="335" y="66" text-anchor="middle">every fishmonger gone</text>
  <text class="dg-code" x="335" y="92" text-anchor="middle">.replace('M', ".")</text>
  <path class="dg-ln" d="M105 108 V134" marker-end="url(#ah3)"/>
  <path class="dg-ln" d="M335 108 V134" marker-end="url(#ah3)"/>
  <rect class="dg-box dg-soft" x="4" y="138" width="432" height="56" rx="10"/>
  <text class="dg-t" x="220" y="162" text-anchor="middle">the same beam search, no hits allowed</text>
  <text class="dg-s" x="220" y="182" text-anchor="middle">each hero, from the same start</text>
  <path class="dg-ln" d="M105 194 V220" marker-end="url(#ah3)"/>
  <path class="dg-ln" d="M335 194 V220" marker-end="url(#ah3)"/>
  <rect class="dg-box dg-goodbox" x="4" y="224" width="202" height="70" rx="10"/>
  <text class="dg-h" x="105" y="252" text-anchor="middle">finds a run</text>
  <text class="dg-s" x="105" y="276" text-anchor="middle">test passes</text>
  <rect class="dg-box dg-goodbox" x="234" y="224" width="202" height="70" rx="10"/>
  <text class="dg-h" x="335" y="252" text-anchor="middle">finds nothing</text>
  <text class="dg-s" x="335" y="276" text-anchor="middle">in 200 rounds: test passes</text>
  <text class="dg-s" x="220" y="320" text-anchor="middle">Delete the trick; if the bot still gets across, the trick was decoration.</text>
</svg>
<figcaption>The positive proof says the level can be done. The negative proof says the thing you designed it around is really needed.</figcaption>
</figure>

```rust
/// The wide gap can't be crossed without a fishmonger's fish, by
/// heroes without a dash.
fn the_wide_gap_cannot_be_crossed_without_a_fishmonger() {
    let src = include_str!("../../../assets/levels/level1.txt").replace('M', ".");
    let map = Tilemap::parse(&src).expect("level1 without mongers");
    for hero in [Hero::Murpin, Hero::Spawn] {
        let start = start_at(&map, hero, 100, 9, Tier::Small);
        let cfg = Search { max_generations: 200, ..Search::default() };
        assert!(find_run(start, reached_col(140), &cfg).is_none(),
            "{hero:?} found a way across without the fish");
    }
}
```

Because levels are text, deleting a mechanic is one `replace`. The positive proofs cover every act of every level, every boss and Beacon Hill's wave finale, for all three heroes, with no hits. Fourteen negative proofs cover the tricks: the fish gap, the salmon ledge and fish ladder, the Docks' barges, lift and ferry-deck pits, the rooftop and cellar umbrella pits, the Gum Wall and cellar tunnels, the container yard's ground-pound, the clock tower's scaffolds, the hall's wall, Bellevue's glass-bridge shuttles and Beacon Hill's light rail.

A negative proof is really "a 300-wide search found nothing in 200 rounds", not a mathematical proof, and it's only as good as the search. Some are deliberately scoped. Bear can air-dash across the fish gap, so that test only covers Murpin and Spawn. A skilled route for one hero is a feature, not a bug.

<div class="shots shots--bosses wide">
  <figure><img src="{{ '/assets/posts/the-bot-plays-every-level-first/boss-octopus.webp' | relative_url }}" alt="Bear fighting the Giant Burping Octopus in the Market's arena." width="960" height="540"><figcaption>Giant Burping Octopus</figcaption></figure>
  <figure><img src="{{ '/assets/posts/the-bot-plays-every-level-first/boss-geoduck.webp' | relative_url }}" alt="Bear in the Geoduck's arena on the Docks." width="960" height="540"><figcaption>The Geoduck</figcaption></figure>
  <figure><img src="{{ '/assets/posts/the-bot-plays-every-level-first/boss-ratking.webp' | relative_url }}" alt="Bear facing the Rat King in Pioneer Square's underground." width="960" height="540"><figcaption>The Rat King</figcaption></figure>
  <figure><img src="{{ '/assets/posts/the-bot-plays-every-level-first/boss-lockmaster.webp' | relative_url }}" alt="Murpin facing the Lockmaster sea lion at the Ballard Locks." width="960" height="540"><figcaption>The Lockmaster</figcaption></figure>
  <figure><img src="{{ '/assets/posts/the-bot-plays-every-level-first/boss-ceo.webp' | relative_url }}" alt="Bear facing the Tech CEO in Bellevue." width="960" height="540"><figcaption>The Tech CEO</figcaption></figure>
  <figure><img src="{{ '/assets/posts/the-bot-plays-every-level-first/boss-mountain.webp' | relative_url }}" alt="Bear facing the Mountain at the top of Mt. Rainier." width="960" height="540"><figcaption>The Mountain</figcaption></figure>
</div>
<p class="shots__note">All six bosses, as the bot found them: each is beaten by each hero without taking a hit. These frames come from the game replaying those recordings.</p>

## Beatable is not the same as playable

The first version of the fish gap passed both proofs. Then I played it, and reported back: *"There is an impossible jump as murpin/spawn. It must be the fish gap."*

The bot was right that the gap was beatable. It just wasn't beatable by a person. The far fishmonger stood on a one-tile block, and after hopping onto a floating fish the only way over was a mid-air stomp on his head, timed to the frame. The search found that line because it tries everything.

<figure class="shot narrow">
  <img src="{{ '/assets/posts/the-bot-plays-every-level-first/fishgap-greybox.webp' | relative_url }}" alt="The greybox version of the fish gap: a pink rectangle stands at the edge of a wide blue pool, with a small fish shape floating in the water and another on the far bank." width="960" height="539">
  <figcaption>My screenshot after the first fix: "This gap is too wide." (Greybox art: the shapes are hitboxes.)</figcaption>
</figure>

So the gap got a second test, one that plays like a person: walk to the edge, wait some time, run up, hop onto the fish with an ordinary jump, pause, hop again. It sweeps 95 waiting times and 128 jump patterns, 12,160 tries in all, and counts how many get across.

<figure class="dg">
<div class="hbars" role="img" aria-label="Share of human-style tries that cross the fish gap: original layout 9.5 percent, after the first fix 26 percent, after the second fix 44 percent.">
  <div class="hbar"><span class="hbar__l">Original layout</span><span class="hbar__t"><i style="width:9.5%"></i></span><b>9.5%</b></div>
  <div class="hbar"><span class="hbar__l">Flat far bank</span><span class="hbar__t"><i style="width:26.2%"></i></span><b>26%</b></div>
  <div class="hbar"><span class="hbar__l">6 tiles, 24 px fish</span><span class="hbar__t"><i style="width:44.3%"></i></span><b>44%</b></div>
</div>
<figcaption>Tries that cross, out of 12,160: 1,161, then 3,190, then 5,381. The test now fails below 35% of patterns, or if fewer than 60% of waiting times have some way across.</figcaption>
</figure>

The fixes came from reading the failures. First, the far bank was made flat, so the second hop is a plain jump. Then the gap went from 7 tiles to 6. That moved the fish's landing spot about 30 px past the edge, where a full jump flew right over it, so the monger moved back a tile and the fish grew from 16 to 24 px wide. This is the final layout's sweep:

{% include components/widget.html id="fish-gap" fallback="/assets/posts/the-bot-plays-every-level-first/fish-gap.webp" title="12,160 human-style tries at the fish gap · hover a cell" alt="A grid with waiting time across and 128 jump patterns down; filled cells are tries that crossed the gap. A strip on top shades each waiting time by how many patterns cross." caption="Real data: the `the_fish_gap_is_crossable_with_plain_hops` sweep, re-run on the shipped level with every result kept." size="wide" height="440" %}

The empty columns at each end are the fishmonger's rhythm. A fish floats for 2 seconds and the next lands about a second later, so if you go too early or too late there is nothing to land on. Between those dead zones, from about 0.7 to 2.3 seconds, the same 91 of 128 patterns cross every time. The timing that matters is when you go, not how you jump. The bot never needed that rhythm. A player has to learn it.

{% include bear-io-demo.html watch="market" hero="spawn" height=360 caption="The bot's Market run as Spawn. It reaches the fish gap about 20 seconds in and crosses it without breaking stride." %}

## Recordings become par times

A bot run is a list of moves, one per 8 frames, so it packs into one byte per move plus a version byte. A whole level is 343 to 695 bytes, and all 21 recordings come to 11 KB, small enough to live inside the game. The game replays each move by looking up the world's tick, so a recording can't drift out of sync. A test replays every recording on every build, so a level or physics change that breaks one fails CI.

<figure class="dg">
<svg class="dg-small" viewBox="0 0 440 300" role="img" aria-label="From bot run to medals: the bot's run is stored as one byte per 8 frames. It is used three ways: replayed in Watch the bot, replayed by a test on every build, and the fastest run of the three heroes becomes the par. Gold is par times 1.6, silver 2.4, bronze 3.6.">
  <defs><marker id="ah4" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="dg-ah"/></marker></defs>
  <rect class="dg-box dg-core" x="70" y="4" width="300" height="62" rx="12"/>
  <text class="dg-h" x="220" y="30" text-anchor="middle">bot run → demo bytes</text>
  <text class="dg-code" x="220" y="54" text-anchor="middle">02 02 03 00 02 05 …</text>
  <path class="dg-ln" d="M120 66 L60 104" marker-end="url(#ah4)"/>
  <path class="dg-ln" d="M220 66 V104" marker-end="url(#ah4)"/>
  <path class="dg-ln" d="M320 66 L380 104" marker-end="url(#ah4)"/>
  <rect class="dg-box" x="4" y="108" width="132" height="64" rx="10"/>
  <text class="dg-h" x="70" y="134" text-anchor="middle">Watch the bot</text>
  <text class="dg-s" x="70" y="156" text-anchor="middle">replayed by tick</text>
  <rect class="dg-box" x="154" y="108" width="132" height="64" rx="10"/>
  <text class="dg-h" x="220" y="134" text-anchor="middle">CI replay</text>
  <text class="dg-s" x="220" y="156" text-anchor="middle">stale demo fails</text>
  <rect class="dg-box" x="304" y="108" width="132" height="64" rx="10"/>
  <text class="dg-h" x="370" y="134" text-anchor="middle">par</text>
  <text class="dg-s" x="370" y="156" text-anchor="middle">fastest of 3 heroes</text>
  <path class="dg-ln" d="M370 172 V200" marker-end="url(#ah4)"/>
  <rect class="dg-box dg-goodbox" x="154" y="204" width="282" height="92" rx="10"/>
  <circle class="dg-gold" cx="182" cy="232" r="9"/><text class="dg-t" x="200" y="238">gold: par × 1.6</text>
  <circle class="dg-silver" cx="182" cy="256" r="9"/><text class="dg-t" x="200" y="262">silver: par × 2.4</text>
  <circle class="dg-bronze" cx="182" cy="280" r="9"/><text class="dg-t" x="200" y="286">bronze: par × 3.6</text>
  <text class="dg-s" x="10" y="226">bean medals:</text>
  <text class="dg-s" x="10" y="248">30 / 60 / 90%</text>
  <text class="dg-s" x="10" y="270">of the level's beans</text>
</svg>
<figcaption>The medal targets come from the level itself, so nobody tunes them by hand. Edit a level, re-record, and the targets follow.</figcaption>
</figure>

Here are all 21 recordings, replayed through the real simulation and raced against each other, with the medal times drawn underneath:

{% include components/widget.html id="ghost-race" fallback="/assets/posts/the-bot-plays-every-level-first/ghost-race.webp" title="Every recording, raced · pick a level" alt="A minimap of the chosen level with three ghosts, one per hero, moving along their recorded runs, and a time axis below with each hero's finish and the gold, silver and bronze times." caption="Real data: positions from replaying the shipped demos through `World::step`, sampled every 16 ticks. Played at 8× speed." size="wide" height="400" %}

The race shows something the medal table doesn't. Par is the fastest recording, and the fastest is always Bear. His Coffee Dash makes him 15 to 29% quicker than the other two. So gold, at 1.6 times par, is only 1.14 to 1.36 times *Murpin's* bot time. On Mt. Rainier, a Murpin player needs to be within 14% of a frame-perfect, no-hit robot to get gold. The design notes compute medals from Murpin's par, which gives a much kinder 1.7 minutes. The code gives 1:13. One of them has to change, and that's a design call, not a bug fix.

<figure class="shot narrow">
  <img src="{{ '/assets/posts/the-bot-plays-every-level-first/map-medals.webp' | relative_url }}" alt="The Seattle level map, with Pike Place Market selected, showing gold bean and time medals and the best time 1:06.6." width="1280" height="720">
  <figcaption>The level map, with the Market's bean and time medals earned.</figcaption>
</figure>

## Balance from a table

The bot's times also make balance something you can measure. `tools/level_stats.py` reads the level files and the recordings and prints one table:

{% include components/widget.html id="level-table" fallback="/assets/posts/the-bot-plays-every-level-first/level-table.webp" title="The whole game at a glance · pick a column to chart it" alt="A table of the seven levels with length, checkpoint spacing, enemy density, beans per column, bot times and gold time, with a bar chart of the selected column." caption="Level columns from `tools/level_stats.py`; bot times from replaying the recordings; gold times computed the way `medals.rs` computes them." size="wide" height="430" %}

A balance pass came straight out of this table. The Market had one checkpoint for its first 278 columns, so falling into the fish gap sent you back to the start. Now a test keeps every level to 140 columns between flags. Three late levels hid no secrets, and now every level hides two or three. The table also raised one question that's still open: levels 4 to 7 carry 0.1 to 0.2 beans per column, against 0.3 in the first three. They're shorter and busier, and it's not yet clear whether that's a ramp or a gap.

## Every bean, without power-ups

Reaching the goal is one question. Reaching everything is another, and the bot's run only answers the first. Optional pickups are off its route by design. Twice I found a power-up that a full jump couldn't reach, and a static test, `can_touch`, now checks every pickup in every level against a cautious 3-tile jump (the real one is 3.5).

<div class="shots shots--pair">
  <figure><img src="{{ '/assets/posts/the-bot-plays-every-level-first/milk-crate.webp' | relative_url }}" alt="A milk bottle power-up sitting on a crate high above Murpin, out of jump reach." width="480" height="599"><figcaption>"Here the sprite cant reach the power up." Pioneer Square, before its crates came down a tile.</figcaption></figure>
  <figure><img src="{{ '/assets/posts/the-bot-plays-every-level-first/hut-question.png' | relative_url }}" alt="A golden coffee bean in a nook inside a grey stone hut, with Bear standing on the roof above, surrounded by confetti." width="364" height="304"><figcaption>"How to get this bean?" A Golden Bean hut, roof and all.</figcaption></figure>
</div>

Then I asked for the strong version: make sure the bot can reach all the beans without power-ups. The new proofs strip every Durpin, Milk Bottle and Binky from a level, have the bot beat it as each hero, then go back for every bean it skipped. For each one they re-run the search from the nearest points on the route, with all twelve moves and the distance to the bean as the score.

The first run found a whole class of beans that only Bear could reach. Every Golden Bean sits in a hut whose right wall is a cracked secret block. Bear's dash breaks it from the side. Murpin and Spawn can break it with a ground-pound, but the hut's roof extended over the cracked block, so there was nothing to pound from. 18 huts, in all seven levels, were closed to two of the three heroes.

{% include components/widget.html id="hut" fallback="/assets/posts/the-bot-plays-every-level-first/hut.webp" title="The Market's first Golden Bean hut · before and after" alt="The hut drawn tile by tile, in its old roofed form and its shipped open form, with the route each hero takes and whether the bot reaches the bean." caption="Results from re-running the bot on this hut with power-ups stripped: the shipped level, and the same level with the old roof put back." size="wide" height="380" %}

The fix removes one character of roof: it stops short of the secret wall. Any hero can land on the cracked block, jump and ground-pound through it. A level test now requires open air above every hut's wall. With that in place, every bean is reachable by every hero in every level:

<figure class="dg wide">
<div class="beans" id="bean-chart" role="img" aria-label="Every bean reached by every hero in all seven levels. Share collected on the no-hit run versus hunted down afterwards: Pike Place Market 150 beans, on the route Murpin 100, Spawn 100, Bear 91; The Docks 144 beans, on the route Murpin 97, Spawn 96, Bear 78; Pioneer Square 159 beans, on the route Murpin 61, Spawn 63, Bear 43; Beacon Hill 45 beans, on the route Murpin 26, Spawn 24, Bear 22; Ballard Locks 36 beans, on the route Murpin 30, Spawn 30, Bear 17; Bellevue 57 beans, on the route Murpin 41, Spawn 43, Bear 36; Mt. Rainier 46 beans, on the route Murpin 34, Spawn 34, Bear 31">
<div class="beans__lvl"><span class="beans__name">Pike Place Market<small>150 beans</small></span>
<div class="beans__row"><span>Murpin</span><span class="beans__bar" title="Murpin: 100 on the route, 50 hunted down"><i class="r" style="width:66.7%"></i><i class="h" style="width:33.3%"></i></span></div>
<div class="beans__row"><span>Spawn</span><span class="beans__bar" title="Spawn: 100 on the route, 50 hunted down"><i class="r" style="width:66.7%"></i><i class="h" style="width:33.3%"></i></span></div>
<div class="beans__row"><span>Bear</span><span class="beans__bar" title="Bear: 91 on the route, 59 hunted down"><i class="r" style="width:60.7%"></i><i class="h" style="width:39.3%"></i></span></div>
</div>
<div class="beans__lvl"><span class="beans__name">The Docks<small>144 beans</small></span>
<div class="beans__row"><span>Murpin</span><span class="beans__bar" title="Murpin: 97 on the route, 47 hunted down"><i class="r" style="width:67.4%"></i><i class="h" style="width:32.6%"></i></span></div>
<div class="beans__row"><span>Spawn</span><span class="beans__bar" title="Spawn: 96 on the route, 48 hunted down"><i class="r" style="width:66.7%"></i><i class="h" style="width:33.3%"></i></span></div>
<div class="beans__row"><span>Bear</span><span class="beans__bar" title="Bear: 78 on the route, 66 hunted down"><i class="r" style="width:54.2%"></i><i class="h" style="width:45.8%"></i></span></div>
</div>
<div class="beans__lvl"><span class="beans__name">Pioneer Square<small>159 beans</small></span>
<div class="beans__row"><span>Murpin</span><span class="beans__bar" title="Murpin: 61 on the route, 98 hunted down"><i class="r" style="width:38.4%"></i><i class="h" style="width:61.6%"></i></span></div>
<div class="beans__row"><span>Spawn</span><span class="beans__bar" title="Spawn: 63 on the route, 96 hunted down"><i class="r" style="width:39.6%"></i><i class="h" style="width:60.4%"></i></span></div>
<div class="beans__row"><span>Bear</span><span class="beans__bar" title="Bear: 43 on the route, 116 hunted down"><i class="r" style="width:27.0%"></i><i class="h" style="width:73.0%"></i></span></div>
</div>
<div class="beans__lvl"><span class="beans__name">Beacon Hill<small>45 beans</small></span>
<div class="beans__row"><span>Murpin</span><span class="beans__bar" title="Murpin: 26 on the route, 19 hunted down"><i class="r" style="width:57.8%"></i><i class="h" style="width:42.2%"></i></span></div>
<div class="beans__row"><span>Spawn</span><span class="beans__bar" title="Spawn: 24 on the route, 21 hunted down"><i class="r" style="width:53.3%"></i><i class="h" style="width:46.7%"></i></span></div>
<div class="beans__row"><span>Bear</span><span class="beans__bar" title="Bear: 22 on the route, 23 hunted down"><i class="r" style="width:48.9%"></i><i class="h" style="width:51.1%"></i></span></div>
</div>
<div class="beans__lvl"><span class="beans__name">Ballard Locks<small>36 beans</small></span>
<div class="beans__row"><span>Murpin</span><span class="beans__bar" title="Murpin: 30 on the route, 6 hunted down"><i class="r" style="width:83.3%"></i><i class="h" style="width:16.7%"></i></span></div>
<div class="beans__row"><span>Spawn</span><span class="beans__bar" title="Spawn: 30 on the route, 6 hunted down"><i class="r" style="width:83.3%"></i><i class="h" style="width:16.7%"></i></span></div>
<div class="beans__row"><span>Bear</span><span class="beans__bar" title="Bear: 17 on the route, 19 hunted down"><i class="r" style="width:47.2%"></i><i class="h" style="width:52.8%"></i></span></div>
</div>
<div class="beans__lvl"><span class="beans__name">Bellevue<small>57 beans</small></span>
<div class="beans__row"><span>Murpin</span><span class="beans__bar" title="Murpin: 41 on the route, 16 hunted down"><i class="r" style="width:71.9%"></i><i class="h" style="width:28.1%"></i></span></div>
<div class="beans__row"><span>Spawn</span><span class="beans__bar" title="Spawn: 43 on the route, 14 hunted down"><i class="r" style="width:75.4%"></i><i class="h" style="width:24.6%"></i></span></div>
<div class="beans__row"><span>Bear</span><span class="beans__bar" title="Bear: 36 on the route, 21 hunted down"><i class="r" style="width:63.2%"></i><i class="h" style="width:36.8%"></i></span></div>
</div>
<div class="beans__lvl"><span class="beans__name">Mt. Rainier<small>46 beans</small></span>
<div class="beans__row"><span>Murpin</span><span class="beans__bar" title="Murpin: 34 on the route, 12 hunted down"><i class="r" style="width:73.9%"></i><i class="h" style="width:26.1%"></i></span></div>
<div class="beans__row"><span>Spawn</span><span class="beans__bar" title="Spawn: 34 on the route, 12 hunted down"><i class="r" style="width:73.9%"></i><i class="h" style="width:26.1%"></i></span></div>
<div class="beans__row"><span>Bear</span><span class="beans__bar" title="Bear: 31 on the route, 15 hunted down"><i class="r" style="width:67.4%"></i><i class="h" style="width:32.6%"></i></span></div>
</div>
</div>
<figcaption><b class="bk k-route"></b> collected on the bot's no-hit run &nbsp; <b class="bk k-hunt"></b> hunted down afterwards. Zero out of reach in all 21 runs. Power-ups stripped; the Umbrella stays in the three levels whose pits need it.</figcaption>
</figure>

The proofs are slow. The whole suite of 72 slow tests takes 27 minutes, so it runs on demand rather than on every push. That's fine, because it only needs to pass when a level changes.

## What the bot can't tell you

The bot answers "can it be done?" with certainty and speed. Whether it's comfortable, fair or fun is still a question for a person holding a controller. Every fix in this post started with me playing and saying something felt wrong. What the bot changed is what happened next. Each complaint became a sweep or a proof that runs on every level, for every hero, from then on.

You can [play bear-io](https://aannapureddy.github.io/bear-io/) in your browser and press B on the map to watch the bot. The code, bot included, is at [aannapureddy/bear-io](https://github.com/aannapureddy/bear-io).
