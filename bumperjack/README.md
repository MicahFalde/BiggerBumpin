# Bumperjack

An original bumper-car party game for up to 8 cars on one screen. Phones, Xbox controllers and the keyboard all work as controllers, and bots fill the empty cars.

## Run it

Needs [Node.js](https://nodejs.org) (written on version 22).

```
cd bumperjack
npm install
node server.js --open
```

On Windows, double-click `Play Bumperjack.cmd` instead. Phones join by scanning the QR code on the same Wi-Fi.

| | Join | Drive | Boost | Item |
|---|---|---|---|---|
| Phone | Scan the code, tap Drive | Left thumb | Boost | Item |
| Xbox controller | A | Left stick | A or right trigger | B or X |

On the keyboard, Left Shift joins with W A S D, and Enter joins with the arrow keys.

## What works

- Overboard on five arenas: the floor falls away and the last car left wins the round
- Ice hockey on its own rink, with slippery ice physics
- Eight drivers, paint, patterns, flags and items
- A solo season of five cups
- Music and sound, all generated in the browser

Four more modes (Pearl Rush, Beach Ball, Fresh Paint, Gull Trouble) are still being tested and are not included yet. Phones and controllers have only been tested with simulated devices so far.

## Code

Plain JavaScript with no build step. `public/js/sim.js` is the physics and runs in Node as well as the browser, so `node test/sim.test.js` plays whole bot matches without a screen. Three.js r128 (MIT) is in `public/lib`.
