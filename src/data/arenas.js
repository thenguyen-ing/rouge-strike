// The grounds of the bosses. Every run deals them anew, one per stage (engine/arena.js `arenaOf`).
// `env`: what the ground does to a team. Factors on the power of a kind of play: pass (along the ground, first-time, 1-2), lob, dribble,
// air (header, volley), shoot; on the spread of a pass: wildPass, wildLob; on running: speed. Added: regen (Guts per turn), tell.
// slide: he skids on when he changes direction. The boss knows his ground and feels half of it (`HOME_GROUND`).
// Special rules by id: quake (tremors), ocean (the tide turns `env` on and off), lava (pools), fog (who can be seen).
export const ARENAS = {
  rain: { id: 'rain', name: 'Monsoon Park', short: 'Rain', env: { pass: 0.85, wildPass: 2 },
    desc: 'Heavy rain. Passes along the ground are weaker and go astray. Lift the ball: lobs do not mind.' },
  quake: { id: 'quake', name: 'Fault Line', short: 'Earthquake', env: {},
    desc: 'Tremors. You get a warning: stand still when the ground shakes: whoever of your team runs falls over. The boss and his men keep their feet.' },
  lava: { id: 'lava', name: 'Volcano Bowl', short: 'Lava', env: { regen: -1 },
    desc: 'Nobody gets his breath back in this heat. Running through the lava cracks burns your Guts, not theirs.' },
  snow: { id: 'snow', name: 'Frozen Lake', short: 'Ice', env: { dribble: 0.88, slide: true },
    desc: 'You skid on the ice when you turn, and dribbling is harder. Turn early, pass more.' },
  fog: { id: 'fog', name: 'Ghost Harbour', short: 'Fog', env: { tell: -0.15, wildLob: 1.4 },
    desc: 'You only see who is near you or the ball. Tells are less reliable and long passes go astray.' },
  ocean: { id: 'ocean', name: 'Tidal Reef', short: 'Tide', env: { dribble: 0.82, pass: 0.88, speed: 0.8 },
    desc: 'The tide comes and goes every 3 turns. In the water running, dribbling and ground passes suffer. Wait for low tide.' },
  space: { id: 'space', name: 'Orbital Dome', short: 'Low gravity', env: { air: 1.2, lob: 1.1, wildLob: 1.5, shoot: 0.93, speed: 0.88 },
    desc: 'Low gravity. Headers and volleys are stronger, everything else floats: slower runs, softer shots, wild long passes.' },
};
export const ARENA_LIST = Object.values(ARENAS);
export const HOME_GROUND = 0.5;
export const TIDE = 3; // turns between high and low water
export const QUAKE = { every: 13, warn: 2.6, fall: 1.6 }; // field seconds; the user's players only
export const LAVA = { pools: 4, burn: 14 }; // Guts per field second, the user's players only
export const SIGHT = 27; // units you can see in the fog
