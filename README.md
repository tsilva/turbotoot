<p align="center">
  <img src="logo.jpg" alt="Turbo Toot" width="270" />
  <br />
  <!-- repo-tagline:start -->
  <strong>💨 Race five rivals in a fart-powered kart 🏁</strong>
  <!-- repo-tagline:end -->
</p>

<p align="center">
  <a href="https://github.com/tsilva/turbotoot/actions/workflows/ci.yml"><img src="https://github.com/tsilva/turbotoot/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" /></a>
  <a href=".github/workflows/ci.yml"><img src="https://img.shields.io/badge/Node.js-24-43853d" alt="Tested with Node.js 24" /></a>
</p>

Pick a poop driver and race through a vertical loop, a corkscrew and two split paths. [Play Turbo Toot](https://turbotoot.tsilva.eu/) and choose **Start Race** to join the busiest open race. If the race is underway, you take over a moving bot kart with a three-second shield. Bots take over when players leave.

Stay connected for the next race. After five seconds of results, everyone starts together on a fresh grid. Meadow Loop, Sunset Slalom and Twister Bay rotate automatically. Choose **Friends** on the main menu to share a private invite.

Tap **Online** to switch to offline play. Classic gives everyone three laps. Knockout drops the last two drivers after each of the first two laps, leaving a final duel.

![Three floating cubes showing a fizz blast, a crown and a plunger](gameplay.jpg)

## Play

With Node.js 24 and pnpm 10.33.0 installed, run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
npm run dev -- --port auto
```

Open the printed address in a WebGL 2 browser. Choose **Start Race** and hold **↑** as the countdown ends. On a phone, enable **Auto fart** to free up a thumb.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | ↑ or W | Fart |
| Steer | ← → or A D | Arrows |
| Use item | F or X | Item icon |
| Drift or spin | Shift or C | Drift or Trick |
| Boost | Space | Boost |

Hold drift while turning, then release when sparks fly. For a shortcut through the loop, drift onto a cyan rail. Tap the same control in midair to spin and earn a landing boost.

Run `pnpm test` to build and check the game. Open `dist/index.html` to play offline with the music and sounds included.

See [web delivery](DELIVERY.md) for the split web build, asset checks and release requirements.
