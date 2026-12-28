# Does Every Request Reach the Database?

- Module / section: backend › Request Lifecycle
- Story id: `does-every-request-reach-the-database`
- Question: Does every request reach the database?
- Sources: `docs/RESEARCH/Backend Concepts Explained for Visualization.md` › "The Full Picture: The End-to-End Odyssey of a Request" (load balancer, application server, cache check, database). The report doesn't say who asks the database after a miss, that a cache is shared, or what happens when a value changes, see "Prerequisites". Runs of the story's code and primary documentation supply the rest, see "Claim sources". Quiz: supports `backend-q21` and `backend-q33`; two new questions, `backend-q36` and `backend-q37`; `backend-q35` is reworded.
- Status: approved by the owner on 2026-12-29
- Ticket: #281

## Decided by the owner

1. The story is about **whether every request reaches the database**: a miss, then a hit through another server, then a price change.
2. **On the change, the app updates the database first and then deletes the cached entry.** The next read fills it again. Overwriting the entry and letting it expire get one sentence each below the story.
3. **The example** is `GET /products/42` with the price 1000, later `PUT /products/42` with 900. There is one shared cache, and its entries last 60 seconds.
4. **The drawing** has every tier in a fixed place: client, load balancer, servers A and B, then the shared cache and the database side by side. Both are one step behind the servers. The cache never stands in front of the database. Each tier shows what it holds. The drawing also shows the current request or answer between two tiers, and a counter of database reads. The service's code (13 lines) stands beside it, with the current line marked. On a phone, the code goes below the drawing.
5. **2D and 3D.** 2D opens first. In 3D, the tiers stand one behind another, so depth means how many steps a request has gone. A hit is not a shorter trip in depth. What it saves is the second trip, to the database.
6. The story stands on the Request Lifecycle page. It **replaces `RequestJourney2D` and its tab** on Backend › Visualization, where "Circuit Breaker" becomes the first tab. The six steps on the Request Lifecycle page stay, corrected. q35 names the old tool, so its scenario text is reworded. Its question, options and answer stay.
7. **Two quiz questions**: q36 on a hit through another server, q37 on a cache entry that the code forgets. Neither uses the story's product, price or path.
8. **One Backend corrections pull request comes first**, with the 18 corrections that remain when the old tool goes. It also removes the "Latency Budget" card with its wrong bars. With this spec, the owner added eight more rows to it, see approved decision 2.

The owner also approved the outline: the 11 beats below, in this order.

**The takeaway**, shown under the story: "No. The server asks the shared cache first. Only after a miss does the server itself ask the database, and then it stores a copy that every server can use. When the price changes, the code has to delete that copy. Otherwise, readers can get the old price until the entry expires."

## Prerequisites

The corrections pull request (decision 8) is merged before the story is built. All lines and texts were checked against `origin/main` at 41308fb.

- `S/` is `src/features/backend/components/sections/`. "Report" is the research report named above. "Quiz" is `quiz-banks/backend.quiz.json`.
- Text in the code font is exact, with its HTML tags. Where a text goes over several lines in the file, the first line is given.
- The numbers are those of the research for this ticket. 2, 3, 4 and 10 are mistakes inside `RequestJourney2D`. They need no correction, because the story deletes the tool.

### Text that this story would contradict

| No. | Where | Line | Current text | New text | Source |
|---|---|---|---|---|---|
| 1 | Report | 267 | `a small animation should show the request turning around immediately without entering the factory, representing speed.23` | `the request still reaches the factory (the service). The service finds the value in the cache and answers without asking the database.23` | [Azure], [AWS lazy loading] |
| 5 | `S/RequestLifecycle.tsx` | 72 | `The service first checks the in-memory cache (Redis at <1ms) for precomputed results` | `The service first checks a cache, for example Redis, a separate server that all instances share, for precomputed results` | [Azure], "Local caching" |
| 6 | `S/RequestLifecycle.tsx` | 72 | `so the next request for the same data is instant.` | `so the next request for the same data can skip the database until the entry expires or is deleted.` | [AWS lazy loading], "Adding TTL" |
| 7 | Report | 291 | `The Load Balancer sees that "Server A" is already busy with ![][image5] other users, so it directs our request to the less-busy "Server B".8` | `The Load Balancer picks one of the healthy servers. By default this is often the next one in turn. Some setups pick the one with the fewest open connections.8` | [nginx], [AWS routing] |
| 8 | `src/features/systemdesign/components/sections/ScalingStrategies.tsx` | 288 | `In-memory caching within application servers (Redis, Memcached).` | `In-memory caching for the application, in its own memory or in a shared server (Redis, Memcached).` | [Azure], "Local caching" |

### Other mistakes on these pages

| No. | Where | Line | Current text | New text | Source |
|---|---|---|---|---|---|
| 11 | `S/RequestLifecycle.tsx` | 138 | `a single HTTP request embarks on an extraordinary journey through dozens of systems in under 200 milliseconds.` | `a single HTTP request embarks on an extraordinary journey through dozens of systems.` | No source was found for the number |
| 11 | `S/Introduction.tsx` | 315 | `from a single click to a global response in under 200ms.` | `from a single click to a global response.` | As above |
| 12 | `S/RequestLifecycle.tsx` | 293 | `Cache hits (Redis, CDN) can skip the slowest parts — database queries. A cache hit vs. miss can mean 1ms vs. 100ms.` | `A hit in a cache such as Redis saves the database query.` | No source was found for the times |
| 13 | Report | 297 | `so the server doesn't have to look it up in the big database, saving ![][image7].23` | `so the server doesn't have to look it up in the big database, which saves a query.23` | As above |
| 14 | `S/RequestLifecycle.tsx` | 96 | `HTTP status code (200 OK)` | `HTTP status code (201 Created)` | [RFC 9110], §9.3.3 |
| 15 | `S/RequestLifecycle.tsx` | 48 | `HTTP/2 and HTTP/3 (QUIC) reduce this further with 0-RTT resumption for repeat visits.` | `On a repeat visit, TLS 1.3 can send data with its first message (0-RTT). HTTP/3 runs on QUIC, which combines the transport and TLS handshakes.` | [RFC 8446], §2.3; [RFC 9000] |
| 16 | `S/RequestLifecycle.tsx` | 303 | `Each network hop (DNS, TLS, load balancer, service mesh) adds latency.` | `Each step before the answer (DNS lookup, TLS handshake, load balancer, service) adds time.` | Conclusion: DNS and TLS are not places that a request passes |
| 17 | Report | 262 | `based on the capacity of the factories.8` | `in turn, or by weights that are configured.8` | [nginx] |
| 18 | `S/DatabaseTheory.tsx` | 216 | `MongoDB (in replica set mode), HBase, Redis Cluster, Zookeeper, etcd.` | `MongoDB (in replica set mode), HBase, Zookeeper, etcd.` | [Redis Cluster]: it does not guarantee strong consistency |
| 19, 20 | `S/DatabaseTheory.tsx` | 35 | `Proven by Eric Brewer in 2000 and formally proved in 2002, the CAP Theorem states that a distributed data store can only guarantee <strong>two of three</strong> properties simultaneously: <strong>Consistency</strong>` | `Presented by Eric Brewer in 2000, the CAP Theorem is about three properties of a distributed data store: <strong>Consistency</strong>` | [Brewer] |
| 20 | `S/DatabaseTheory.tsx` | 40 | `failures between nodes). Since network partitions` | `failures between nodes). During a network partition, a distributed store cannot be both fully consistent and fully available. Since network partitions` | [Brewer] |
| 20 | Report | 126 | `it states that a distributed data store can only provide two of the following three guarantees at any given time 17:` | `It is about three guarantees of a distributed data store. During a network partition, such a store cannot be both fully consistent and fully available 17:` | [Brewer]: the "2 of 3" formulation "was always misleading" |
| 20 | Quiz, q18, explanation | 320 | `The CAP theorem allows only two of the three guarantees at once.` | `During a network partition, a distributed store cannot be both fully consistent and fully available.` | [Brewer] |
| 21 | `S/RealTimeCommunication.tsx` | 80 | `Browser connection limit (~6)` | `Over HTTP/1.1, only about 6 connections per browser and domain` | [MDN] |
| 22 | Quiz, q33, explanation | 580 | `a hit skips the database, which is the slowest step.` | `a hit skips the database query.` | No source was found for "slowest" |

