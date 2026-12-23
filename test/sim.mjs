import { Game, handWinner, basePower, manilhaOf } from '../www/js/truco/rules.js';
import { decide } from '../www/js/truco/ai.js';
// unit checks
const eq=(a,b,m)=>{ if(JSON.stringify(a)!==JSON.stringify(b)) { console.log('FAIL',m,a,b); process.exitCode=1; } };
eq(handWinner([0,0]),0,'2-0'); eq(handWinner([0,1]),null,'1-1'); eq(handWinner(['tie',1]),1,'tie-1');
eq(handWinner([0,'tie']),0,'0-tie'); eq(handWinner([0,1,'tie']),0,'0-1-tie'); eq(handWinner(['tie','tie','tie']),'none','all tie');
eq(handWinner(['tie','tie',1]),1,'tt1'); eq(handWinner([1,0,0]),0,'1-0-0');
eq(manilhaOf({rank:'3'}),'4','vira 3'); eq(manilhaOf({rank:'7'}),'Q','vira 7');
eq(basePower({rank:'4',suit:'paus'},'4'),13,'zap'); eq(basePower({rank:'4',suit:'ouros'},'4'),10,'pica');
eq(basePower({rank:'3',suit:'paus'},'4'),9,'3'); eq(basePower({rank:'K',suit:'paus'},'4') > basePower({rank:'J',suit:'paus'},'4'),true,'K>J');
eq(basePower({rank:'J',suit:'paus'},'4') > basePower({rank:'Q',suit:'paus'},'4'),true,'J>Q');
// simulations
let seed=1; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
const stats={games:0,hands:0,wins:[0,0],effects:{},illegal:0,maxHands:0,truco:0,run:0,allin:0,errors:0};
const levels=['facil','normal','dificil'];
for(let gi=0; gi<3000; gi++){
  const g=new Game({rnd}); const L=[levels[gi%3], levels[(gi+1)%3]];
  let guard=0;
  while(!g.over && guard++<500){
    let ev=g.startHand(); stats.hands++;
    let steps=0;
    while(!g.handDone && steps++<100){
      const p = g.maoDeOnze && !g.maoDeOnze.decided ? g.maoDeOnze.p : g.pending ? g.pending.to : g.turn;
      const a=decide(g,p,L[p]);
      if(!a){ stats.errors++; console.log('no action',p,g.legal(p)); break; }
      const e=g.act(p,a);
      for(const x of e){ if(x.type==='illegal') stats.illegal++; if(x.type==='effect') stats.effects[x.id]=(stats.effects[x.id]||0)+1;
        if(x.type==='truco') stats.truco++; if(x.type==='run') stats.run++; if(x.type==='allin') stats.allin++; }
      if(e.some(x=>x.type==='illegal')){ console.log('illegal',a,g.legal(p)); break; }
    }
    if(steps>=100){ stats.errors++; console.log('stuck'); break; }
    // invariants
    if(g.hands[0].length>3||g.hands[1].length>3) stats.errors++;
  }
  stats.games++; stats.wins[g.scores[0]>=12?0:1]++;
  if(!g.over) { stats.errors++; console.log('not over', g.scores); }
}
console.log(JSON.stringify(stats));
