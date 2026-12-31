---
layout: post
title: "The Wake Window Is a Guess"
date: 2026-12-30 18:15:00 -0600
kicker: "Baby sleep, with error bars"
subtitle: "I built a nap tracker that predicts the next nap. The useful part turned out to be measuring how wrong it is, and knowing when to stop predicting."
accent: "#2e857c"
accent_2: "#e0933a"
hero_style: mesh
custom_css: true
custom_js: true
ai_assisted: true
tags: [sleep-science, babies, android, prediction, data-viz]
description: "Wake windows have thin evidence behind them. What a nap predictor can honestly say: a personal estimate, a range sized by its own misses, one nap ahead."
---

{% include components/lede.html text="A four-month-old, the charts say, can stay awake for an hour and a half to two and a half hours. That's a full hour of slack, on a question a tired parent asks several times a day: when is the next nap? Apps answer it to the minute. I wanted to know how much of that minute is real." %}

So I built one. Nodkin is a private Android app that logs naps, estimates the next one and sends an alert 15 minutes ahead. It works offline and keeps everything on the phone.

<figure class="figure nap-shot">
  <img src="{{ '/assets/posts/wake-window-is-a-guess/home.png' | relative_url }}" alt="Nodkin's home screen. Awake since 2:10 PM, 40 min in large type, above a bar with the likely nap time shaded. Next nap, likely 3:03 to 3:33 PM. Based on age. A little sooner after a short nap. Your baby's sleepy cues come first." width="449" height="507">
  <figcaption>The whole question on one screen. The answer is a range, and the line under it says what it’s based on. Every baby in this post, screenshots included, is invented.</figcaption>
</figure>

## What the science will sign