**No. 9, the "Latency Budget" card**: lines 250 to 284 of `S/RequestLifecycle.tsx` go. The bars are wrong, because line 259 reads "1–50" as 150 and "10–100" as 10100. Five of the six bars come out 75 or 80% wide (Run). With the card go the other two "200ms" of no. 11, in lines 254 to 255 and 282.

**Two small changes to the approved list:**

- **No. 12** replaces both sentences of the card. With only the second one replaced, the card would say the same thing twice, and "slowest" would stay.
- **No. 19** drops "and proved later". Brewer's article gives the talk in 2000 and says nothing about when it was proved.

Already in the approved spec for #280, so not repeated here: `S/RequestLifecycle.tsx`, line 60. It is in pull request #357.

### Do the durations depend on the removed card?

**No. They stay on the page when the card goes.** The card only reads them. They come from the field `latency` of each step (lines 37, 49, 61, 73, 85, 97), and the six steps show the same field in line 242: "Latency: ~1–50ms". The details of steps 1 and 4 have more of them. No source was found for any. The removal of the card alone leaves these behind:

| Where | Line | Current text | New text |
|---|---|---|---|
| `S/RequestLifecycle.tsx` | 23 | `latency: string;` | Remove, with lines 37, 49, 61, 73, 85 and 97 |
| `S/RequestLifecycle.tsx` | 242 | `<div className="text-sm text-gray-500">Latency: {step.latency}</div>` | Remove |
| `S/RequestLifecycle.tsx` | 36 | `with TTL (Time To Live) values, typically 300 seconds. A cache hit resolves in <1ms; a full recursive lookup can take 50ms+ across multiple nameservers.` | `with TTL (Time To Live) values. A cached answer saves the full lookup across several nameservers.` |
| `S/RequestLifecycle.tsx` | 72 | `a cache hit can skip the slowest step entirely. On cache miss, it queries the primary database (PostgreSQL, MySQL) which may take 5-50ms for indexed reads or 100ms+ for complex joins.` | `a cache hit skips the database query. On a cache miss, it queries the primary database (PostgreSQL, MySQL).` |
| `S/Introduction.tsx` | 28 | `value: '<200ms',` with the label `Response Time Goal` in line 29 | `value: '35+',` with the label `Quiz Questions` |
| Quiz, q32, explanation | 562 | `Enqueueing takes only a few milliseconds, worker processes do the heavy work` | `The service only puts the tasks on the queue, worker processes do the heavy work` |

The same two mistakes as in no. 18 and 20 are also on a Database page, which #353 doesn't change:

| Where | Line | Current text | New text |
|---|---|---|---|
| `src/features/database/components/sections/SQLvsNoSQLvsVector.tsx` | 282 | `In a distributed system, you can only guarantee <strong>two out of three</strong>: Consistency, Availability, and Partition tolerance. Since network partitions are inevitable,` | `The CAP Theorem is about Consistency, Availability, and Partition tolerance. During a network partition, a distributed store cannot be both fully consistent and fully available. Since network partitions are inevitable,` |
| `src/features/database/components/sections/SQLvsNoSQLvsVector.tsx` | 295 | `['PostgreSQL', 'MongoDB', 'HBase', 'Redis Cluster', 'etcd']` | `['PostgreSQL', 'MongoDB', 'HBase', 'etcd']` |

These eight rows go into the same corrections pull request (approved decision 2). The story doesn't depend on them.

q33 also says "a 200 ms budget". That is a goal which its scenario sets itself, not a claim, so it stays.

### Text the report needs

New, after line 298, at the end of "Step 3":

> **Who talks to whom.** In the cache-aside pattern, the application asks the cache first. If the entry is there (a hit), it answers without the database. If not (a miss), the application itself reads the database, stores the value in the cache and answers ([Azure, Cache-Aside pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside); [AWS, Lazy loading](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html)). So the cache and the database are both one step behind the application. The cache isn't a station on the way to the database.
>
> **Shared or not.** A cache in the memory of one server is private to that server. A shared cache is separate, so an entry that one server stored is a hit for every other server.
>
> **When the value changes.** The application writes to the database and then deletes the cached entry. The next read fills it again. The order matters: with the delete first, a read in between can put the old value back. If the application does nothing, readers can get the old value until the entry expires. Even in the right order, a slow reader can store an old value after the delete ([Nishtala et al., "Scaling Memcache at Facebook", 2013](https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala), §3.2.1). The time limit of the entry ends that.

## Code

```js
async function getProduct(id) {
  const cached = await cache.get(`product:${id}`);
  if (cached) return cached;

  const product = await db.readProduct(id);
  await cache.set(`product:${id}`, product, { ttl: 60 });
  return product;
}

async function changePrice(id, price) {
  await db.updatePrice(id, price);
  await cache.delete(`product:${id}`);
}
```

13 lines, the longest has 57 characters. Servers A and B run the same code.

**What is made up:** `cache` and `db` are two small interfaces for this story, not a real library. `cache.get` gives nothing if there is no entry or if its time is over. The code that reads the request and sends the answer isn't shown.

### Checked on 2026-12-28

Node 26.12.1, SQLite 3.54.0. The scripts and logs are in the session's scratchpad, in `r281/spec/`. The runs take **exactly the text of the code panel**. HTTP is real (`node:http`), over streams in memory. The database is SQLite in memory. The cache is a small stand-in with a clock that the script sets. The load balancer was written for these runs and takes turns.

