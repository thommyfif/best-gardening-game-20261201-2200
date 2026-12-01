# Wedding Garden — one rooftop, one feast

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/thommyfif/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/thommyfif/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

A gardening game for the [make.fun bounty](https://make.fun/bounty/best-gardening-game-20261201-2200): grow the wedding feast on a city rooftop.

The couple downstairs marries in 14 days, and the feast is on you. Tend 12
rooftop beds through sun, cloud and rain: plant five crops on different
schedules, mind the tank (rain refills it, sun dries the soil), clear the
weeds that creep in overnight, and shoo Gus the pigeon — the guest who
moved in and will not leave. Grow exactly what the wedding ordered, sell
the spare at the market stall, and deliver the full basket before festival
morning.

## How to play

- **Click a bed** to use the selected tool there, or move the gardener
  with **arrow keys / WASD** and press **Space**.
- **1 / 2 / 3** — trowel (plant, clear weeds), watering can, harvest basket.
- **Q / E** — cycle the seed. Click a seed row to select it; click again
  to buy one.
- **Enter** — end the day. The garden grows overnight, the soil dries, and
  the weather turns.
- **M** — mute. **R** — calm mode (reduced shake and flash).
- Touch works: tap a bed, a tool, a seed row, or the End Day button.

Win by delivering the wedding's full basket before the end of day 14.
Lose if festival morning arrives and the basket is short.

## Details

- Vanilla Canvas 2D, no dependencies, no network requests. Fixed-timestep
  loop (1/60 s), seeded RNG (`?seed=` replays a season), `?shot=` presets
  (`title`, `play`, `char-closeup`, `hero-effect`) with `?prewarm=` for
  staged screenshots.
- Game feel: trauma-based screen shake, hit-stop on harvest, squash and
  stretch on watered beds, water/leaf/sparkle/feather particles, floating
  score popups, WebAudio synth effects.
- Best score persists in `localStorage`.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or open `game/index.html` through any static server. To check the
hand-in locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
