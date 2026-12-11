# bear-io, vendored for posts

The playable game behind `_includes/bear-io-demo.html`.

| File | What | Source |
|---|---|---|
| `bear-io.wasm` | the game (5,221,884 bytes) | `bear-io-v1.0.0-web.zip` from the [v1.0.0 release](https://github.com/aannapureddy/bear-io/releases/tag/v1.0.0), unchanged |
| `mq_js_bundle.js` | macroquad's JS glue | same zip, unchanged |
| `embed.html` | page the include iframes: canvas, the release's storage and gamepad plugins, `?watch=` driver | written for the blog, from the release's `index.html` |
| `demo.js` | click-to-play card behaviour (poster, iframe, full screen, restart) | written for the blog |
| `posters/*.png` | one 960x540 frame per level, shown before the click | the game repo's `docs/screenshots/` |

SHA-256 at v1.0.0 (tag commit `c45c05d`):

```
41e36d7b480177879d2d0abcea4996c5286b463a47950e04c7baebb678c8dab9  bear-io.wasm
b43449c1d12ef05569408e4c2e750acee412cbe36b382d97aea98b1d1588597a  mq_js_bundle.js
```

To update: `gh release download vX.Y.Z -R aannapureddy/bear-io`, unzip, copy the two files over
these, update the hashes above, and check `/bear-io-demo-test/` still boots (watch mode
depends on the menus: Enter on the title, Enter on the hero, B on the map). GitHub Pages
serves `.wasm` as `application/wasm`, which the bundle's `WebAssembly.compileStreaming` needs.

The game is MIT licensed (bear-io contributors).