| Check | Runs | Result, the same in every run |
|---|---|---|
| The story: GET at 0 s, GET at 10 s, PUT at 20 s, GET at 25 s | 1,000 | Servers A, B, A, B. Answers 200 with 1000, 200 with 1000, 204, 200 with 900. 2 database reads |
| The same, with a marker before each line | 1,000 | The lines as in the table "What `line` means" |
| Connections | 500 | 3 from the clients to the load balancer, 1 to A, 1 to B |
| A read between line 11 and line 12 | 500 | 1000. After line 12: 900 |
| Without line 12 | 500 | 1000 at 25 s and at 59 s, 900 at 60 s |
| A slow reader that stores after the delete | 500 | The next read gets 1000, at 60 s it gets 900 |
| Overwriting the entry instead of deleting it | 500 | The next read gets 900, with no further database read |
| Two overlapping overwrites, stored in the other order | 500 | Database 800, cache 900 |

**What the runs don't show:** anything about nginx, AWS, Redis or PostgreSQL. They say nothing about speed. Many equal results mean that the script always does the same, not that something is likely. The slow reader and the overlapping overwrites were forced, so they show what can happen, not how often.

### What `line` means

It is the last line of the service's code that ran on this beat. A short text under the code names all of them:

| Beat | `line` | Lines run on this beat | Text under the code |
|---|---|---|---|
| 1 | 0 | – | "Both servers have this code. Nothing runs yet." |
| 2 | 1 | – | "Server A starts getProduct." |
| 3 | 2 | 2 | "Server A ran line 2." |
| 4 | 5 | 3, 5 | "Server A ran line 3, which found nothing to return, and then line 5." |
| 5 | 6 | 6 | "Server A ran line 6." |
| 6 | 7 | 7 | "Server A ran line 7." |
| 7 | 1 | – | "Server B starts getProduct." |
| 8 | 3 | 2, 3 | "Server B ran lines 2 and 3. Line 3 returned, so lines 5 to 7 never ran." |
| 9 | 11 | 11 | "Server A started changePrice and ran line 11." |
| 10 | 12 | 12 | "Server A ran line 12." |
| 11 | 7 | 2, 3, 5, 6, 7 | "Server B ran lines 2, 3, 5, 6 and 7." |

**Beat 1 has `line: 0`**, because no code runs. The beat model asks for a line from 1 up, so this is an exception, for this beat only. `StoryCodePanel` then marks nothing, without a change.

## The model

### What is simplified

- **No DNS, no TLS, no API gateway.** The six steps on the page name them.
- **The PUT isn't authenticated.** A real shop would check who may change a price.
- **The other confirmations aren't drawn.** The cache confirms a store and a delete, and the database confirms the change. The code waits for them (`await`).
- **The load balancer holds nothing**, so its box shows only its name. In the story it takes turns, starting with A.
- **"Nothing"** stands for whatever a cache returns for a missing key. Redis returns nil.
- **The cached entry is the whole product.** The drawing shows only its price.
- **No time passes within a beat.** The clock moves only between the requests: 0, 10, 20 and 25 seconds. How long a real step takes isn't shown.
- An entry can also disappear before its time, if the cache is full and set up to make room. That doesn't happen here.

### Regions and entities

| Region | Entity | What it shows |
|---|---|---|
| Client | The caller: `visitor 1`, `visitor 2` or `the shop` | `waits`, then `sees 1000` or `change confirmed` |
| Load balancer | – | Its name |
| Servers | `server A`, `server B` | `idle`, `runs getProduct` or `runs changePrice` |
| Shared cache | The entry `product:42` | The price and the seconds left, or `empty` |
| Database | The row of product 42 | The price, and `reads so far` |

No tier ever moves or disappears. Visitor 1 comes back on beat 11. The first time, its request went to A, this time it goes to B.

**A hop** is one message between two tiers. A hop that goes deeper is a `request`, a hop that comes back is an `answer`. The hops of a beat are numbered from 1.

### Types

The shared snapshot (`src/shared/snapshot`) holds stacks, heaps and queues, so it doesn't fit. The story has its own small types in `src/features/backend/utils/doesEveryRequestReachTheDatabaseStory.ts`. The 2D and the 3D view both read them:

```ts
export type ShotId = 'overview' | 'entry' | 'stores';
export type ServerId = 'serverA' | 'serverB';
export type TierId = 'client' | 'balancer' | ServerId | 'cache' | 'database';

export interface Hop {
  from: TierId;
  to: TierId;
  kind: 'request' | 'answer';
  op: 'http' | 'get' | 'read' | 'store' | 'set-price' | 'delete';
  /** What the drawing writes on the link. */
  text: string;
}
export interface Caller {
  name: 'visitor 1' | 'visitor 2' | 'the shop';
  /** Absent while the caller waits. */
  result?: { price: number } | 'confirmed';
}
export interface CacheEntry { key: string; price: number; storedAt: number; ttl: number }

export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  /** 1-based line of STORY_CODE, or 0 when no code runs. */
  line: number;
  lineNote: string;
  shot: ShotId;
  focus: string[];
  /** Seconds since the first request. */
  time: number;
  caller?: Caller;
  running?: { server: ServerId; fn: 'getProduct' | 'changePrice' };
  cache: CacheEntry[];
  database: { id: number; price: number };
  /** Database reads since the start. */
  reads: number;
  /** The tiers that the open request has reached and that still owe an answer. */
  waiting: TierId[];
  /** The messages of this beat, in order. The snapshot is the state after the last one. */
  hops: Hop[];
}
```

`focus` holds tier ids, or `cache.entry`, `database.price` and `database.reads`. The seconds left, the word `old` and the texts in the boxes are derived, never stored.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | all six tiers | 1, 8, 9, 10, 11 |
| entry | client, load balancer, both servers | 2, 6, 7 |
| stores | both servers, cache, database | 3, 4, 5 |

The 2D view always shows the whole drawing. There, `focus` sets the emphasis.

## Beats

