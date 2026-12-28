import subprocess,threading,queue,time,sys
C='ce-pg-test';DB=sys.argv[1]
class S:
    def __init__(s,name):
        s.n=name
        for _ in range(5):
            s.q=queue.Queue();s.i=0
            s.p=subprocess.Popen(['docker','exec','-i',C,'sh','-c',f'exec psql -U postgres -d {DB} -X -t -A -v VERBOSITY=verbose 2>&1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
            threading.Thread(target=lambda p=s.p,q=s.q:[q.put(l.rstrip('\n')) for l in p.stdout],daemon=True).start()
            s.send('SELECT pg_backend_pid()')
            try:s.pid=int(s.wait(2)[0]);return
            except SystemExit:s.p.kill();print('reopened',name,file=sys.stderr)
        raise SystemExit('no session')
    def send(s,sql):
        s.i+=1;s.m=f'##{s.i}';s.sql=sql;s.p.stdin.write(sql+f';\n\\echo {s.m}\n');s.p.stdin.flush()
    def wait(s,t=8):
        out=[];end=time.time()+t
        while time.time()<end:
            try:l=s.q.get(timeout=.05)
            except queue.Empty:continue
            if l==s.m:return out
            out.append(l)
        raise SystemExit(f'{s.n} timed out: {s.sql} {out}')
    def run(s,sql,show=True):
        s.send(sql);o=s.wait()
        if show:print(f'  {s.n}: {sql}  ->',' | '.join(o) or 'ok')
        return o
    def blocks(s,sql):
        s.send(sql)
        for _ in range(60):
            r=adm.run(f"SELECT wait_event_type,pg_blocking_pids(pid)<>'{{}}' FROM pg_stat_activity WHERE pid={s.pid}",show=False)
            if r and r[0]=='Lock|t':print(f'  {s.n}: {sql}  -> WAITS (Lock)');return
            time.sleep(.05)
        raise SystemExit('did not wait: '+sql)
    def done(s):
        o=s.wait();print(f'  {s.n}: ... continues  ->',' | '.join(o) or 'ok');return o
adm=S('admin')
print(adm.run('SELECT version()',False)[0]);print('default level:',adm.run('SHOW default_transaction_isolation',False)[0])
adm.run('CREATE TABLE IF NOT EXISTS stock(item text PRIMARY KEY, qty integer NOT NULL)',False)
def fresh(t):
    print('\n== '+t);adm.run('TRUNCATE stock',False);adm.run("INSERT INTO stock VALUES('lamp',10)",False);return S('worker1'),S('worker2')
def end(): print('  STORED:',adm.run('SELECT qty FROM stock',False)[0])
R="SELECT qty FROM stock WHERE item = 'lamp'"
U=lambda v:f"UPDATE stock SET qty = {v} WHERE item = 'lamp'"
def race(level,t):
    a,b=fresh(t);a.run('BEGIN'+level);a.run(R);b.run('BEGIN'+level);b.run(R)
    a.run(U(7));print('  others see:',adm.run(R,False)[0]);b.blocks(U(8));a.run('COMMIT');print('  others see:',adm.run(R,False)[0]);b.done();return a,b
a,b=race('','default (Read Committed)');b.run('COMMIT');end()
RR=' ISOLATION LEVEL REPEATABLE READ'
for how in('whole','last','same-tx'):
    a,b=race(RR,'Repeatable Read, then '+how)
    if how=='same-tx':
        b.run(U(8));b.run('COMMIT');end();continue
    b.run('ROLLBACK');end();b.run('BEGIN'+RR)
    if how=='whole':q=int(b.run(R)[0]);b.run(U(q-2))
    else:b.run(U(8))
    b.run('COMMIT');end()
a,b=fresh('FOR UPDATE, Read Committed');a.run('BEGIN');a.run(R+' FOR UPDATE');b.run('BEGIN');b.blocks(R+' FOR UPDATE')
a.run(U(7));a.run('COMMIT');q=int(b.done()[0]);b.run(U(q-2));b.run('COMMIT');end()
a,b=fresh('atomic UPDATE, Read Committed');a.run('BEGIN');a.run(U('qty - 3'));b.run('BEGIN');b.blocks(U('qty - 2'));a.run('COMMIT');b.done();b.run('COMMIT');end()
a,b=race(' ISOLATION LEVEL SERIALIZABLE','Serializable');b.run('ROLLBACK');end()
a,b=fresh('FOR UPDATE at Repeatable Read');a.run('BEGIN'+RR);a.run(R+' FOR UPDATE');b.run('BEGIN'+RR);b.blocks(R+' FOR UPDATE');a.run(U(7));a.run('COMMIT');b.done();b.run('ROLLBACK');end()
