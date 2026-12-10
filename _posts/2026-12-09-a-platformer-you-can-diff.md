---
title: "A Platformer You Can Diff"
date: 2026-12-09 23:00:00 -0600
kicker: "bear-io · part 1 of 2"
subtitle: "I built a seven-level Seattle platformer in Rust. All of gameplay is one pure function, every level is a text file, every sprite and every burp comes out of Python, and it ships as one 5 MB file."
accent: "#3f88c5"
accent_2: "#f4a259"
hero_style: type
custom_css: true
custom_js: true
ai_assisted: true
tags: [rust, webassembly, gamedev, pixel-art, bear-io]
description: "How bear-io, a Rust/WASM platformer, is built: a zero-dependency deterministic sim, 60 Hz fixed steps, ASCII levels, generated pixel art and chiptune, and size budgets."
---

{% include components/lede.html text="bear-io is a 2D platformer about rainy Seattle. A pink axolotl alien, a Sasquatch baby and a hipster bear stomp burping crabs from Pike Place Market to the top of Mt. Rainier. You can [play it in your browser](https://aannapureddy.github.io/bear-io/). Every level is a text file. Every sprite and every burp is drawn by a Python script. And all of the gameplay is one Rust function that never touches the screen." %}

That last choice shaped everything else, so this post is about how the code base is put together. [Part 2](https://aannapureddy.github.io/aannapureddy/2026/12/09/the-bot-plays-every-level-first/) is about what it made possible: a bot that plays every level before anyone else does. The code is on GitHub at [aannapureddy/bear-io](https://github.com/aannapureddy/bear-io) (MIT).

<div class="shots shots--levels wide">
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/lv-market.webp' | relative_url }}" alt="Pike Place Market at night: Bear runs past a checkpoint flag toward the water, coffee beans floating ahead."><figcaption>1 · Pike Place Market</figcaption></figure>
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/lv-docks.webp' | relative_url }}" alt="The Docks: Murpin on a wooden pier under a ferris wheel and a container crane, a red crab nearby."><figcaption>2 · The Docks</figcaption></figure>
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/lv-square.webp' | relative_url }}" alt="Pioneer Square underground: Murpin holds a lantern in a dark brick tunnel lit only around her."><figcaption>3 · Pioneer Square, below ground</figcaption></figure>
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/lv-hill.webp' | relative_url }}" alt="Beacon Hill: Bear rides a floating platform under the light rail, a crow carrying a bean overhead."><figcaption>4 · Beacon Hill</figcaption></figure>
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/lv-locks.webp' | relative_url }}" alt="Ballard Locks: Murpin leaps over the Lockmaster, a giant sea lion in a harbour-master's cap."><figcaption>5 · Ballard Locks, the Lockmaster</figcaption></figure>
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/lv-bellevue.webp' | relative_url }}" alt="Bellevue: Bear runs along a glass-walled parking garage of colourful cars below office towers."><figcaption>6 · Bellevue</figcaption></figure>
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/lv-rainier.webp' | relative_url }}" alt="Mt. Rainier: Murpin on a snowy trail lined with beans, the mountain's face glaring from the sky."><figcaption>7 · Mt. Rainier</figcaption></figure>
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/map.webp' | relative_url }}" alt="The world map: a dotted path links seven numbered stops from the Market to the mountain."><figcaption>The map of Seattle</figcaption></figure>
</div>

<p class="shots__note">Every frame above was saved by the game itself, in a real window, while it played its own levels (more on that at the end).</p>

{% include bear-io-demo.html height=540 caption="The real v1.0.0 build, 5.2 MB of wasm, running in this page. Click to play; nothing loads until you do." %}

{% include components/stats.html items="7|levels, the Market to the mountain;5.2 MB|one wasm file, everything baked in;0|dependencies in the simulation crate;642|tests, 73 slow ones run on demand" %}

## Two crates and one rule

The game is two Rust crates. `bear-core` is the game: physics, collisions, enemies, bosses, power-ups and the level parser. `bear-io` is everything a player sees and hears, built on [macroquad](https://macroquad.rs/). The rule I set on day one: **the core never depends on macroquad**. In the end it depends on nothing at all. Its `[dependencies]` table is empty.

<figure class="dg wide" role="group" aria-labelledby="dg-crates-cap">
<svg class="dg-wide" viewBox="0 0 640 540" role="img" aria-label="Architecture: Python tools and ASCII levels feed assets that are embedded into two crates. bear-core holds World::step and has no dependencies; bear-io sends it input and draws the events it returns. Tests and the bot run bear-core headless; bear-io compiles to one wasm file.">
  <defs><marker id="ah1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="dg-ah"/></marker></defs>
  <rect class="dg-box" x="10" y="10" width="300" height="92" rx="10"/>
  <text class="dg-h" x="26" y="38">tools/ · stdlib Python</text>
  <text class="dg-t" x="26" y="64">gen_sprites.py → 53 PNG sheets</text>
  <text class="dg-t" x="26" y="88">gen_audio.py → 80 WAV files</text>
  <rect class="dg-box" x="330" y="10" width="300" height="92" rx="10"/>
  <text class="dg-h" x="346" y="38">assets/levels/*.txt</text>
  <text class="dg-t" x="346" y="64">7 ASCII maps, edited by hand</text>
  <text class="dg-t" x="346" y="88">one character = one 16 px tile</text>
  <path class="dg-ln" d="M160 102 V128 H480 V102" />
  <path class="dg-ln" d="M320 128 V150" marker-end="url(#ah1)"/>
  <text class="dg-s" x="330" y="146">include_bytes! · baked into the binary</text>
  <rect class="dg-box dg-core" x="10" y="160" width="350" height="226" rx="12"/>
  <text class="dg-h dg-ink" x="28" y="192">bear-core</text>
  <text class="dg-code" x="28" y="224">World::step(&amp;Input) → Events</text>
  <text class="dg-t" x="28" y="256">physics · enemies · bosses · levels</text>
  <text class="dg-t" x="28" y="282">fixed 60 Hz step, deterministic</text>
  <text class="dg-t" x="28" y="308">no macroquad, no dependencies</text>
  <text class="dg-t" x="28" y="334">no drawing, no sound, no clock</text>
  <text class="dg-s" x="28" y="366">23,079 lines of Rust</text>
  <rect class="dg-box" x="420" y="160" width="210" height="226" rx="12"/>
  <text class="dg-h" x="436" y="192">bear-io</text>
  <text class="dg-t" x="436" y="224">macroquad 0.4.14</text>
  <text class="dg-t" x="436" y="256">draws 320×180, scaled</text>
  <text class="dg-t" x="436" y="282">plays sounds</text>
  <text class="dg-t" x="436" y="308">keys, pad, touch</text>
  <text class="dg-t" x="436" y="334">menus, saves</text>
  <text class="dg-s" x="436" y="366">4,773 lines</text>
  <path class="dg-ln dg-acc" d="M420 236 H366" marker-end="url(#ah1)"/>
  <text class="dg-s" x="372" y="228">Input</text>
  <path class="dg-ln dg-acc2" d="M360 312 H414" marker-end="url(#ah1)"/>
  <text class="dg-s" x="364" y="334">Events</text>
  <path class="dg-ln" d="M185 386 V430" marker-end="url(#ah1)"/>
  <path class="dg-ln" d="M525 386 V430" marker-end="url(#ah1)"/>
  <rect class="dg-box dg-soft" x="10" y="436" width="350" height="94" rx="10"/>
  <text class="dg-h" x="28" y="466">cargo test + the bot</text>
  <text class="dg-t" x="28" y="492">run the real rules headless,</text>
  <text class="dg-t" x="28" y="516">about 1 µs per 60 Hz step</text>
  <rect class="dg-box dg-soft" x="420" y="436" width="210" height="94" rx="10"/>
  <text class="dg-h" x="436" y="466">bear-io.wasm</text>
  <text class="dg-t" x="436" y="492">5.2 MB, browser</text>
  <text class="dg-t" x="436" y="516">or native window</text>
</svg>
<svg class="dg-narrow" viewBox="0 0 360 760" role="img" aria-label="Architecture, stacked: Python tools and ASCII levels are baked into bear-core, which has no dependencies; bear-io sends input and draws events; tests run bear-core headless; bear-io becomes one wasm file.">
  <defs><marker id="ah1n" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="dg-ah"/></marker></defs>
  <rect class="dg-box" x="2" y="4" width="356" height="86" rx="10"/>
  <text class="dg-h" x="16" y="30">tools/ · stdlib Python</text>
  <text class="dg-t" x="16" y="56">gen_sprites.py → 53 PNG sheets</text>
  <text class="dg-t" x="16" y="78">gen_audio.py → 80 WAV files</text>
  <rect class="dg-box" x="2" y="100" width="356" height="86" rx="10"/>
  <text class="dg-h" x="16" y="126">assets/levels/*.txt</text>
  <text class="dg-t" x="16" y="152">7 ASCII maps, edited by hand</text>
  <text class="dg-t" x="16" y="174">one character = one 16 px tile</text>
  <path class="dg-ln" d="M180 186 V214" marker-end="url(#ah1n)"/>
  <text class="dg-s" x="192" y="206">include_bytes!</text>
  <rect class="dg-box dg-core" x="2" y="220" width="356" height="206" rx="12"/>
  <text class="dg-h dg-ink" x="16" y="248">bear-core</text>
  <text class="dg-code" x="16" y="276">World::step(&amp;Input) → Events</text>
  <text class="dg-t" x="16" y="304">physics · enemies · bosses · levels</text>
  <text class="dg-t" x="16" y="328">fixed 60 Hz step, deterministic</text>
  <text class="dg-t" x="16" y="352">no macroquad, no dependencies</text>
  <text class="dg-t" x="16" y="376">no drawing, no sound, no clock</text>
  <text class="dg-s" x="16" y="406">23,079 lines of Rust</text>
  <path class="dg-ln dg-acc" d="M150 480 V432" marker-end="url(#ah1n)"/>
  <text class="dg-s" x="104" y="462">Input</text>
  <path class="dg-ln dg-acc2" d="M250 426 V474" marker-end="url(#ah1n)"/>
  <text class="dg-s" x="260" y="462">Events</text>
  <rect class="dg-box" x="62" y="480" width="296" height="150" rx="12"/>
  <text class="dg-h" x="76" y="508">bear-io</text>
  <text class="dg-t" x="76" y="534">macroquad 0.4.14</text>
  <text class="dg-t" x="76" y="558">draws 320×180, plays sounds</text>
  <text class="dg-t" x="76" y="582">keys, pad, touch, menus</text>
  <text class="dg-s" x="76" y="612">4,773 lines</text>
  <path class="dg-ln" d="M30 426 V664" marker-end="url(#ah1n)"/>
  <path class="dg-ln" d="M270 630 V664" marker-end="url(#ah1n)"/>
  <rect class="dg-box dg-soft" x="2" y="670" width="172" height="86" rx="10"/>
  <text class="dg-h" x="14" y="698">tests + bot</text>
  <text class="dg-s" x="14" y="722">bear-core, headless</text>
  <text class="dg-s" x="14" y="744">~1 µs per step</text>
  <rect class="dg-box dg-soft" x="186" y="670" width="172" height="86" rx="10"/>
  <text class="dg-h" x="198" y="698">bear-io.wasm</text>
  <text class="dg-s" x="198" y="722">5.2 MB, browser</text>
  <text class="dg-s" x="198" y="744">or native window</text>
</svg>
<figcaption id="dg-crates-cap">The whole build on one page. Input goes into the core; events come back out (<code>Jump</code>, <code>Stomp</code>, <code>Burp</code>, <code>Bonk</code>, <code>Hurt</code>…) and the front end turns them into pixels, particles and sound.</figcaption>
</figure>

The split pays off in three places. The game logic is 83% of the Rust, and all of it can be unit-tested without a window. Because `World::step` is deterministic, the same inputs always give the same game, which is what makes the bot in part 2 possible. And because the core can't draw, every visual effect has to be a reaction to an event, so "is this a bug in the rules or in the drawing?" always has an obvious answer.

## Sixty steps a second, whatever your screen does

Monitors refresh at 60, 120 or 144 Hz, and browser tabs stall. If the game advanced by however much time each frame took, a jump would come out a little different on every machine, and no recording of a run would ever replay the same way twice. So the simulation only moves in fixed steps of exactly 1/60 s. A small accumulator converts screen frames into whole steps. Pick a display below:

{% include components/widget.html id="fixed-step" fallback="/assets/posts/a-platformer-you-can-diff/fixed-step.webp" title="Screen frames vs simulation steps · pick a display" alt="Two timelines: screen frames at 144 Hz on top, simulation steps at 60 Hz below; each step is drawn under the frame that ran it." caption="A JavaScript port of `FixedStepper::advance` from [`crates/core/src/stepper.rs`](https://github.com/aannapureddy/bear-io/blob/main/crates/core/src/stepper.rs), including its five-step cap." size="wide" height="330" %}

**`crates/core/src/stepper.rs`**

```rust
pub const MAX_STEPS_PER_FRAME: u32 = 5;

pub fn advance(&mut self, frame_secs: f64) -> u32 {
    if !frame_secs.is_finite() || frame_secs <= 0.0 {
        return 0;
    }
    // A long stall (tab switch, debugger) is dropped, not replayed:
    // no "spiral of death" where catching up takes longer than the stall.
    self.acc += frame_secs.min(MAX_STEPS_PER_FRAME as f64 * STEP_SECS);
    let mut steps = 0;
    while self.acc + EPS >= STEP_SECS {   // EPS: 120 Hz frames sum to exactly one step
        self.acc -= STEP_SECS;
        steps += 1;
    }
    steps
}
```

One detail I like: when you watch the bot play, its keys are looked up by the world's tick count, not by frame. Hit-stop (the game freezes for a few steps when you stomp something) can pause the world, but it can't knock a recorded run out of sync.

## Levels are text files

Each level is a rectangle of characters, one per 16-pixel tile. `#` is solid ground, `=` an awning you can jump up through, `~` deadly water, `*` a coffee bean, `M` a fishmonger who throws fish you can stand on. The parser accepts 74 different characters, from `C` (crab) to `3` (the Mountain, the last boss). Pike Place Market is 12 rows of 512 characters. Pioneer Square is 32 rows deep, because half of it is underground.

{% include components/widget.html id="level-text" fallback="/assets/posts/a-platformer-you-can-diff/level-text.webp" title="The real level files · pick a level, drag the map, switch views" alt="A window onto the Pike Place Market level file, with each character coloured by meaning, and a minimap of the whole level below." caption="All seven files from [`assets/levels/`](https://github.com/aannapureddy/bear-io/tree/main/assets/levels), unchanged. Hover or tap a character to see what it means." size="wide" height="430" %}

A text level gets you a lot for free. A diff of a level change is readable in a pull request. A test can check, for example, that no stretch between checkpoint flags is longer than 140 columns. And the bot in part 2 can delete every `M` from a copy of the level and prove that the fish gap really needs a fishmonger.

## Every sprite is Python

There's no image editor in this project. [`tools/spritelib`](https://github.com/aannapureddy/bear-io/tree/main/tools/spritelib) is a tiny pixel canvas and PNG writer in standard-library Python. Each character is drawn by code: rectangles, ellipses and a shared skeleton, so all three heroes animate identically and get their personality layered on top.

<figure class="pix wide">
  <img src="{{ '/assets/posts/a-platformer-you-can-diff/heroes.png' | relative_url }}" alt="Sprite frames for Murpin (pink axolotl), Spawn (Sasquatch baby with a pacifier) and Bear (bear with a coffee): idle, four running frames, rise, fall, hurt, dash, cast and duck." width="1232" height="384">
  <figcaption>The big tier of all three heroes: idle, run ×4, rise, fall, hurt, dash, cast, duck. 28×32 pixels each, generated by <a href="https://github.com/aannapureddy/bear-io/blob/main/tools/spritelib/heroes.py"><code>heroes.py</code></a>.</figcaption>
</figure>

<figure class="pix wide">
  <img src="{{ '/assets/posts/a-platformer-you-can-diff/bosses.png' | relative_url }}" alt="The six bosses winding up: a purple octopus, a geoduck, the crowned Rat King, the Lockmaster sea lion, the Tech CEO and the Mountain with a face." width="1452" height="216">
  <figcaption>The bosses mid-windup: the Giant Burping Octopus, the Geoduck, the Rat King, the Lockmaster, the Tech CEO and the Mountain.</figcaption>
</figure>

`make sprites` writes 53 sheets plus a manifest that names every animation. Because the art is code, changing a hero's palette is a one-line diff, and the game started as coloured rectangles and grew into this without a single hand-edited pixel:

<div class="shots shots--pair wide">
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/greybox.webp' | relative_url }}" alt="The first playable build: a pink rectangle, a red crab block, yellow squares for beans and crates, with a debug overlay listing position, velocity and coyote time."><figcaption>Day one: rectangles and a debug overlay.</figcaption></figure>
  <figure><img src="{{ '/assets/posts/a-platformer-you-can-diff/final.webp' | relative_url }}" alt="The finished first act of Pike Place Market: night skyline, the Space Needle, awnings, crates and a crab."><figcaption>Same simulation, generated art.</figcaption></figure>
</div>

## Every burp is Python too

The sound works the same way. [`tools/gen_audio.py`](https://github.com/aannapureddy/bear-io/blob/main/tools/gen_audio.py) is a 627-line chiptune synthesizer: square, triangle, saw, sine and noise oscillators with pitch sweeps and envelopes, and a fixed noise seed so the committed WAVs reproduce exactly. A burp is a falling saw wave with wobble, a sub-octave square and a puff of noise:

```python
def burp(f0, f1, dur, vib=0.06, grit=0.35, seed=3):
    body = tone("saw", f0, f1, dur, 1.0, vib=vib, vib_hz=15, curve=1.2, release=0.08)
    sub = tone("square", f0 / 2, f1 / 2, dur, 0.5, duty=0.3, vib=vib, vib_hz=15, curve=1.2, release=0.08)
    puff = noise(min(0.12, dur / 2), rate=2200, vol=grit, curve=2.5, seed=seed)
    gurgle = noise(dur, rate=900, vol=0.18, curve=1.0, seed=seed + 1)
    return mix(body, sub, puff, gurgle)
```

These are the real files from the game. Each button shows the one line of Python that made it.

{% include components/widget.html id="sound-board" fallback="/assets/posts/a-platformer-you-can-diff/sound-board.webp" title="The sound board · press to play" alt="A grid of buttons for game sounds (jump, bean, stomp, zap, dash, three burps, a gull and the Market theme) with a waveform of the selected sound." caption="Unmodified WAVs from [`assets/audio/`](https://github.com/aannapureddy/bear-io/tree/main/assets/audio): 8-bit mono, effects at 22,050 Hz, music at 11,025 Hz. Waveforms are drawn from the file bytes." size="wide" height="380" %}

There are 80 files in all: 58 sound cues and 22 music loops, two to four per level. A test checks that every cue has a file and every file is used. A mixing pass levels every loop to the same loudness (RMS 0.155), so no boss theme is quieter than the level before it.

## Budgets that fail the build

Everything ships inside the wasm binary: levels, sprites, audio and the bot's recordings. That's convenient, but it means the download grows quietly with every level. So `make dist` runs [`tools/check_size.py`](https://github.com/aannapureddy/bear-io/blob/main/tools/check_size.py), which fails the build if any of three caps is exceeded. A cap can only be raised with a written reason in `TUNING.md`.

<figure class="dg" role="group" aria-labelledby="dg-budget-cap">
<svg class="dg-small" viewBox="0 0 420 240" role="img" aria-label="Bar chart of size budgets: wasm 5.19 of 6.0 MB, embedded audio 4.12 of 4.7 MB, decoded sprites 6.97 of 8.0 MB.">
  <text class="dg-h" x="0" y="22">bear-io.wasm</text><text class="dg-s" x="420" y="22" text-anchor="end">5.19 / 6.0 MB</text>
  <rect class="dg-track" x="0" y="32" width="420" height="24" rx="6"/><rect class="dg-fill" x="0" y="32" width="363.3" height="24" rx="6"/>
  <text class="dg-h" x="0" y="98">embedded audio</text><text class="dg-s" x="420" y="98" text-anchor="end">4.12 / 4.7 MB</text>
  <rect class="dg-track" x="0" y="108" width="420" height="24" rx="6"/><rect class="dg-fill dg-fill2" x="0" y="108" width="368.2" height="24" rx="6"/>
  <text class="dg-h" x="0" y="174">sprites on the GPU</text><text class="dg-s" x="420" y="174" text-anchor="end">6.97 / 8.0 MB</text>
  <rect class="dg-track" x="0" y="184" width="420" height="24" rx="6"/><rect class="dg-fill" x="0" y="184" width="365.9" height="24" rx="6"/>
  <text class="dg-s" x="0" y="234">bar = size now · track = the cap</text>
</svg>
<figcaption id="dg-budget-cap">The three caps at v1.0.0. Music is 90% of the audio, and it's already 8-bit at 11 kHz, so the next level will have to earn its soundtrack.</figcaption>
</figure>

Speed has a budget too. One simulation step costs about a microsecond in every level, a rounding error next to a 16.7 ms frame. A timing test fails if it ever reaches a millisecond.

## The crash no unit test could see

The day the game had all seven levels, I loaded the browser build to take screenshots. It panicked on its very first frame. The console said `Uncaught RuntimeError: unreachable`, which is how a Rust panic looks from inside WebAssembly.

The cause was in the front end, the half of the code the tests never ran. The sprite loader looked up every enemy's animations once at start-up, in fixed-size tables:

<figure class="dg" role="group" aria-labelledby="dg-crash-cap">
<svg class="dg-small" viewBox="0 0 420 330" role="img" aria-label="A table with 10 slots holds crab, octopus, spider, sleepy, tech-bro, barista, fishmonger, seagull, sailor and rat. Three new kinds, seal, barnacle crab and pufferfish, need slots 10 to 12, past the end, so the game panics on frame one.">
  <text class="dg-code" x="0" y="18">enemy_clips: [[…; 14]; 10]</text>
  <g class="dg-slots"><rect x="0" y="34" width="78" height="44" rx="6"/></g><text class="dg-slot" x="39" y="56">crab</text><text class="dg-idx" x="39" y="72">[0]</text>
  <g class="dg-slots"><rect x="84" y="34" width="78" height="44" rx="6"/></g><text class="dg-slot" x="123" y="56">octopus</text><text class="dg-idx" x="123" y="72">[1]</text>
  <g class="dg-slots"><rect x="168" y="34" width="78" height="44" rx="6"/></g><text class="dg-slot" x="207" y="56">spider</text><text class="dg-idx" x="207" y="72">[2]</text>
  <g class="dg-slots"><rect x="252" y="34" width="78" height="44" rx="6"/></g><text class="dg-slot" x="291" y="56">sleepy</text><text class="dg-idx" x="291" y="72">[3]</text>
  <g class="dg-slots"><rect x="336" y="34" width="78" height="44" rx="6"/></g><text class="dg-slot" x="375" y="56">tech-bro</text><text class="dg-idx" x="375" y="72">[4]</text>
  <g class="dg-slots"><rect x="0" y="86" width="78" height="44" rx="6"/></g><text class="dg-slot" x="39" y="108">barista</text><text class="dg-idx" x="39" y="124">[5]</text>
  <g class="dg-slots"><rect x="84" y="86" width="78" height="44" rx="6"/></g><text class="dg-slot" x="123" y="108">monger</text><text class="dg-idx" x="123" y="124">[6]</text>
  <g class="dg-slots"><rect x="168" y="86" width="78" height="44" rx="6"/></g><text class="dg-slot" x="207" y="108">gull</text><text class="dg-idx" x="207" y="124">[7]</text>
  <g class="dg-slots"><rect x="252" y="86" width="78" height="44" rx="6"/></g><text class="dg-slot" x="291" y="108">sailor</text><text class="dg-idx" x="291" y="124">[8]</text>
  <g class="dg-slots"><rect x="336" y="86" width="78" height="44" rx="6"/></g><text class="dg-slot" x="375" y="108">rat</text><text class="dg-idx" x="375" y="124">[9]</text>
  <g class="dg-bad"><rect x="0" y="138" width="78" height="44" rx="6"/></g><text class="dg-slot dg-badt" x="39" y="160">seal</text><text class="dg-idx dg-badt" x="39" y="176">[10]</text>
  <g class="dg-bad"><rect x="84" y="138" width="78" height="44" rx="6"/></g><text class="dg-slot dg-badt" x="123" y="160">barnacle</text><text class="dg-idx dg-badt" x="123" y="176">[11]</text>
  <g class="dg-bad"><rect x="168" y="138" width="78" height="44" rx="6"/></g><text class="dg-slot dg-badt" x="207" y="160">puffer</text><text class="dg-idx dg-badt" x="207" y="176">[12]</text>
  <text class="dg-s dg-badt" x="256" y="164">← no slot: index 10</text>
  <text class="dg-s dg-badt" x="256" y="182">panics on frame one</text>
  <text class="dg-s" x="0" y="226">Sized by hand when there were 10 kinds. The fix:</text>
  <text class="dg-code" x="0" y="256">[[…; EnemyPose::ALL.len()];</text>
  <text class="dg-code" x="0" y="278">    ENEMY_KINDS.len()]</text>
  <text class="dg-s" x="0" y="310">A new kind can never fall off the end again.</text>
</svg>
<figcaption id="dg-crash-cap">The effects table had the same bug: 14 slots for what had become 17 projectile kinds.</figcaption>
</figure>

The arrays fit exactly until the Locks' seal, barnacle crab and pufferfish arrived. From that merge until the fix, the public build crashed on load, about three and a half hours. The core's 642 tests all passed throughout. They test the rules, and the rules were fine. The fix sizes the tables by their lists and adds a test that builds them from the real sprite manifest.

The bigger fix was a new kind of check. `make smoke` starts the real native game, window and all, and has it play each level's recorded bot run at four times speed, saving eight pictures along the way. Any panic on any frame of any level fails the run. It does all 21 runs (seven levels, three heroes) plus a tour of the menus:

<figure class="shot wide">
  <img src="{{ '/assets/posts/a-platformer-you-can-diff/smoke-strip.webp' | relative_url }}" alt="Eight frames of the bot playing the Docks as Murpin: the title card, piers, a ferris wheel, a crane lift, and finally the Geoduck's arena." width="1600" height="451">
  <figcaption>The eight pictures <code>make smoke</code> saved of one run: the Docks as Murpin, from the title card to the Geoduck's arena. The gallery at the top of this post came from the same runs.</figcaption>
</figure>

It's slow (a few minutes) and it needs a display, so it isn't a unit test. But it's the only check that runs exactly what a player runs, and it's how I knew v1.0.0 started, played and finished on every level before I tagged it.

{% include bear-io-demo.html watch="docks" hero="murpin" height=360 caption="The run in the strip above, live: the game replaying the bot's recording of the Docks as Murpin, the same recording `make smoke` plays in a native window." %}

## The stack, briefly

Rust 1.89 with [macroquad](https://github.com/not-fl3/macroquad) 0.4.14, pinned to match the vendored JavaScript loader, so there's no Node, trunk or wasm-bindgen anywhere. The release profile uses fat LTO and one codegen unit. The art and audio tools are standard-library Python. The daily loop is `make run` (a native window), `make web` (the wasm build on localhost) and `make check` (format, clippy, tests and the wasm build, the same as CI). Every push to `main` deploys the browser build to GitHub Pages.

The best decision in the project was the boring one: a core that can't draw. It's why the levels can be text, why the tests can run headless, and why a search algorithm can try 168,392 moves to get past a single fish. [Part 2 is about that bot](https://aannapureddy.github.io/aannapureddy/2026/12/09/the-bot-plays-every-level-first/), and what it found that I couldn't.