Each beat is the state after its last hop.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|
| 1 | tiers | 0 | overview | `cache`, `database` | Two servers, one cache, one database | A visitor's browser talks only to the load balancer. Servers A and B run the same code, and both use the same cache and the same database. The cache is still empty. The database holds the price of product 42: 1000. Does every request have to reach the database? |
| 2 | pick-a | 1 | entry | `balancer`, `serverA` | The load balancer picks server A | Visitor 1 opens the page of product 42. The browser sends `GET /products/42` to the load balancer. The load balancer picks server A and passes the request on, over its own connection to A. So there are two connections, and the browser never talks to A directly. |
| 3 | miss | 2 | stores | `serverA`, `cache` | Server A asks the cache first | Server A runs `getProduct`. It asks the shared cache for the entry `product:42`. The cache has no such entry, so the answer is nothing. This is called a miss. |
| 4 | database-read | 5 | stores | `serverA`, `database`, `database.reads` | Server A asks the database itself | Now server A asks the database and gets 1000. The question comes from the server, not from the cache. The cache is not a station on the way to the database. Both are one step behind the server. The counter shows the first database read. |
| 5 | store | 6 | stores | `serverA`, `cache.entry` | Server A stores a copy | Server A stores the product in the shared cache, for 60 seconds. After that, the cache no longer returns it. The price now exists twice: the original in the database and a copy in the cache. |
| 6 | answer | 7 | entry | `client`, `balancer` | The answer goes back the same way | Server A answers the load balancer, and the load balancer answers the browser. Visitor 1 sees 1000. The database and the cache never talk to the browser. This request needed one database read. |
| 7 | pick-b | 1 | entry | `balancer`, `serverB` | Ten seconds later, server B | Visitor 2 opens the same page. This load balancer takes turns, so it picks server B now. B has never handled a request for this product. The entry in the cache has 50 seconds left. Does B have to read the database? |
| 8 | hit | 3 | overview | `serverB`, `cache.entry`, `database.reads` | A hit through another server | B asks the shared cache and gets 1000. This is a hit, although A stored the entry, because both servers use the same cache. B answers without the database. The counter still shows 1. The hit saved the second trip, to the database. The cache is as many steps away as the database. |
| 9 | price-change | 11 | overview | `database.price`, `cache.entry` | The cache does not notice the change | The shop changes the price to 900 with `PUT /products/42`. Server A writes 900 to the database. Nothing tells the cache about it, so the entry still says 1000, for 40 more seconds. A request at this moment would get the old price. |
| 10 | delete | 12 | overview | `serverA`, `cache` | Server A deletes the old copy | The next line of the code deletes the entry from the cache. Now no copy with the old price is left. Then A confirms the change to the shop. A does not store 900 in the cache. The next read will do that. |
| 11 | refill | 7 | overview | `serverB`, `cache.entry`, `database.price`, `database.reads` | The next read fills the cache again | Visitor 1 opens the page again, and this time B gets the request. B finds nothing in the cache, reads 900 from the database, stores it and answers. That is the second database read, for three page views. So not every request reaches the database. |

11 beats. The miss is beats 2 to 6, the hit is 7 and 8, the change is 9 and 10, and beat 11 closes the circle.

### Full snapshots

`old` is derived: the price in the cache differs from the price in the database. "Waiting" lists the tiers that still owe an answer.

| # | Time | Client | Running | Cache | Database | Reads | Waiting |
|---|---|---|---|---|---|---|---|
| 1 | 0 s | no request yet | – | empty | 1000 | 0 | – |
| 2 | 0 s | visitor 1: waits | server A: `getProduct` | empty | 1000 | 0 | client, load balancer, server A |
| 3 | 0 s | visitor 1: waits | server A: `getProduct` | empty | 1000 | 0 | client, load balancer, server A |
| 4 | 0 s | visitor 1: waits | server A: `getProduct` | empty | 1000 | 1 | client, load balancer, server A |
| 5 | 0 s | visitor 1: waits | server A: `getProduct` | 1000, 60 s left | 1000 | 1 | client, load balancer, server A |
| 6 | 0 s | visitor 1: sees 1000 | – | 1000, 60 s left | 1000 | 1 | – |
| 7 | 10 s | visitor 2: waits | server B: `getProduct` | 1000, 50 s left | 1000 | 1 | client, load balancer, server B |
| 8 | 10 s | visitor 2: sees 1000 | – | 1000, 50 s left | 1000 | 1 | – |
| 9 | 20 s | the shop: waits | server A: `changePrice` | 1000, 40 s left, old | 900 | 1 | client, load balancer, server A |
| 10 | 20 s | the shop: change confirmed | – | empty | 900 | 1 | – |
| 11 | 25 s | visitor 1: sees 900 | – | 900, 60 s left | 900 | 2 | – |

The entry of beats 5 to 9 was stored at 0 s, the entry of beat 11 at 25 s. Both have a `ttl` of 60.

### The hops

| # | Hops |
|---|---|
| 1 | – |
| 2 | 1. client → load balancer: `GET /products/42`<br>2. load balancer → server A: `GET /products/42` |
| 3 | 1. server A → cache: `get product:42`<br>2. cache → server A: `nothing` |
| 4 | 1. server A → database: `read product`<br>2. database → server A: `1000` |
| 5 | 1. server A → cache: `store 1000, 60 s` |
| 6 | 1. server A → load balancer: `200, price 1000`<br>2. load balancer → client: `200, price 1000` |
| 7 | 1. client → load balancer: `GET /products/42`<br>2. load balancer → server B: `GET /products/42` |
| 8 | 1. server B → cache: `get product:42`<br>2. cache → server B: `1000`<br>3. server B → load balancer: `200, price 1000`<br>4. load balancer → client: `200, price 1000` |
| 9 | 1. client → load balancer: `PUT /products/42: 900`<br>2. load balancer → server A: `PUT /products/42: 900`<br>3. server A → database: `set price 900` |
| 10 | 1. server A → cache: `delete product:42`<br>2. server A → load balancer: `204, done`<br>3. load balancer → client: `204, done` |
| 11 | 1. client → load balancer: `GET /products/42`<br>2. load balancer → server B: `GET /products/42`<br>3. server B → cache: `get product:42`<br>4. cache → server B: `nothing`<br>5. server B → database: `read product`<br>6. database → server B: `900`<br>7. server B → cache: `store 900, 60 s`<br>8. server B → load balancer: `200, price 900`<br>9. load balancer → client: `200, price 900` |

### How beats with several hops are drawn

Beats 2 to 4 and 6 to 11 have more than one hop. The rule is the same for all of them:

- **All hops of the beat are visible at once**, each with its number, its direction and its text. The boxes show the state after the last one. So the beat can be read as a still picture, and stepping back works.
- **Hops on the same link share one label**, one line per hop, in order. Beat 11 has nine hops on four links: client 1 and 9, server 2 and 8, cache 3, 4 and 7, database 5 and 6.
- **With motion on**, the lines appear in the order of their numbers, within 2 seconds in total, also on beat 11. The next beat can start at any time. A box changes when the hop that changes it appears: on beat 11, the counter with hop 5 and the cache with hop 7.
- **With reduced motion**, everything shows at once.
- The hops of earlier beats go. A link whose request still waits for its answer stays thick, without a label. That is what `waiting` is for.

| Beat | What the eye should follow |
|---|---|
| 6 | Two answers up the same links that beat 2 went down |
| 8 | Hops 1 and 2 at the cache, then 3 and 4 back to the client. The link to the database stays thin |
| 10 | Hop 1 empties the cache. Hops 2 and 3 carry the confirmation |
| 11 | The whole round of beats 2 to 6 again, in one picture |

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#4 `database-read`** | "The cache stands in front of the database and asks it" | `hopsBetween(STORY_BEATS, 'cache', 'database')` is empty on all beats. Every hop to the database starts at a server |
| **#8 `hit`** | "A hit needs the same server", or "every request passes every tier" | `storedBy(STORY_BEATS, 7)` is `serverA`, and the server that gets the entry on beat 8 is `serverB`. No hop of beat 8 touches the database, and `reads` stays 1 |
| **#9 `price-change`** | "When the database changes, the cache changes too" | `isOld(beat)` is true: `cache[0].price` is 1000 and `database.price` is 900 |

