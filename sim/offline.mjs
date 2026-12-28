// Offline benchmark API for precomputed, trusted numeric fixtures only.
import {btCore} from './vendor/battle.mjs';

// Independent repeatable samples, never derived from an account or game state.
export function samples(n, seed=42) {
  if (!Number.isInteger(n) || n<1 || n>1000000) throw RangeError('Invalid trial count');
  const words = new Int32Array(4*n);
  for(let i=0;i<words.length;i++) {
    seed=(seed+0x9e3779b9)|0;
    let x=Math.imul(seed^(seed>>>16),0x21f0aaad);
    x=Math.imul(x^(x>>>15),0x735a2d97);
    words[i]=x^(x>>>15);
  }
  return words;
}

export function prepare(input) {
  const {K, team, skies, stages} = structuredClone(input);
  const mining = stages[0]?.floor != null;
  if (!stages.length || !team.length || team.length>K.TEAM || (mining && team.length!==3))
    throw RangeError('Invalid team or course');
  if (!(K.RAGE>0 && K.RAGE<10000 && K.TEAM>=1 && K.TEAM<=6)) throw RangeError('Invalid rules');
  for (const [i,s] of stages.entries()) {
    if (!skies[s.sky] || !s.foes.length || s.foes.length+team.length>32 ||
        !Number.isInteger(s.slots) || s.slots<1 || !Number.isInteger(s.foeSlots) || s.foeSlots<1)
      throw RangeError('Invalid stage');
    if (mining ? (!Number.isInteger(s.floor) || s.floor<1 ||
        (i && ![0,1].includes(s.floor-stages[i-1].floor))) : s.floor!=null)
      throw RangeError('Invalid floor sequence');
    s.at=i;
  }
  const engine=btCore(K);
  const course={skies,stages,nodes:stages.length,ko:0};
  return function simulate(words) {
    if (!(words instanceof Int32Array) || !words.length || words.length%4) throw RangeError('Expected four words per trial');
    const n=words.length/4, outcomes=new Float64Array(n*5);
    const completed=mining ? new Uint32Array(n) : null;
    engine.runs(team,course,words,n,outcomes,0,null,completed);
    const floors=mining ? new Uint32Array(n) : null;
    let wins=0, steps=0, floorSum=0, ties=0;
    for(let i=0;i<n;i++) {
      wins+=outcomes[5*i];
      steps+=outcomes[5*i+2];
      ties+=Number(outcomes[5*i+3]>0);
      if (mining) {
        // A loss to a guard or an extra fight does not clear that floor.
        floors[i]=completed[i]===stages.length ? stages.at(-1).floor : stages[completed[i]].floor-1;
        floorSum+=floors[i];
      }
    }
    return {n,wins,steps,ties,outcomes,floors,meanLastCleared:mining ? floorSum/n : null};
  };
}
