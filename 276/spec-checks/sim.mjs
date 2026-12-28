// A tiny model of one PostgreSQL row, checked against tx1.log line by line, then used to make every beat's state.
import {readFileSync,writeFileSync} from 'node:fs';
import {PATHS,SELLS,routes,routeOf} from './beats.mjs';
const ERR='ERROR:  could not serialize access due to concurrent update',ABORT='ERROR:  current transaction is aborted, commands ignored until end of transaction block';
export class Db{
 constructor(q=10){this.q=q;this.v=0;this.un=null;this.lock=null;this.wait=[];this.s={w1:this.fresh(),w2:this.fresh()};}
 fresh(){return{level:null,state:'none',snap:null,stmt:null,reply:null,pending:null}}
 level(sql){return /SERIALIZABLE/.test(sql)?'Serializable':/REPEATABLE/.test(sql)?'Repeatable Read':'Read Committed'}
 // returns the reply, or null when the statement waits
 send(w,sql){const s=this.s[w];if(s.pending)throw Error('busy');s.stmt=sql;s.reply=null;const r=this.exec(w,sql);if(r===null){s.pending=sql;s.state='waiting'}else s.reply=r;return r}
 exec(w,sql){const s=this.s[w];
  if(sql.startsWith('BEGIN')){s.level=this.level(sql);s.state='running';s.snap=null;return'BEGIN'}
  if(sql==='COMMIT'||sql==='ROLLBACK'){const ok=sql==='COMMIT'&&s.state!=='error';if(this.un?.by===w){if(ok){this.q=this.un.qty;this.v++}this.un=null}if(this.lock===w){this.lock=null}s.state='none';s.level=null;return ok?'COMMIT':'ROLLBACK'}
  if(s.state==='error')return ABORT;
  const strict=s.level!=='Read Committed';if(s.snap===null||(!strict&&!s.pending))s.snap={v:this.v,q:this.q};
  if(sql.startsWith('SELECT')&&!sql.endsWith('FOR UPDATE'))return String(this.un?.by===w?this.un.qty:s.snap.q);
  if(this.lock&&this.lock!==w)return null;
  if(strict&&this.v!==s.snap.v){s.state='error';return ERR}
  this.lock=w;s.state='running';
  const cur=this.un?.by===w?this.un.qty:this.q;
  if(sql.startsWith('SELECT'))return String(cur);
  const m=/qty = (?:qty - )?(\d+)/.exec(sql);this.un={by:w,qty:sql.includes('qty - ')?cur-+m[1]:+m[1]};return'UPDATE 1'}
 // the reply to a waiting statement arrives
 arrive(w){const s=this.s[w],r=this.exec(w,s.pending);if(r===null)throw Error('still locked');s.pending=null;s.reply=r;return r}
 // the lock is free but the reply has not arrived: not waiting any more
 release(){for(const w of['w1','w2']){const s=this.s[w];if(s.pending&&!this.lock)s.state='running'}}
}
const norm=t=>t.replace(/ERROR:  \w{5}: /,'ERROR:  ').replace(/ \| (DETAIL|LOCATION):.*/,'');
const log=readFileSync(process.argv[2],'utf8').split('\n');const sections={};let cur;
for(const l of log){if(l.startsWith('== '))sections[cur=l.slice(3)]=[];else if(cur&&l.trim())sections[cur].push(l.trim())}
let checked=0,bad=0;const eq=(where,a,b)=>{checked++;if(a!==b){bad++;console.log('MISMATCH',where,JSON.stringify(a),'log',JSON.stringify(b))}};
for(const[name,lines]of Object.entries(sections)){const db=new Db();let n=0;
 for(const l of lines){n++;let m;
  if(m=/^others see: (\d+)/.exec(l))eq(name+' others',String(db.q),m[1]);
  else if(m=/^STORED: (\d+)/.exec(l))eq(name+' stored',String(db.q),m[1]);
  else if(m=/^worker(\d): \.\.\. continues  -> (.*)/.exec(l))eq(name,db.arrive('w'+m[1]),norm(m[2]));
  else if(m=/^worker(\d): (.*?)  -> (.*)/.exec(l)){const r=db.send('w'+m[1],m[2]);eq(name+' '+m[2],r===null?'WAITS (Lock)':r,norm(m[3]))}
  else{bad++;console.log('unread line',l)}}
 console.log(`${name}: ${n} lines, end ${db.q}`)}
console.log(`model against log: ${checked} checked, ${bad} different`);
// ---- the beats
const used={};const out={};let diffs=0;
for(const picks of routes){let db,holds,events=[];
 for(const b of routeOf(picks)){
  if(b.reset){db=new Db();holds={w1:{},w2:{}};events=[]}
  const said=[];
  for(const[w,sql]of b.st){let r,s=db.s[w];
   if(sql===null){r=db.arrive(w);said.push({w,kind:'reply',sql:s.stmt,r});events.push(`worker${w[1]}: ... continues  -> ${r}`)}
   else{const u=/^UPDATE.*qty = (\d+)/.exec(sql);if(u){holds[w].next=holds[w].read-SELLS[w];if(holds[w].next!==+u[1]){bad++;console.log('calculation',b.id)}}
    if(sql.startsWith('SELECT'))holds[w]={};r=db.send(w,sql);said.push({w,kind:'sent',sql,r});events.push(`worker${w[1]}: ${sql}  -> ${r??'WAITS (Lock)'}`)}
   if(s.stmt.startsWith('SELECT')&&r!==null)holds[w]={read:+r};
   db.release();}
  const snap={id:b.id,committed:db.q,uncommitted:db.un&&{...db.un},lock:db.lock,said,w:Object.fromEntries(['w1','w2'].map(w=>[w,{state:db.s[w].state,level:db.s[w].level,stmt:db.s[w].stmt,reply:db.s[w].reply,pending:!!db.s[w].pending,...holds[w]}]))};
  if(out[b.id]&&JSON.stringify(out[b.id])!==JSON.stringify(snap)){diffs++;console.log('same beat, other state',b.id)}out[b.id]=snap;
  // events so far must be the start of the log section (without the 'others see'/'STORED' lines)
  const sec=PATHS.find(p=>p.id===(b.path)).section,exp=sections[sec].filter(l=>l.startsWith('worker')).map(norm);
  events.forEach((e,i)=>{if(e!==exp[i]){bad++;console.log('beat',b.id,'event',e,'log',exp[i])}});
  used[sec]=Math.max(used[sec]??0,events.length);
 }
 console.log(`route main > ${picks.join(' > ')}: ${routeOf(picks).length} beats, ends with ${db.q}`);
}
for(const[s,n]of Object.entries(used))console.log(`${s}: ${n} of ${sections[s].filter(l=>l.startsWith('worker')).length} statements and replies used in order`);
console.log(`beats: ${Object.keys(out).length}, states that depend on the route: ${diffs}, problems ${bad}`);
writeFileSync('snapshots.json',JSON.stringify(out,null,1));
// text limits
for(const p of PATHS)for(const b of p.beats){const n=b.caption.split(/\s+/).filter(w=>w!=='-').length,all=b.caption.split(/\s+/).length,t=b.title.split(' ').length;if(all>60||t>8)console.log('TOO LONG',b.id,all,t);b.n=all}
console.log('longest caption',Math.max(...PATHS.flatMap(p=>p.beats.map(b=>b.n))),'paths',PATHS.map(p=>p.id+' '+p.beats.length).join(', '),'total',PATHS.flatMap(p=>p.beats).length);