Helpers, all pure:

- `secondsLeft(beat, entry)`: `storedAt + ttl - time`.
- `isOld(beat)`: the cache has an entry, and its price differs from the database.
- `depthOf(tier)`: the client is 0, the load balancer 1, a server 2, the cache and the database 3. Both views use it.
- `linksOf(beat)`: the hops, grouped by link, with their numbers. `hopsBetween(beats, a, b)`, `storedBy(beats, index)`.
- `tierText(beat, tier)`: the lines in a box. `isFocused(beat, key)`.

## What the beat model's tests must prove

Besides the usual checks (11 beats, unique ids, valid lines, existing focus keys, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The code itself.** The test runs `STORY_CODE` with a small cache, a small database and a clock, and sends the four requests to A, B, A and B. Every beat's `cache`, `database`, `reads` and store hops equal what the code did.
3. **`line` is 0 only on beat 1.** Otherwise it is in `getProduct` (1 to 7) on a GET and in `changePrice` (10 to 12) on the PUT.
4. **Hops are a real walk.** Each hop joins two tiers whose `depthOf` differs by 1. A request goes one deeper, an answer comes one back. A request that starts at a tier needs the request to have reached it.
5. **`waiting` follows from the hops** of all beats so far. It is empty on beats 1, 6, 8, 10 and 11.
6. **The counter** equals the number of hops with `op: 'read'` so far: 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2.
7. **A hit is as deep as a miss.** The largest `depthOf` on beat 8 is 3, the same as on beats 3 and 4. What differs is the number of hops below the servers.
8. **The order of the change.** The price in the database changes on beat 9, and the entry goes on beat 10, not before.
9. **Captions:** every number in a caption equals what the snapshot or `secondsLeft` gives.

## The 2D view on desktop and on a phone

A new view, `DoesEveryRequestReachTheDatabase2D.tsx`, with its positions in `doesEveryRequestReachTheDatabaseGeometry.ts`. Both layouts are the same picture with other widths: four rows, the client at the top, the cache and the database side by side at the bottom.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 362 | 410 × 362 |
| Margin | 6 | 4 |
| Client, y 6 to 46 | x 195 to 395 | x 110 to 300 |
| Load balancer, y 102 to 128 | x 6 to 584 | x 4 to 406 |
| Server A, y 184 to 224 | x 6 to 289 | x 4 to 199 |
| Server B, y 184 to 224 | x 301 to 584 | x 211 to 406 |
| Shared cache, y 300 to 356 | under server A | under server A |
| Database, y 300 to 356 | under server B | under server B |
| Link client to load balancer | x 295 | x 205 |
| Links load balancer to A, to B | x 147, x 443 | x 100, x 310 |
| Links A to cache, B to database | x 110, x 480 | x 80, x 330 |
| Links A to database, B to cache | between x 235 and x 355 | between x 165 and x 245 |

What the boxes and one label say, for example on beat 9:

```text
time: 20 s        client: the shop
                  waits

server A          runs changePrice
shared cache      product:42 (old)
                  1000, 40 s left
database          product 42: 900
                  reads so far: 1

3 ↓ set price 900
```

- **Text** is 12 units, nothing smaller, in the code font. The fullest line uses 70% of its box.
- **Links**: all seven are always there as thin grey lines. The two diagonal ones cross. No beat uses both.
- **A link with a hop** is thick, with an arrowhead at each end where a hop arrives. Its label stands on the middle of the line, on an opaque plate: the number, `↓` for a request or `↑` for an answer, and the text. On beat 11, the phone's label for the cache moves 23 units to the left, so that it doesn't touch the one for the database.
- **The time** stands at the top left, for example `time: 10 s`. The counter `reads so far` stands in the database's box and is bold when it changes.
- **`old`** stands behind the key, with a red outline around the entry. So the state shows in a word and not only in a colour.

**Checked by script** (`lay2d.mjs`), with the hops of the real run, 11 drawings per layout: no box or label overlaps another, every text fits, nothing leaves the drawing, and no used link runs behind the label of another link. Thin unused links do run behind labels.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. The drawing is at most 640px wide and stands in the middle, so that drawing, controls and caption stay close together. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing | Code |
|---|---|---|---|---|
| 360 | phone | 10.0px | 342 × 302px | below the drawing |
| 375 | phone | 10.4px | 357 × 315px | below the drawing |
| 390 | phone | 10.9px | 372 × 328px | below the drawing |
| 640 | desktop | 10.0px | 492 × 302px | below the drawing |
| 768 | desktop | 12.6px | 620 × 380px | below the drawing |
| 1023 | desktop | 13.0px | 640 × 393px | below the drawing |
| 1024 | desktop | 12.3px | 604 × 371px | below the drawing |
| 1280 | desktop | 13.0px | 640 × 393px | below the drawing |
| 1440 | desktop | 13.0px | 640 × 393px | below the drawing |
| 1535 | desktop | 13.0px | 640 × 393px | below the drawing |
| 1536 | desktop | 12.3px | 606 × 372px | beside the drawing |
| 1920 | desktop | 12.3px | 606 × 372px | beside the drawing |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `BackendPage.tsx`, and the story's own padding and border.

**The code beside the drawing.** The longest line needs about 482px, with its line number and padding. `STORY_SPLIT` gives the code 38% of the section, 420px at most. The end of line 6, `{ ttl: 60 }`, would be cut off. So this story uses its own two classes from 1536px up: 45% for the code and 55% for the drawing. That is 498px and 608px. Below 1536px, there is no room for both: at 1280px, the code would get 382px and the drawing's labels 9.5px. There, the order is drawing, controls, caption, code. See approved decision 3.

Requirements:

1. 12-unit labels are at least 10px at every width in the table.
2. The `viewBox` is the same on all 11 beats.
3. On a phone, the whole drawing shows without scrolling inside it, and the page doesn't scroll sideways. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`. The code scrolls sideways in its own panel there.
4. From 640px up, the code shows without scrolling. At 640px, by calculation, 12px are left.
5. Motion follows `useReducedMotion`.
6. The drawing has `role="img"` and a label with the beat's title, the hops in order, the price in the cache with its seconds left, the price in the database and the number of reads.
7. Text keeps a contrast of at least 4.5:1, also in boxes that are not in focus.

**Not measured:** text widths in a browser, and whether the drawing and its caption fit on one phone screen.

### Colours

The Backend module is `slate`, `zinc` and `stone` (`src/utils/theme.ts`). Each colour has one role, the same in 2D and 3D:

| Role | Colour |
|---|---|
| Boxes, unused links, names | slate: fill `#f8fafc`, border `#cbd5e1`, text `#1e293b`, second line `#475569` |
| A request, going deeper | indigo `#4338ca` |
| An answer, coming back | green `#047857` |
| In focus | amber `#f59e0b`, as in the 3D kit and the code panel, only as an outline or a pad |
| An old price in the cache | red `#be123c` |

Contrast of the text colours on their backgrounds, computed: 14.0, 7.2, 7.9, 5.5 and 6.0 (red). The play button and the beat strip use slate through the `accent` prop that #354 adds. This story adds the entry `slate` there, written out whole: `bg-slate-700 text-white hover:bg-slate-800`, `bg-slate-700`, `bg-slate-500`.

## The 3D view

Built after the 2D view, as `DoesEveryRequestReachTheDatabase3D.tsx` with its positions in a three-free file, `doesEveryRequestReachTheDatabaseLayout.ts`. It renders the same `StoryBeat`.

**Why depth carries meaning.** The tiers stand one behind another, and the distance between two rows is always the same. So how far back a message goes is the number of steps it has gone. The cache and the database stand in the same row, the last one. The learner can see that neither is in front of the other.

**A hit is not a shorter trip in depth.** On beat 8, the request goes back to the last row, exactly as far as on beat 4. The difference is that there is only one trip to that row for the answer, not a second one to the database. The view must not suggest that a hit turns around earlier.

**Positions**, in world units (x to the right, y up, z to the viewer). All blocks stand on the floor, y = 0:

| Tier | Centre x | Centre z | Size (x × y × z) |
|---|---|---|---|
| Client | 0 | 4.8 | 2.6 × 0.5 × 0.8 |
| Load balancer | 0 | 1.6 | 6.0 × 0.3 × 0.8 |
| Server A, server B | -1.6, 1.6 | -1.6 | 2.8 × 0.5 × 0.8 |
| Shared cache, database | -1.6, 1.6 | -4.8 | 2.8 × 0.8 × 0.8 |

**Links** run at y = 0.15, from the back face of one block to the front face of the next. Their x: client 0. To the servers ±1.6. A to the cache -1.9. B to the database 2.1. The two diagonal ones run between -0.55 and 0.55.

**Camera.** The isometric preset uses the direction `[1.2, 10, 10]`, through the `directions` prop of `StoryCamera`. With the kit's default, `[2.5, 10, 11]`, labels overlapped in the check below. Padding of every shot: 18px left and right, 52px at the top, 44px at the bottom. The camera adds 44px on the right for the toolbar.

| Shot | Boxes to frame | Zoom at 342 × 420 | Zoom at 604 × 500 |
|---|---|---|---|
| overview | all six blocks | 38 | 49 |
| entry | client, load balancer, both servers | 41 | 70 |
| stores | both servers, cache, database | 41 | 81 |

**Labels** are DOM elements on the kit's `Label`, 11px in the code font, with 13px per line:

- **Each tier** has one label on its top face, with the same lines as its box in 2D. The database's label leaves out the counter.
- **Each used link** has one label in the middle of the free space between its two rows, with the same texts as in 2D. A label that would leave the frame or touch its neighbour moves sideways, and still covers its link.
- **The arrows turn round.** In 3D, the client is in front, so deeper is up on the screen. A request has `↑` there and an answer `↓`. In 2D it is the other way round. Both views take the direction from `kind`.
- **Counter and time** are one DOM line at the top left of the viewer: `database reads: 1 · time: 10 s`.
- On the `entry` and `stores` shots, only the labels of the tiers in the shot show.

Beat 11 has the most: 10 labels, 6 for tiers and 4 for links.

**Checked by script** (`lay3d.mjs`), with the site's own `frameShot`, all 11 beats, in viewers of 342, 357 and 372 × 420 (a phone), and 492, 597, 604, 606, 860 and 1115 × 500. No label overlaps another label, the counter, the toolbar's 44px or the hint at the bottom. No label leaves the frame. No used link runs behind the label of another tier. Above and below each link's label, at least 10px of the link stay free on a phone (beat 11) and 22px on a desktop. **Not checked:** the look, the solids, thin unused links behind labels, the front and top presets, and real text widths. The script takes 6.75px per character.

**Motion.** The hops appear in order, as in 2D. The amber pad marks the tiers in focus. With reduced motion, camera, hops and boxes change at once.

**On a phone**, 3D shows the same scene and labels in a viewer 420px high. No label is dropped. 2D stays the default there too.

**From the shared kit** (`src/shared/viz3d`): `StoryCamera`, `LabelFramer`, `frameShot`, `boundsOf`, `Label`, `RegionLabel`, `useLabelHost` and `damp`. From `commitgraph/`: `GraphCanvas`, `Arrow`, `FocusPad` and `CardSlab`. `CardSlab` is a plain block with a size and a colour, so it can be a tier. Each link has at most two arrows, one per direction, 0.28 apart. `CommitBlock`, `CommitName` and the commit colours are about Git and aren't used. `StackHeapView3D` and `EventLoopView3D` don't fit.

**Loading**: `React.lazy`, only when the learner chooses 3D. three.js never reaches the entry bundle, and `manualChunks` gets no rule for it. The section uses `useViewChoice`, `ViewToggle`, `Viewer3DToolbar`, `View3DBoundary` and `useStoryViewer`, as the Event Loop story does. While 3D loads or if it fails, the 2D view shows. Without WebGL, the 3D button is disabled. Switching keeps the beat.

## Files

| File | What happens |
|---|---|
| `src/features/backend/utils/doesEveryRequestReachTheDatabaseStory.ts` and its test | New: the beat model |
| `src/features/backend/components/visualizations/2d/DoesEveryRequestReachTheDatabase2D.tsx` | New: the 2D view |
| `src/features/backend/components/visualizations/2d/doesEveryRequestReachTheDatabaseGeometry.ts` and its test | New: the positions of both 2D layouts |
| `src/features/backend/components/visualizations/3d/DoesEveryRequestReachTheDatabase3D.tsx` and its test | New: the 3D view |
| `src/features/backend/components/visualizations/3d/doesEveryRequestReachTheDatabaseLayout.ts` and its test | New: positions and shots, without three.js |
| `src/features/backend/components/sections/DoesEveryRequestReachTheDatabaseStory.tsx` and its test | New: the section shell |
| `src/shared/components/viz/StoryControls.tsx` | The accent `slate`, one entry |
| `S/RequestLifecycle.tsx`, `S/Visualization.tsx` | Changed, see "What changes on the page" |
| `src/features/backend/components/visualizations/2d/RequestJourney2D.tsx` | Deleted (391 lines) |
| `quiz-banks/backend.quiz.json` | q36 and q37 new, q35 reworded |
| `docs/3D-Visualization-Standard.md` | One new row in "Shipped 3D views", in the 3D pull request |

**Reused as they are:** `StoryCodePanel`, `useStoryPlayback`, `useStoryViewer`, `useViewChoice`, `usePhoneScreen`, `useReducedMotion`, `ViewToggle`, `View3DBoundary`, `Viewer3DToolbar`, `ViewerHints`, and `STORY_PHONE_BLEED`. `StoryCaption` from #354 draws the code in the captions.

**Read, but not a fit:** `ScenarioShell`, `ScenarioPanels` and `useScenarioPlayback` from #354 are for scenarios with a cast and choices. `STORY_SPLIT` is too narrow for this code. `TryInPlaygroundLink` isn't used, see "Deliberately left out". The optional full-width place in `SectionLayout.tsx` isn't needed: the Request Lifecycle page doesn't use `SectionLayout` and already has the full width.

### Order of the pull requests

| Pull request | Shares with this story | Order |
|---|---|---|
| #357 (Auth corrections) | Line 60 of `RequestLifecycle.tsx`, next to line 61 | Before the Backend corrections |
| #353 (Database corrections) | Another line of `DatabaseTheory.tsx`, 302 | Any order |
| The Backend corrections | `RequestLifecycle.tsx`, `Introduction.tsx`, the quiz bank, the report | Before the story |
| #354 (`refactor/scenario-shell`) | `StoryCaption.tsx` and the `accent` prop | Before the story |
| The Frozen Page scenario (`feat/frozen-page-scenario`) | Makes `activeLine` in `StoryCodePanel` optional | Any order. `line: 0` works with both |

Then the story: beat model, 2D view with the page changes and the quiz, 3D view.

## What changes on the page

**`S/RequestLifecycle.tsx`:**

- **The story stands below the six steps**, where the "Latency Budget" card was, and above "Key Takeaways". It takes the full width. See approved decision 1.
- The story's heading is its title. The intro: "Two servers share one cache and one database. Watch which requests need the database, and what happens to the copy in the cache when the price changes."
- Below the story, the takeaway, then this text:
  - "A hit is not a shorter way into the system. The cache and the database are both one step behind the servers. What a hit saves is the second trip, to the database."
  - "Here, the load balancer takes turns. That is a common default, for example in nginx and in AWS's Application Load Balancer, but not a rule. Other settings are possible."
  - "If the app forgets to delete the entry, readers get the old price until the entry expires. Here, that is up to 60 seconds after it was stored."
  - "Even with the delete, a slow reader can put the old price back for a short time: it reads 1000 before the change and stores it after the delete. Then the old price stays until that entry expires."
  - "The app could also overwrite the entry with the new price, but when two changes overlap, the older price can end up in the cache."
  - "Letting the entry expire, without a delete, is enough where an old price does no harm for a while."
  - "This way of using a cache is called cache-aside. Some caching systems offer read-through instead: there, the app gets its data through the cache."

**`S/Visualization.tsx`:**

| Line | Current text | New text |
|---|---|---|
| 3 | `import { Eye, Layers, Zap, Globe, ArrowRight } from 'lucide-react';` | `import { Eye, Layers, Zap, Globe } from 'lucide-react';` |
| 5 | `const RequestJourney2D = React.lazy(() => import('../visualizations/2d/RequestJourney2D'));` | Remove |
| 13 | `{ key: 'request', label: 'Request Lifecycle', icon: ArrowRight },` | Remove |
| 28 | `useState<VizTab>('request');` | `useState<VizTab>('circuit');` |
| 68 | `{active === 'request' && <RequestJourney2D />}` | Remove |

**Not changed:** `Sidebar.tsx`, `moduleNavigation.ts` and the section labels. `Request Lifecycle` stays a section.

**Tests:** the section test holds the label sizes above, the phone `viewBox` below `sm`, the order of drawing, caption and code on a phone, the text under the code, and that no line is marked on beat 1. It also checks that switching to a mocked 3D view keeps the beat, and that 2D shows without WebGL. A page test checks the takeaway, the seven sentences and that the six steps still work. A test of the Visualization page checks that it has three tabs and opens with "Circuit Breaker".

## Checked: does anything else become wrong or break?

- **Imports.** Only `S/Visualization.tsx` imports `RequestJourney2D`.
- **Tests.** `BackendPage.test.tsx` covers only the missing quiz bank. No test names the tool or its tab.
- **Links.** No link opens the tab, because the tabs have no address of their own.
- **Quiz.** Only q35 describes the tool. It also refers to `Visualization`, which would lead to a page without that step, see "Quiz". q30 to q32 test DNS, TLS, the gateway and the queue. The six steps still cover them. q33 agrees with the story.
- **`S/Introduction.tsx`**, line 22, says "6+" interactive visualizations. That stays true: three tabs, the story, the six steps, the CAP triangle, the circuit breaker simulation and the three pillars make 8.
- **What learners lose** with the tool: the step "Database Write", with the insert in a transaction. Database Theory explains atomicity, and q35 still tests it.
- **Agreement with other pages.** `ScalingStrategies.tsx`, lines 302 to 304, describes cache-aside as the story does. So does DevOps › Cloud Architecture, line 112. The word "Cache Invalidation Strategies" above it is #282's subject.
- **Home.** `src/pages/Home.tsx` says "103+" visualizations in line 247 and "96+" in lines 319, 343 and 376. One tool goes and one story comes, so the total stays.
- **The images in the report.** Corrections 7 and 13 remove `![][image5]` and `![][image7]`, which show "1,000" and "100ms". Their definitions at the end of the report are then unused and can go too.

## Deliberately left out

- **How servers and caches handle more load, and when to add servers.** That is #282.
- **Two changes at the same moment, and isolation levels.** That is #276. Here, one sentence below the story names overlapping changes.
- **A server or the cache that fails**, retries, and health checks.
- **Many misses at once.** Ten requests at the same moment on an empty cache gave ten database reads in the research. It is a question of load, so it fits #282.
- **A cache inside each server.** Then the second request would need a second database read (Run). The quiz explanation of q36 mentions it.
- **The browser's own cache and a CDN.** They can answer before the load balancer. The story starts with a request that reaches it.
- **Forwarded addresses, sticky sessions, and one connection shared by several visitors.**
- **All durations.** No source was found for any that would fit here.
- **A Playground link.** The code needs a cache and a database, and the Playground has neither.

## Claim sources

"Run" is a run listed under "Checked on 2026-12-28". All documents were read on 2026-12-28.

| Beat | Claim | Source |
|---|---|---|
| 1, 2 | The browser talks to the load balancer only, over a connection of its own | [RFC 9110], §3.7: a gateway "acts as an origin server for the outbound connection" and forwards requests "to another server or servers". [HAProxy]: "two independent connections". Run |
| 2, 7 | Taking turns picks A, then B | [nginx]: without a setting, "it defaults to round-robin". [AWS routing]: "The default routing algorithm is round robin". Run |
| 3 | A missing key gives nothing | [Redis GET]: "If the key does not exist, nil is returned". Run |
| 3, 4, 5 | The application asks the cache, then the database, and then stores the value | [AWS lazy loading]: "your application requests the data from your data store", "Your application next writes the data received from the store to the cache". [Facebook], figure 1. [Azure] |
| 5 | An entry gets a time limit when it is stored, and counts as missing after it | [Redis SET], `EX`. [AWS lazy loading]: an expired key "is treated as though the key is not found". Run |
| 6 | The answer goes back the same way | [RFC 9110], §3.7, figure 2. Run |
| 8 | A shared entry is a hit for the other server | [Azure], "Local caching": a local cache is private to one instance, a shared one isn't. Run |
| 8 | A hit needs no database read | [AWS lazy loading]. Run |
| 9 | The cache doesn't notice a change in the database | [Azure], "Consistency": the change "doesn't appear in the cache until the item loads again". Run |
| 9 | A request at that moment gets the old price | Run: a read between lines 11 and 12 |
| 9, 10 | First the database, then the delete | [Azure]: "Update the data store before removing the item from the cache". [Facebook], §2 |
| 10 | The app deletes instead of storing the new price | [Facebook], §2: "because deletes are idempotent" |
| 11 | The next read fills the cache again | [Azure]: "When the item is needed again". Run |
| Page | Other ways of choosing a server | [nginx]: least-connected, ip-hash |
| Page | A forgotten delete: the old price until the entry expires | [AWS lazy loading], "Stale data". Run |
| Page | A slow reader can put the old price back | [Facebook], §3.2.1, "stale set". Run, and run 8 of the research |
| Page | Overlapping overwrites can leave the older price | [Facebook], §3.2.1: "concurrent updates to memcache get reordered". Run |
| Page | Read-through | [Azure]: some systems "provide read-through", where "an application retrieves data by referencing the cache" |
| Drawing | 200 for the GET, 204 for a change without content | [RFC 9110], §15.3.1 and §15.3.5 |

[Azure]: https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside
[AWS lazy loading]: https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html
[AWS routing]: https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html
[Facebook]: https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala
[HAProxy]: https://docs.haproxy.org/3.0/intro.html
[nginx]: https://nginx.org/en/docs/http/load_balancing.html
[Redis GET]: https://redis.io/docs/latest/commands/get/
[Redis SET]: https://redis.io/docs/latest/commands/set/
[Redis Cluster]: https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
[RFC 9110]: https://www.rfc-editor.org/rfc/rfc9110.html
[RFC 8446]: https://www.rfc-editor.org/rfc/rfc8446.html
[RFC 9000]: https://www.rfc-editor.org/rfc/rfc9000.html
[Brewer]: https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/
[MDN]: https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events

## Quiz

Two questions for `quiz-banks/backend.quiz.json`. The bank has 35 questions and ends at `backend-q35`. Both are single-choice and reference `Request Lifecycle`, an exact label in `moduleNavigation.ts`. They use none of the story's names and numbers, except the 60 and 10 seconds of q36, which the owner set.

**backend-q36** (`intermediate`)

- Scenario: "Two servers share one cache. Server A looked up the opening hours of a library in the database and stored the result in the cache for 60 seconds. Ten seconds later, the same request reaches server B. Nothing has changed in between."
- Prompt: "How many more database reads does this request need?"
- Options:
  1. "One, because server B has not handled this request before"
  2. "One, because the cache compares its entry with the database"
  3. **"None, because server B finds the entry in the shared cache"** (correct, index 2)
  4. "None, because the load balancer kept the answer of server A"
- Explanation: "The entry is in the shared cache, not in server A. It is still valid for 50 seconds, so server B gets it and does not ask the database. It does not matter which server stored it. If each server had a cache of its own, server B would need a database read."
- Tags: `caching`, `cache-aside`, `shared-cache`, `load-balancing`
- Run, 500 times, with the story's code: 1 read before, 1 read after, by servers A and B. With a cache in each server: 2 reads.

**backend-q37** (`intermediate`)

- Scenario: "A travel site keeps the departure time of each train in a cache for five minutes. The code asks the cache first and the database only after a miss. Now a departure time is changed in the database, and the code does nothing with the cached entry."
- Prompt: "What can a traveller see right after the change?"
- Options:
  1. "Only the new time, because the database updates the cache"
  2. **"The old time, until the entry expires or is deleted"** (correct, index 1)
  3. "An error, because the two times differ"
  4. "Only the new time, because every hit is compared with the database"
- Explanation: "The cached entry is a copy. The database does not know about it, and a hit is answered without asking the database. So readers can get the old time until the entry expires. If the code deletes the entry after the change, the next read gets the new time from the database."
- Tags: `caching`, `stale-data`, `cache-invalidation`, `ttl`
- Run, 500 times, the story's code without line 12, with 60 seconds: the old value right after the change and at 59 seconds, the new one at 60.

**backend-q35, reworded**

- Current scenario (line 605): `In the Request Lifecycle visualization the \"Buy Now\" request reaches the Database Write step, where the order row is inserted inside a transaction. Suppose one of the table's constraints fails during that insert.`
- New scenario: "An online shop saves each order by inserting one row inside a transaction. For one order, one of the table's constraints fails during that insert."
- Prompt, options, correct answer and explanation stay.
- `references` change from `["Visualization", "Database Theory"]` to `["Database Theory"]`, because the step on the Visualization page is gone. The tag `request-journey`, the tool's name, goes.
- Run, 500 times in SQLite: the constraint fails, and after the rollback the table has no row.

The three changes come with the story, not with the corrections. Until then, q35 is right.

## UNSOURCED

- Until the corrections pull request adds the proposed text, beats 3 to 5 and 8 to 11 are outside the report. They rest on the runs and the documents above.
- **Real products.** Nothing was run with nginx, AWS, Redis or PostgreSQL. What the text says about them comes from their documentation.
- **How often** a slow reader or overlapping changes leave an old price. The runs only show that it can happen.
- **"300" to "500" milliseconds** in line 280 of the report, and "less than half a second" in its step 5. No primary source was found. The pages no longer use a number, and the approved corrections leave these two lines as they are.
- How common the wrong ideas under "Aha beats" are. They aren't measured.
- Whether learners read `↑` in 3D and `↓` in 2D as the same thing. It should be looked at in the 3D pull request.

## Approved decisions

The owner approved these with the spec on 2026-12-29:

1. **The story stands below the six steps, where the "Latency Budget" card was.** The hero ends with "Let's follow it step by step", which leads into the six steps. They name the tiers, and the story then looks closely at three of them.
2. **The corrections pull request also takes the eight rows found while writing this spec**: the durations that stay when the card goes, the "<200ms" on the Introduction page, one sentence of q32, and the same two CAP mistakes on a Database page. Otherwise, the page keeps times that nobody can source.
3. **The code stands beside the drawing only on pages from 1536px, and below it on smaller ones.** Beside the code at 1280px, the drawing's labels would shrink to 9.5px, and the longest line of code would be cut off.
