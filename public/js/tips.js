// Hints, one at a time, wherever people wait: choosing sides, the countdown, results, pause, and on the phones. Each says something the game never explains by itself.
// Every hint must stay true: the numbers come from TT.SMASH and TT.PHYS where they can. TT.tip(mode, bumper) gives the next one that has been seen least.
(function () {
  const TT = window.TT, S = TT.SMASH;
  const ANY = ['Smoke means your car is about to blow up. Take no hits for ' + S.rest + ' seconds and it starts to mend', 'Only the car that gets hit takes damage, so hit first', 'A shield makes your hits twice as strong, and nothing can hurt you', 'Hit with the front of your car. A sideways bump does much less damage', 'Boost into a car to do more damage', 'Boost is full again in 2 seconds, so use it a lot'];
  const DRIFT = ['Hold Drift through a turn, then let go for a burst of speed', 'Put your thumb between Boost and Drift to press both at once'];
  const TEAM = [`Blow up a rival and their team is a car down for ${S.box} seconds`, 'You cannot blow up your own teammates'];
  const PUCK = ['Grab a magnet and the puck comes to you', 'With a shield, your car fires the puck away', 'A goal ends every magnet and shield', 'A goal brings blown-up cars straight back'];
  const OWN = {
    catch: ['Touch the puck with your nose to catch it', 'With the puck, hold Boost to wind up a throw and let go to shoot', 'Tap Boost for a quick pass. It bends to a teammate in front of you', 'Ram the car with the puck to knock it loose', 'A magnet takes the puck from a rival close by', 'With a shield nobody can knock the puck off you', 'You can drive the puck into the net'], hockey: [...PUCK, 'You can drive into the goal to block a shot', 'A weight makes the puck slow and hard to push'], ball: PUCK.slice(2),
    hill: ['The ring moves every 18 seconds. Get there first'], own: ['The clock runs for whoever touched the puck last'], flag: ['A hard bump makes a car drop the flag'], overboard: ['The floor falls away from the outside in. Stay near the middle'],
    pearls: ['A hard hit makes a car spill its pearls'], ducks: ["Drive through a rival's line and you take every duckling behind the cut"], fuse: ['Bump a car to hand over the bomb'], bays: ['Push a car out of its space before the buzzer'],
    puffer: ['Whoever lets out the last of the air swells up next'], paint: ['Close a loop of your own color and the inside is yours'], gull: ['The gull goes after whoever is winning'], wreck: ['Saws hurt everyone. Push rivals into them'], scrap: ['Saws hurt everyone. Push rivals into them']
  };
  const plain = ['fuse', 'wreck', 'scrap']; let seen = {}; try { seen = JSON.parse(localStorage.getItem('tt.tips') || '{}') || {}; } catch (e) { seen = {}; }
  TT.tipsFor = (m, bumper) => [...(OWN[m.id] || []), ...(m.teams && !plain.includes(m.id) ? TEAM : []), ...(plain.includes(m.id) ? [] : ANY), ...(bumper ? [] : DRIFT)];
  TT.tip = (m, bumper) => { const l = TT.tipsFor(m, bumper), least = Math.min(...l.map(x => seen[x] || 0)), t = l.find(x => (seen[x] || 0) === least); seen[t] = least + 1; try { localStorage.setItem('tt.tips', JSON.stringify(seen)); } catch (e) { /* private window */ } return t; };
})();
