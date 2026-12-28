// The scenario: per beat only the statements, the actor and the text. No state here; sim.mjs makes every state.
export const R="SELECT qty FROM stock WHERE item = 'lamp'", F=R+' FOR UPDATE', U=v=>`UPDATE stock SET qty = ${v} WHERE item = 'lamp'`, RR='BEGIN ISOLATION LEVEL REPEATABLE READ';
export const SELLS={w1:3,w2:2};
// [worker, sql]  ·  [worker, null] = the reply to its waiting statement arrives
const p=(id,section,from,beats)=>({id,section,from,beats});
const b=(id,time,actor,st,title,caption,focus,extra={})=>({id,time,actor,st,title,caption,focus,...extra});
export const PATHS=[
p('main','default (Read Committed)',null,[
b('ten-lamps','Mon 10:00:00','db',[],'Ten lamps and two sales',
 'A shop has 10 lamps in stock. The number is in one row of a PostgreSQL table. Two customers buy at almost the same moment. Each sale is handled by a worker, a process of the shop\'s application. Worker 1 will sell 3 lamps, worker 2 will sell 2. In the end, the stock should be 5.',['db.committed','w1.sells','w2.sells'],{action:'Has 10 lamps in stock',reset:1}),
b('first-read','Mon 10:00:01','w1',[['w1','BEGIN'],['w1',R]],'Worker 1 reads 10',
 'Worker 1 starts a transaction with `BEGIN` and reads the stock: 10. It will calculate the new stock in the application, not in the database. The isolation level is Read Committed. That is PostgreSQL\'s default, and the shop has never changed it.',['w1.holds','w1.level']),
b('second-read','Mon 10:00:02','w2',[['w2','BEGIN'],['w2',R]],'Worker 2 reads 10 too',
 'Worker 2 does the same in its own transaction and also reads 10, because nothing has changed yet. A plain `SELECT` like this one does not lock the row. Nothing tells PostgreSQL that both workers are going to write a new stock, each calculated from this 10.',['w2.holds','w1.holds']),
b('first-write','Mon 10:00:03','w1',[['w1',U(7)]],'Worker 1 writes 7',
 'Worker 1 calculates 10 - 3 and writes 7. PostgreSQL answers `UPDATE 1`: one row was updated. The change is not committed yet, so everyone else still sees 10. The update also locks the row until worker 1\'s transaction ends.',['db.uncommitted','db.lock']),
b('second-waits','Mon 10:00:04','w2',[['w2',U(8)]],'Worker 2 has to wait',
 'Worker 2 calculates 10 - 2 and wants to write 8. The row is locked, so its `UPDATE` waits, and there is no reply yet. This looks like protection. But only the writing waits. The 8 is already calculated, from a stock of 10.',['w2.state','db.lock','w2.holds']),
b('update-goes-on','Mon 10:00:05','w1',[['w1','COMMIT'],['w2',null]],'The waiting update succeeds',
 'Worker 1 commits, and the stock is 7. The row is free now, so PostgreSQL carries out worker 2\'s `UPDATE`. The reply is `UPDATE 1`, without an error. The statement does not say "two less". It says 8, so PostgreSQL writes 8 over the 7. That change is not committed yet.',['db.committed','db.uncommitted','w2.reply']),
b('lost-update','Mon 10:00:06','w2',[['w2','COMMIT']],'The stock is 8, not 5',
 'Worker 2 commits, and the stock is 8. Five lamps were sold, so it should be 5. Worker 1\'s change to the stock is lost: worker 2 overwrote it with a number calculated from the old 10. This is a lost update. Both transactions ended without an error. What should the team change?',['db.committed','db.expected'],
 {choice:{question:'What should the team change?',options:[['repeatable-read','The isolation level: run both sales at Repeatable Read'],['for-update','The read: keep the default level and use SELECT ... FOR UPDATE']]}}),
]),
p('repeatable-read','Repeatable Read, then whole','lost-update',[
b('rr-both-read','Mon 11:00:01','w2',[['w1',RR],['w1',R],['w2',RR],['w2',R]],'Both workers read 10 again',
 'The team runs the same two sales again, starting with 10 lamps. Now each transaction begins with `BEGIN ISOLATION LEVEL REPEATABLE READ`. At this level, every read in a transaction sees the data as it was at the transaction\'s first query. Both workers read 10, as before.',['w1.level','w2.level','w1.holds','w2.holds'],{reset:1}),
b('rr-second-waits','Mon 11:00:02','w2',[['w1',U(7)],['w2',U(8)]],'Worker 2 waits, as before',
 'Worker 1 writes 7, which locks the row. Worker 2 wants to write 8, so its `UPDATE` waits. So far, everything is the same as at the default level. Repeatable Read does not stop two workers from reading the same number.',['db.lock','w2.state']),
b('rr-error','Mon 11:00:03','w2',[['w1','COMMIT'],['w2',null]],'This time there is an error',
 'Worker 1 commits, and the stock is 7. Now PostgreSQL refuses worker 2\'s `UPDATE`, because another transaction has changed the row since worker 2\'s transaction began. The 8 is not written. PostgreSQL does not correct the calculation. It only stops the transaction with an error.',['w2.state','w2.reply','db.committed']),
b('rr-rollback','Mon 11:00:04','w2',[['w2','ROLLBACK']],'Worker 2\'s sale is not recorded',
 'After the error, PostgreSQL accepts no more work in this transaction, so worker 2 sends `ROLLBACK`. The stock is 7. Worker 1\'s 3 lamps are subtracted, worker 2\'s 2 lamps are not. PostgreSQL does not repeat a transaction by itself. The application has to do that. What should it repeat?',['w2.reply','db.committed'],
 {choice:{question:'What should the application repeat?',options:[['whole-sale','The whole sale, starting with the SELECT'],['last-statement','The statement that failed: the UPDATE, in a new transaction']]}}),
]),
p('for-update','FOR UPDATE, Read Committed','lost-update',[
b('fu-first-read','Mon 11:00:01','w1',[['w1','BEGIN'],['w1',F]],'Worker 1 reads and locks',
 'The team runs the same two sales again, with 10 lamps and the default level. The only change is `FOR UPDATE` at the end of the `SELECT`. Worker 1 reads 10, and the row is locked from this moment, although nothing has been written yet.',['db.lock','w1.holds'],{reset:1}),
b('fu-second-waits','Mon 11:00:02','w2',[['w2','BEGIN'],['w2',F]],'Worker 2 cannot read yet',
 'Worker 2 sends the same `SELECT ... FOR UPDATE`. The row is locked, so this time the read itself waits. Worker 2 has no number yet, so it cannot calculate with an old one. A plain `SELECT` would not wait. It would return 10.',['w2.state','w2.holds','db.lock']),
b('fu-first-commit','Mon 11:00:03','w1',[['w1',U(7)],['w1','COMMIT']],'Worker 1 writes 7 and commits',
 'Worker 1 calculates 10 - 3, writes 7 and commits. The stock is 7, and the commit releases the lock. Worker 2\'s read can go on now, but its reply has not arrived yet. Worker 2 still has no number.',['db.committed','db.lock','w2.holds']),
b('fu-second-read','Mon 11:00:04','w2',[['w2',null]],'Worker 2 reads 7, not 10',
 'The reply arrives: 7. PostgreSQL returns the row as it is after worker 1\'s commit, not as it was when worker 2 asked. The same statement now locks the row for worker 2. Another `SELECT ... FOR UPDATE` on this row would have to wait.',['w2.holds','db.lock']),
b('fu-second-commit','Mon 11:00:05','w2',[['w2',U(5)],['w2','COMMIT']],'The stock is 5',
 'Worker 2 calculates 7 - 2, writes 5 and commits. The stock is 5, so both sales are counted. There was no error, and nothing had to be repeated. The cost is time: worker 2 could not even read the stock until worker 1 had finished.',['db.committed','db.expected'],
 {outcome:'The row was locked before it was read, so the stock is 5, without an error. This works only if every worker that reads the stock and then writes it uses `FOR UPDATE`. A plain `SELECT` does not wait for the lock.'}),
]),
p('whole-sale','Repeatable Read, then whole','rr-rollback',[
b('whole-read','Mon 11:00:05','w2',[['w2',RR],['w2',R]],'A new transaction reads 7',
 'Worker 2 starts the sale again from the beginning, in a new transaction. Worker 1\'s change was committed before this transaction began, so the `SELECT` returns 7. Worker 2 no longer uses the 10, or the 8 that was calculated from it.',['w2.holds','db.committed']),
b('whole-write','Mon 11:00:06','w2',[['w2',U(5)]],'Worker 2 writes 5',
 'Worker 2 calculates 7 - 2 and writes 5. Nobody else has changed the row since this transaction began, so PostgreSQL accepts the update. If another sale had changed it in between, the same error would come back, and worker 2 would have to start again.',['db.uncommitted','w2.reply']),
b('whole-commit','Mon 11:00:07','w2',[['w2','COMMIT']],'The stock is 5',
 'Worker 2 commits. The stock is 5, so both sales are counted. The isolation level did not calculate this number. It refused the wrong one, and then the application read the stock again and calculated again.',['db.committed','db.expected'],
 {outcome:'The error stopped the wrong 8, and repeating the whole sale gave 5. An application that uses Repeatable Read must be ready to repeat a transaction, sometimes more than once.'}),
]),
p('last-statement','Repeatable Read, then last','rr-rollback',[
b('last-begin','Mon 11:00:05','w2',[['w2',RR]],'A new transaction, the old number',
 'Worker 2 starts a new transaction, because the old one is over. It does not read the stock again. It still has the 8 that it calculated before the error, from a stock of 10. The committed stock is 7 now, but worker 2 has not seen that.',['w2.holds','db.committed']),
b('last-write','Mon 11:00:06','w2',[['w2',U(8)]],'PostgreSQL accepts the 8',
 'Worker 2 sends the same `UPDATE` as before, and now the reply is `UPDATE 1`. Worker 1\'s change was committed before this transaction began, so there is no conflict between the two. PostgreSQL cannot know that the 8 was calculated from an older stock.',['w2.reply','db.uncommitted']),
b('last-commit','Mon 11:00:07','w2',[['w2','COMMIT']],'The stock is 8 again',
 'Worker 2 commits, and the stock is 8 instead of 5. Worker 1\'s change is lost, as it was at the default level, and this time both workers used Repeatable Read. There was one error, but the application repeated only the last step.',['db.committed','db.expected'],
 {outcome:'Repeating only the `UPDATE` wrote a number that was calculated from an old read. The stock is 8 instead of 5, and the second attempt gave no error. The read and the calculation have to be repeated too.'}),
]),
];
export const routes=[['repeatable-read','whole-sale'],['repeatable-read','last-statement'],['for-update']];
export const pathOf=id=>PATHS.find(p=>p.id===id);
export const routeOf=picks=>['main',...picks].flatMap(id=>pathOf(id).beats.map(b=>({...b,path:id})));
