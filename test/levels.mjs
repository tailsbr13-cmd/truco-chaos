import { Game } from '../www/js/truco/rules.js';
import { decide } from '../www/js/truco/ai.js';
let seed=7; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
for (const [a,b] of [['dificil','facil'],['dificil','normal'],['normal','facil']]) {
  let w=0,n=1000;
  for(let i=0;i<n;i++){ const g=new Game({rnd}); const L=i%2?[a,b]:[b,a];
    while(!g.over){ g.startHand(); let s=0; while(!g.handDone&&s++<100){ const p=g.maoDeOnze&&!g.maoDeOnze.decided?g.maoDeOnze.p:g.pending?g.pending.to:g.turn; g.act(p,decide(g,p,L[p])); } }
    const win=g.scores[0]>=12?0:1; if(L[win]===a) w++; }
  console.log(a,'vs',b,(w/n*100).toFixed(1)+'%');
}
