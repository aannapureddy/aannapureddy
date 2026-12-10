---
layout: page
title: bear-io embed test
subtitle: "A test bench for the playable bear-io card. Not linked from anywhere."
permalink: /bear-io-demo-test/
sitemap: false
---

This page exists so post authors can see `_includes/bear-io-demo.html` work before using it. Each card loads the game only when you click it, and starting one card stops any other.

## Plain, playable

{% include bear-io-demo.html height=420 caption="The title screen. Press Enter to pick a hero, then Enter again on the map." %}

## Straight into a bot run

{% include bear-io-demo.html watch="rainier" hero="spawn" height=420 caption='`watch="rainier" hero="spawn"`: the embed presses Enter, Enter, B for you and the bot runs Mt. Rainier. Hold F to fast-forward.' %}

## Small, in the text column

{% include bear-io-demo.html height=260 size="column" watch="market" caption='`height=260 size="column" watch="market"`' %}