Sleep researchers usually describe two forces. One is pressure, which builds the longer you're awake. The other is a body clock on a roughly 24-hour cycle. Newborns haven't got the second one working yet. Consolidated stretches of sleep and wake show up at [about 15 weeks](https://pmc.ncbi.nlm.nih.gov/articles/PMC9109407).

That makes time since waking a sensible thing to predict from. It says nothing about how many minutes. And when you look at how many naps babies take, the spread is enormous.

<figure class="figure nap-range">
  <div class="nap-range__row"><span>0 to 5 months</span><div class="nap-range__bar" role="img" aria-label="Average 3.1 naps a day, range 1.2 to 5.0" style="--lo:1.2;--hi:5;--mid:3.1"><i></i><b>3.1</b></div></div>
  <div class="nap-range__row"><span>6 to 11 months</span><div class="nap-range__bar" role="img" aria-label="Average 2.2 naps a day, range 0.9 to 3.5" style="--lo:.9;--hi:3.5;--mid:2.2"><i></i><b>2.2</b></div></div>
  <div class="nap-range__row"><span>1 to 2 years</span><div class="nap-range__bar" role="img" aria-label="Average 1.2 naps a day, range 0.4 to 2.1" style="--lo:.4;--hi:2.1;--mid:1.2"><i></i><b>1.2</b></div></div>
  <div class="nap-range__row nap-range__axis" aria-hidden="true"><span></span><div><em>0</em><em>1</em><em>2</em><em>3</em><em>4</em><em>5</em></div></div>
  <figcaption>Naps a day: the average, and the normal range (1.96 standard deviations either side). From <a href="https://www.nationaljewish.org/NJH/media/pdf/Meltzer%20References/Galland-(2012)-Normal-sleep-patterns-in-infants-and-children.pdf">Galland and colleagues' 2012 review</a>.</figcaption>
</figure>

In the youngest group, a baby who takes two naps a day and a baby who takes five are both inside the normal range. No single number of minutes fits both of them.

Dr. Craig Canapari, a pediatric sleep specialist, looked at the basis for the charts and [came away unimpressed](https://drcraigcanapari.com/wake-windows): the numbers "do not seem to be based on any scientific evidence." He doesn't use wake windows in his own practice. Huckleberry, whose app made this kind of prediction popular, [calls its own charts](https://huckleberrycare.com/blog/first-year-of-sleep-expectations) "guidelines, not rules." I also looked for an independent test of how accurate any nap predictor is, and didn't find one.

None of that makes a wake window useless. It makes it a prior: a reasonable place to start, held loosely.

## Let the baby outvote the chart

Nodkin starts from an age table informed by Huckleberry's published ranges. From 4 to 5 months, that's 90 to 150 minutes awake, starting at 120. Then it takes the median of the baby's own daytime awake stretches from the last two weeks, and blends the two.

The rule for the blend is short. With *n* stretches logged, the baby gets *n* / (*n* + 5) of the vote. Five naps in, it's an even split. By twenty, the baby has 80%.

{% include components/widget.html id="blend" title="Chart vs. baby" fallback="/assets/posts/wake-window-is-a-guess/blend.png" alt="A track from 90 to 150 minutes with the age table at 120, this baby's median at 100, and the blended estimate at 110, giving a next nap around 2:50 PM." caption="The app's own arithmetic. Bigger dots have more say. The shaded band is 15 minutes either side of the estimate. The short-nap rule is my assumption, not a finding." size="wide" height="400" %}

The five is a judgment call. A smaller number would chase one strange Tuesday, and a larger one would keep lecturing a baby who has been clear for a week.

Is it worth doing? I tried it on 3,000 invented babies whose awake time varies by about 20 minutes from nap to nap:

| The baby's true average | Chart alone, typical miss | Chart plus baby |
|---|---|---|
| Matches the chart | 14 min | 14 min |
| 15 min shorter | 18 min | 13 min |
| 25 min shorter | 25 min | 13 min |

If the chart happens to fit, learning gains nothing. If it doesn't, learning helps a lot. But the last column is the interesting part, because it stops improving at about 13 minutes. I also gave the simulation a cheat: a predictor that *knows* each baby's true average. It missed by 13 to 14 minutes too. Same score.

So the formula had already run out of things to learn. **What's left is the baby being a baby.** Cleverer arithmetic on the same awake times can't remove it, which leaves one honest thing to do with it: show it.

## A range that has to earn its width

My first version showed every nap as a half-hour range, 15 minutes either side. It looked precise and calm. When I replayed a real nap log against it, too many naps landed outside for a word like "likely."

Now the range is set by the app's own record. Each morning it takes every miss from the last two weeks, finds the one that 80% of them don't exceed, and rounds up to 5 minutes. The range never goes below 15 minutes either side or above 45, and it needs 20 scored naps before it moves at all.

{% include components/widget.html id="range" title="60 naps, two ranges" fallback="/assets/posts/wake-window-is-a-guess/range.png" alt="Sixty simulated naps as dots by how early or late they were. The fixed 15-minute range catches 37 of 60. The learned 25-minute range catches 52." caption="*Simulated.* The range is sized on two weeks of naps, then judged on the next 60. Dark band: fixed 15 minutes. Pale band: learned. Averaged over 400 invented babies at the starting setting, the fixed range catches 56% of naps and the learned one 83%." size="wide" height="430" %}

It updates once a day, at the morning wake-up. Recalculating after every nap would catch slightly more, but a range that keeps twitching is one more thing to watch. I took the steadier one.

The app also grades itself out loud. Reports puts its typical miss beside the miss you'd have had from the age chart alone.

<figure class="figure nap-shot">
  <img src="{{ '/assets/posts/wake-window-is-a-guess/reports.png' | relative_url }}" alt="Nodkin's Reports screen. How close were the predictions? Nodkin, 15 min off. Age alone, 14 min off. 20 of 39 naps began inside the 30-minute range. Alerts nudge you to start naps on time, so this can look better than it is." width="449" height="406">
  <figcaption>An early build on a week of made-up sleeps, losing to the chart by a minute. I like that it can say so.</figcaption>
</figure>

There's a catch in that scoreboard, and it's printed on the screen. An alert that says "nap likely around 3:15" makes a nap around 3:15 more likely. The prediction leans on its own result, so live accuracy flatters it.

## One nap ahead, then fog

Once you can predict the next nap, you want the whole day. Will the baby be asleep at three? Can we make the 2:30 appointment?

The method is easy enough: predict a nap, assume it's a typical length, predict the next one from there. The trouble is that every step inherits the error of the one before.

{% include components/widget.html id="horizon" title="How a day drifts" fallback="/assets/posts/wake-window-is-a-guess/horizon.png" alt="Four rows of dots spreading wider around the planned start. Within 30 minutes of plan: 87% for the next nap, then 63%, 54% and 45%." caption="*Simulated:* 400 invented babies, planned with the app's rules at the morning wake-up. The band holds the middle 80% of naps. Nap lengths wobble too, by a little less than the awake times. Dots past two hours sit at the edge." size="wide" height="440" %}

At the starting setting, 87% of next naps land within half an hour of the plan. By the fourth nap it's 45%, and the typical miss has gone from 13 minutes to 35.

I had wanted a feature that answered "awake at 3:00?" for any time you picked. Then I tested the idea on a real log, against the laziest rival I could think of: always give whichever answer is more common that many hours out. The lazy rival was right slightly more often. I dropped the feature.

The day plan stayed, with a demotion. The next nap says "Likely." Everything after it says "Rough guess," on screen and to a screen reader.

<figure class="figure nap-shot">
  <img src="{{ '/assets/posts/wake-window-is-a-guess/plan.png' | relative_url }}" alt="Nodkin's day view. A 30-minute nap before 8 AM, a dashed outline labelled Likely 9:55, and a later dashed outline labelled Rough guess 12:26." width="404" height="553">
  <figcaption>Solid is what happened. Dashed is what might. Only the first dashed nap gets to say “likely.”</figcaption>
</figure>

## Birthdays, and other cliffs

Age charts have a quieter problem. They're staircases. Nodkin's table says 90 minutes at three months and 120 at four, so a baby would go to bed one evening and wake up with a different body.

<figure class="figure">
  <img src="{{ '/assets/posts/wake-window-is-a-guess/ease.svg' | relative_url }}" alt="Line chart of the starting wake window around a four-month birthday. The chart jumps from 90 to 120 minutes on the day. Nodkin's line climbs steadily from a week before to a week after." width="720" height="300">
  <figcaption>The starting window around a four-month birthday. The chart jumps; Nodkin walks.</figcaption>
</figure>

I spread each change over two weeks, from seven days before the birthday to seven days after. The endpoints are still guesses. At least they no longer arrive at midnight.

## Things it won't say

Most of the design came down to what to leave out:

- **Under two months, no prediction.** The screen says "Too early to predict; follow sleepy cues."
- **From thirteen months, no default.** I didn't have a range I could source, so the parent sets one.
- **At night, no nap estimate.** A 3 AM waking isn't a nap problem.
- **No scores.** Night wakings are listed, never graded. Nothing is called a good night, and nothing is "late."
- **When a sleep looks unlogged, it asks.** It won't count twelve silent hours as twelve hours awake.

And on the home screen, under every nap estimate: *Your baby's sleepy cues come first.* That isn't legal padding. It's the most accurate sentence in the app. The parent in the room can see a yawn, and my median can't.

{% include components/callout.html type="note" title="The part that isn't a guess" body="How a baby is put down to sleep has far better evidence than when. Every nap, on their back, on a firm, flat surface. The [American Academy of Pediatrics guide](https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/a-Parents-Guide-to-Safe-Sleep.aspx) is linked in the app's settings. This post is about software, not medical advice." %}

## Under the hood

It's Kotlin, Jetpack Compose and a Room database. The prediction rules live in their own module with no Android code in it, which is why I could replay weeks of naps in a moment and port the same rules into the widgets above. They pass the app's own worked examples.

My favorite technical choice is a missing one. Nodkin never asks Android for internet permission, so the operating system itself keeps the data from leaving over the network. An automatic check fails the build if that ever changes. A baby's sleep log is a diary of a household, and the simplest privacy policy is having no way to send it.

The app will go on being a little wrong about the next nap. It just tells you how wrong to expect, before you've planned lunch around it.
