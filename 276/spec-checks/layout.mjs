// 2D layout for every beat from snapshots.json. SVG units; 12-unit text in the code font (0.602 em, as Menlo).
import {readFileSync} from 'node:fs';
import {SELLS,PATHS} from './beats.mjs';
const snaps=Object.values(JSON.parse(readFileSync('snapshots.json')));
const CH=.602*12,L=16,PAD=6;
export const STATE={none:'no transaction',running:'running',waiting:'waiting',error:'error'};
export const holdsText=w=>w.next!==undefined?`holds: ${w.next} (${w.read} - ${w.sells})`:w.read!==undefined?`holds: ${w.read}`:'holds: nothing yet';
// statements break at clauses, replies between words
const clauses=s=>s?s.replace(' WHERE','\nWHERE').replace(' FOR UPDATE','\nFOR UPDATE').replace(' REPEATABLE','\nREPEATABLE').split('\n'):['no statement yet'];
const wrap=(s,n)=>{const o=[];let c='';for(const w of s.split(/ (?=\S)/)){if((c+' '+w).trimStart().length>n&&c){o.push(c);c=w}else c=c?c+' '+w:w}o.push(c);return o};
const hit=(a,b)=>a.x<b.x+b.w-.01&&b.x<a.x+a.w-.01&&a.y<b.y+b.h-.01&&b.y<a.y+a.h-.01;
const WORKH=PAD+L*4+6+L*4+6+L*4+PAD; // 4 fixed lines, heading+3 statement lines, heading+3 reply lines
const G={
 desktop:{VW:590,w:{w1:{x:6,y:6,w:190},w2:{x:394,y:6,w:190}},db:{x:210,y:6,w:170,h:WORKH},VH:6+WORKH+6},
 phone:{VW:410,w:{w1:{x:4,y:4+110+14,w:198},w2:{x:208,y:4+110+14,w:198}},db:{x:4,y:4,w:402,h:110},VH:4+110+14+WORKH+4}};
const three={VW:410,w:(410-8-16)/3};
let widest={};const rec=(k,t)=>{if(!widest[k]||t.length>widest[k].length)widest[k]=t};
for(const[name,g]of Object.entries(G)){let texts=0,bad=0,full=0,minGap=1e9;const say=(...a)=>{bad++;console.log(' !',name,...a)};
 for(const s of snaps){
  for(const id of['w1','w2']){const b=g.w[id],w={...s.w[id],sells:SELLS[id]},max=(b.w-2*PAD)/CH;let y=b.y+PAD;const rows=[];
   const put=(k,t,row=1)=>{texts++;rec(k,t);full=Math.max(full,t.length/max);if(t.length>max)say(s.id,id,'too wide',t,t.length,'of',max.toFixed(1))};
   const head=`Worker ${id[1]}`;put('heading',head+' '+STATE[w.state]);rec('state',STATE[w.state]);
   put('level',w.level??'(no level)');put('sells',`sells: ${w.sells}`);put('holds',holdsText(w));
   const st=clauses(w.stmt);put('h','statement');st.forEach(t=>put('statement line',t));if(st.length>3)say(s.id,'statement lines',st.length);
   const rp=w.reply?wrap(w.reply,Math.floor(max)):[w.stmt?'no reply yet':'-'];put('h','reply');rp.forEach(t=>put('reply line',t));if(rp.length>3)say(s.id,'reply lines',rp.length);
  }
  const db=g.db,dbLines=['PostgreSQL','table stock, row lamp',`committed: ${s.committed}`,`not committed: ${s.uncommitted?s.uncommitted.qty:'-'}`,s.lock?`locked by worker ${s.lock[1]}`:'not locked','should end at: 5'];
  dbLines.forEach(t=>{texts++;rec('database',t);const m=((g===G.phone?db.w/2:db.w)-2*PAD)/CH;full=Math.max(full,t.length/m);if(t.length>m)say('db too wide',t)});
  const boxes=[{n:'w1',...g.w.w1,h:WORKH},{n:'w2',...g.w.w2,h:WORKH},{n:'db',...db}];
  boxes.forEach((a,i)=>{if(a.x<0||a.y<0||a.x+a.w>g.VW||a.y+a.h>g.VH)say(a.n,'outside');boxes.slice(i+1).forEach(b=>hit(a,b)&&say(a.n,'over',b.n))});
 }
 console.log(`${name}: viewBox ${g.VW} x ${g.VH}, worker ${g.w.w1.w} x ${WORKH} (${((g.w.w1.w-2*PAD)/CH).toFixed(1)} characters), database ${g.db.w} x ${g.db.h}; ${snaps.length} beats, ${texts} texts, fullest line ${(full*100).toFixed(0)}%, problems ${bad}`);
 for(const p of name==='phone'?[360,375,390]:[640,681,745,1024,1280,1536]){let c=p<640?p-16:p<1024?p-146:Math.min(p-256,1280)-162;const v=Math.min(c,p<640?1e9:880)-2,u=v/g.VW;console.log(`  page ${p}: label ${(12*u).toFixed(1)} drawing ${(g.VW*u).toFixed(0)} x ${(g.VH*u).toFixed(0)}`)}
}
console.log('widest',Object.entries(widest).map(([k,t])=>`${k}: "${t}" ${t.length} chars ${(t.length*CH).toFixed(0)}u`).join('\n  '));
console.log(`three columns on a phone: ${three.w.toFixed(0)} units each, ${((three.w-12)/CH).toFixed(1)} characters; "UPDATE stock SET qty = 7" has 24`);
const cmd=new Set,rep=new Set;for(const s of snaps)for(const e of s.said){cmd.add(e.sql);if(e.r)rep.add(e.r)}
const long=a=>[...a].sort((x,y)=>y.length-x.length)[0];console.log('longest statement',long(cmd),long(cmd).length,'\nlongest reply',long(rep),long(rep).length);
for(const p of[360,375,390]){const inner=p-16-24-2-18;console.log(`transcript at ${p}: ${(inner/(.602*12)).toFixed(0)} characters; statement ${Math.ceil(long(cmd).length*.602*12/inner)} lines, error ${Math.ceil(long(rep).length*.602*12/inner)}`)}
