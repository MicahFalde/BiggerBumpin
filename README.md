# BiggerBumpin

An original street-car party game for up to 8 cars on one screen: drift, bump and boost over a night city. Phones, Xbox controllers and the keyboard all work as controllers, and bots fill the empty cars.

## Run it

Needs [Node.js](https://nodejs.org) (written on version 22).

```
git clone https://github.com/MicahFalde/BiggerBumpin.git
cd BiggerBumpin
npm install
node server.js --open
```

`--open` only works on Windows. On a Mac, run `node server.js` and open http://localhost:8765. On Windows, double-click `Play BiggerBumpin.cmd` instead. Phones join by scanning the QR code on the same Wi-Fi.

**Friends who are not in the room:** press Play online on the sign-up screen, or Share on any phone, and send them the link. They get the game picture and sound on their phone, with the controls on top. It needs `cloudflared` on the laptop (`brew install cloudflared`) and the internet; friends install nothing. The link works until you press Stop online play, the game closes, or nobody has played for 20 minutes. The public side can only reach the phone page (`test/far.test.js`).

| | Join | Drive | Drift | Boost | Item |
|---|---|---|---|---|---|
| Phone | Scan the code, tap Join | Left thumb | Hold Drift | Boost | Item |
| Xbox controller | Any button | Left stick | Hold the right trigger | B, A, either bumper or the left trigger | X |
| Keyboard, left | Left Shift | W A S D | Q | Left Shift | E |
| Keyboard, right | Enter | Arrow keys | / | Enter | Right Shift |

Hold a drift through a turn and the sparks change colour; let go for a burst of speed. Boost works while drifting too, and burns slower there, so a boosted drift goes a long way. In every game a car that takes enough hard hits smokes, burns and blows apart, then comes back a moment later. Power-ups land on the same four ringed spots all match, two at most at a time, and magnets are rare. Bots come in Easy, Steady, Sharp and Expert. On a phone, a thumb on the seam between Boost and Drift holds both. In team games every car wears its team's color.

**Ride**, in the options before a match, picks Cars or Bumper: Bumper brings back the slower bumper cars and their drivers, without drifting.

Pick a car and a name, then Ready up. On a controller, X is Name and Y or B is Ready up. In the menus Y, A and the right trigger choose, B and the left trigger go back, so a worn-out controller still works. The party goes on once everyone is ready, and the captain picks a game, then a map, then the time, cars and bots. Before a team game, everyone slides left or right to pick a side, and once everyone has one the captain starts.

## What works

Seventeen games on 74 maps:

| Game | Aim |
|---|---|
| Overboard | The floor falls away; stay on deck |
| Knock Off | One life each, no walls; the floor starts falling after 25 seconds, so it is about shoving |
| Hockey | Ice, a puck, and goals you can drive into |
| Pearl Rush | Carry the most pearls |
| Beach Ball | Knock the ball into their goal |
| Fresh Paint | Every square you hold pays a point a second; close a loop to fill it, take up to half of a rival's land and trap whoever is inside |
| Gull Trouble | Bump for points, dodge the gull |
| Own the Puck | The puck takes your colour; hold it longest in five minutes |
| King of the Hill | Hold the ring |
| Capture the Flag | Bring their flag home |
| Wreckers | Break the other cars; they come back, you score |
| Scrap | No coming back: last car running, with saws out of the walls |
| Short Fuse | Pass the bomb |
| Rust | Stay clean |
| No Vacancy | Too few parking bays: be in one at the buzzer or get towed |
| Puffer | One car swells up and scores; knock the air out of it and take over |
| Ducklings | Grow the longest line of ducklings; drive through a rival's line to scatter it |

- Own the Puck, King of the Hill, Wreckers, Scrap and Ducklings can be played solo or in teams
- Timed games run from half a minute to ten minutes, and never end in a draw: the next point wins
- Overboard lets you pick 1 to 5 splashes a round before the match; one-life games keep their own number
- 74 maps, ten of them ice rinks for the puck games: paperclip, pretzel, duck, skull, waffle, clover, cogs, a record that turns, a frozen pond and more, with ice, springs, tunnels, turning floors and sliding walls
- Mix: every game of the party is a different one. Any map: every match is on a different map
- Pickups, including a magnet that rips the puck in from across the map and slams it into your car (a metal puck throws you), a shield that knocks it away, and Dead Weight, which makes the puck so heavy that cars bounce off it
- Big cars that steer from the front: the nose leads, and the tail whips round to hit things
- Parties of 1 to 10 games that end on a leaderboard, run from the TV or from a phone
- Eight drivers, paint, patterns, flags and items
- A solo season of five cups
- Two announcers, the Commander and the Professor, who chat through the match (Settings turns them off)
- Music and sound effects, all generated in the browser

Most testing uses simulated phones and controllers.

## Announcers

Their script is `tools/lines.txt`. After changing it, run `ELEVENLABS_API_KEY=... python3 tools/voices.py` to record the new lines (needs ffmpeg; only new or changed lines are paid for). The voices were designed and generated with [ElevenLabs](https://elevenlabs.io) and are not recordings of anyone.

## iPhone and iPad app

`ios/` is a small app that scans the code on the TV and opens the phone controller full screen. It is not on TestFlight yet; `ios/README.md` has the steps. Phones without it use the browser as before.

## Tests

- `node test/net.test.js` and the other `test/*.js` files need only Node. Whole bot matches are slow in one go, so run slices side by side: `node test/sim.test.js hockey slab,peanut,eye`.
- `node test/all.js` plays every game on every map it can use, several at a time.
- `test/*.py` drive a real browser and need Python with Playwright, plus Chrome or Edge. On a Mac, change `--use-angle=d3d11` to `--use-angle=metal` in a scratch copy first.
- Results that look like failures but are not: 404s for the two fonts, which are left out on purpose; `arenas_check.js` reporting falls on maps with holes; and `fuzz.js` reporting matches that never end, because its idle pretend players may never score and level games play on.

## Code

Plain JavaScript with no build step. `public/js/sim.js` is the physics and runs in Node as well as the browser, so `node test/sim.test.js` plays whole bot matches without a screen. Three.js r128 (MIT) is in `public/lib`.
