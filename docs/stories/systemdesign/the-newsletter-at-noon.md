# The newsletter at noon

- Module: systemdesign › Visualization (gallery), scenario id `the-newsletter-at-noon`
- Workflow: a newsletter brings four times the usual traffic, and half of all requests fail. A second app server does not help. You find out which machine is full, choose a fix before the next newsletter, and see what it does and where it is weak.
- Invisible effects it reveals: requests wait in a row in front of the machine that is full; an app server can be almost idle while the visitors get errors; a fix moves the weak place to another machine.
- Concepts touched: Scaling Strategies
- Sources: `docs/RESEARCH/System Design_ History, Types, Benefits.md` › "Scaling Strategies and Resource Management" (lines 84 to 90). The report does not mention waiting requests, how to find the bottleneck, a restart, a hit rate or an empty cache, see "Prerequisites". Primary documentation and simulations supply the rest, see "Claim sources".
- Quiz ids it supports: systemdesign-q17 (scale the part that is the bottleneck), q11 and q28 (caches), plus two new questions, `systemdesign-q32` and `systemdesign-q33`
- Status: approved by the owner on 2026-12-29
- Ticket: #282

## Decided by the owner

1. **A second server changes nothing.** After the spike, the team picks a fix for Thursday's newsletter. There is one choice point.
2. **Each path shows its weak place**: a beat where the database (first path) or the cache (second path) is away for a minute.
3. **The drawing** shows every machine in a fixed place: visitors, load balancer, app servers A and B, then cache and database side by side, as in the story for #281. It shows how busy the machines are, the database's cores (2 or 8) and which of them work, the waiting requests as a row in front of the database with one block for every 10, and this second's numbers, always in the same place. Earlier numbers stay readable in the transcript. No charts.
4. **2D and 3D**, 2D opens first. In 3D, depth is the number of steps a request has gone, as in #281. Height is the cores of a machine. Width is machines side by side.
5. **It replaces `ScalingVisualization2D`** on Scaling Strategies. A link to the scenario takes its place, and the "Interactive Scaling Demo" button leads there too. The scenario stands on System Design › Visualization, with a scenario gallery. The text on sharding and read replicas stays. One sentence on autoscaling is new.
6. **Two quiz questions**, q32 on finding the bottleneck and q33 on how much a cache takes off.
7. **One System Design corrections pull request comes first**, with the 21 corrections that remain when the tool goes. With this spec, the owner added one more, see approved decision 2.

The owner also approved the outline: the 19 beats below.

**The takeaway** (approved with this spec): "First find out which machine is full. More app servers do not help if every request waits for the same database. Then give the database more cores, or send it fewer queries. Both work, and each has its own weak place."

### Departures

- **Several entries on one beat.** The scenario rules give a beat one `command` and one `output`. Here a beat has a list, `entries`, as in the approved specs for #272, #276 and #280. The shared shell already accepts that.
- **The load balancer and the cache show what they do, not how busy they are**: "in turn", "80 of 100 found". The example gives them no limit, so a percentage would be invented. The app servers and the database show a percentage. See approved decision 1.
- **On the first path, the load balancer goes too**, together with app server B. With one app server it has nothing to share out. Then the database is the only difference from Monday, so the two days can be compared.

### Numbers in the outline that are now exact

| Outline | Here | Why |
|---|---|---|
| About 200 wait after four seconds | Exactly 200 | The simulations of the research and the architect give each app server 10 database connections. They count 192 waiting for a connection, and 8 more wait inside the database. Here, all of them stand in one row |
| Beat 2: the first second | The second second | In the very first second only 49 answers are ready, because the first query needs 40 ms. In the next one it is exactly 50, and 100 are waiting |
| 32 queries in the first second | 32 | 20 for other products, 10 for the newsletter's products, and 2 of those are requested again before they are stored. The research counted 30, with another order of the products |
| "The cache is empty" on Thursday | "10 products that are not in the cache yet" | The code has run since Wednesday, so the cache is not empty. It has nothing for the products of this newsletter |
| About 2,900 errors | 2,906 | The caption says "about 2,900", because the exact number depends on details of the simulation (2,890 and 2,892 with 10 connections for each server) |
| All 6,000 requests fail | All 6,000 that arrive in this minute | 4 more fail that were being answered at that moment |

## The example's numbers

**All of these are assumptions**, chosen so that a learner can check them in their head. They are not measurements. The page says "in this example".

| Thing | Value | What follows |
|---|---|---|
| Ordinary traffic | 25 requests per second | One core is enough |
| Newsletter | 100 requests per second | |
| At night | 5 requests per second | |
| App server | 5 ms per request, one after another | At most 200 requests per second each |
| Database query | 40 ms on one core. Every request needs one query | 25 queries per second for each core: 50 with 2 cores, 200 with 8 |
| Longest wait | 2 seconds, then the app answers with an error | With 100 new requests per second, 200 wait |
| Popular products | 4 of 5 requests are for one of 10 products | A hit rate of 80%. **It is neither typical nor measured** |
| Cache | 1 ms to ask, 1 ms to store. A result stays for 60 seconds | A hit takes 6 ms, a miss 47 ms |

An answer without waiting takes 5 + 40 = 45 ms.

## Prerequisites

The corrections pull request (decision 7) is merged before the scenario is built. Lines and texts were checked against `origin/main` at 41308fb. `S/` is `src/features/systemdesign/components/sections/`, "Report" is the research report named above. Text in the code font is exact. Where a text goes over several lines in the file, the first line is given. The numbers are those of the research for this ticket. Numbers 1 to 8 are inside the old tool or belong to it, so they need no correction.

**Text that this scenario would contradict:**

| No. | Where | Line | Current text | New text | Source |
|---|---|---|---|---|---|
| 9 | `S/ScalingStrategies.tsx` | 88 | `No application changes required` | `Often no application changes, if the program can use the extra cores` | [Node.js cluster], [Node.js event loop] |
| 10 | `S/ScalingStrategies.tsx` | 92 | `Hardware limits and single points of failure` | `Still one machine with a largest size; changing the size often needs a restart` | [EC2 resize], [RDS settings], [Azure autoscaling] |
| 11 | `S/ScalingStrategies.tsx` | 109 | `Add more servers/instances to distribute load` | `Add more servers to share the load. This helps only if the servers are the bottleneck` | [Azure autoscaling] |
| 18 | Report | 88 | `For large-scale applications, horizontal scaling is nearly always preferred for resilience and capacity growth.` | `Horizontal scaling adds resilience and capacity, but only where the added servers are the bottleneck. Vertical scaling is simpler and is the better choice while a larger machine is enough.` | [Azure autoscaling]; Run. The last sentence is a judgement |
| 28 | `src/features/devops/components/visualizations/2d/CloudArchitectureViz.tsx` | 52 | `No single bottleneck` | `No single app server as bottleneck` | [Azure autoscaling] |

**Other mistakes on these pages:**

| No. | Where | Line | Current text | New text | Source |
|---|---|---|---|---|---|
| 12 | `S/ScalingStrategies.tsx` | 117 | `Cost-effective for large scale` | `Capacity can grow in small steps` | No source was found for the cost |
| 13 | `S/ScalingStrategies.tsx` | 298 | `Cache Invalidation Strategies` | `Caching Patterns` | [ElastiCache strategies]: these are ways to fill a cache |
| 14 | `S/ScalingStrategies.tsx` | 310 | `Data written to both cache and database simultaneously.` | `Every write to the database also updates the cache.` | [ElastiCache strategies], "Write-through" |
| 15 | `S/ScalingStrategies.tsx` | 271 | `Static content, user sessions` | `Static content` | Inferred: a browser cache is no store for sessions |
| 16 | `S/ScalingStrategies.tsx` | 370 | `Messages persist until processed` | `Messages can be kept until they are processed, depending on the queue's settings` | [RabbitMQ queues], [RabbitMQ TTL] |
| 17 | Report | 104 | `which significantly challenges horizontal scaling, as transactions are restricted to a single record at a time to maintain strict integrity.13` | `which makes horizontal scaling harder, because a transaction can cover several records that may be on different machines.13` | [PostgreSQL transactions]: a transaction "bundles multiple steps". The second half is inferred |
| 19 | Report | 76 | `Vertical (via hardware upgrade)` | `Vertical, or horizontal by running copies behind a load balancer` | [Fowler and Lewis] |
| 20 | Report | 90 | `are non-negotiable requirements for performance.1` | `are common ways to increase capacity.1` | Overstated, no source was found |
| 21 | Report | 94 | `This theorem states that any distributed data store can only guarantee two of the following three properties` | `It is about three properties of a distributed data store. During a network partition, such a store cannot be both fully consistent and fully available` | [Brewer]: "The "2 of 3" formulation was always misleading". The same wording as in #281 |
| 22 | `S/DistributedSystems.tsx` | 106 | `In a distributed system, you can only guarantee two out of three properties simultaneously.` | `During a network partition, a distributed store cannot be both fully consistent and fully available.` | [Brewer] |
| 22 | `S/DistributedSystems.tsx` | 114 | `<strong>CA:</strong> Traditional databases (ACID)` | Remove, with its row (lines 111 to 116) | [Brewer] |
| 23 | `S/CaseStudies.tsx` | 504 | `Performance Impact` | Remove the card (lines 503 to 525): 95% hit rate, 10x, 80% cost reduction, 99.9% | No source was found. It depends on the workload |
| 24 | `S/CaseStudies.tsx` | 195 | `99.5%` | Remove, with its label "Uptime SLA" (lines 194 to 197) | [Netflix]: "nearing our desired goal of four nines" |
| 25 | `S/CaseStudies.tsx` | 471 | `Static assets, user sessions` | `Static assets` | As no. 15 |
| 26 | `S/Introduction.tsx` | 174 | `Module Progress` | Remove the box (lines 172 to 193), with "5 of 6 sections completed" and the bar of 83% | `AGENTS.md`, "Progress": these values are fixed, not the learner's |
| 26 | `S/Introduction.tsx` | 200 | `completed: true,` | Remove `completed` and `current` from all six entries | As above |
| 26 | `S/Introduction.tsx` | 237 | `onClick={() => (step.completed \|\| step.current ? navigateToSection(step.name) : null)}` | `onClick={() => navigateToSection(step.name)}` | As above |
| 26 | `S/Introduction.tsx` | 240 | `className={` | One style for all: a blue circle with the number `{index + 1}` (lines 239 to 253). `CheckCircle` in line 7 is then unused and goes | As above |
| 26 | `S/Introduction.tsx` | 265 | `{step.current && <span className="ml-2 text-blue-600">(In Progress)</span>}` | Remove, with line 266 ("✓ Completed") and the three colours of the heading. It is `text-gray-800` | As above |
| 26 | `S/Introduction.tsx` | 272 | `Coming Next` | Remove the label (lines 270 to 274). "Explore →" always shows on hover | As above |
| 29 | `src/features/devops/components/sections/CloudArchitecture.tsx` | 175 | `mono: 'Vertical'` | `mono: 'Vertical or copies'` | [Fowler and Lewis] |

**No. 27, the 17 buttons that lead to the Introduction**, because their target is not a section label:

| File in `S/` | Line | Current target | Right target |
|---|---|---|---|
| `ArchitecturePatterns.tsx` | 376 | `Architecture Comparison` | Remove the button. The comparison is on the same page |
| `CaseStudies.tsx` | 820 | `Netflix Evolution` | Remove. This part is on the same page |
| `CaseStudies.tsx` | 826 | `Global CDN Strategies` | Remove, as above |
| `CaseStudies.tsx` | 832 | `Polyglot Persistence` | Remove, as above |
| `CaseStudies.tsx` | 838 | `Performance Engineering` | Remove, as above. The card "📚 Case Studies" is then empty and goes too (lines 813 to 841) |
| `CaseStudies.tsx` | 878 | `Visualization Techniques` | `Visualization` |
| `DesignPrinciples.tsx` | 527 | `Interactive Architecture Demo` | Remove. There is no such demo |
| `DistributedSystems.tsx` | 432 | `CAP Theorem Interactive` | Remove. The simulator is on the same page |
| `Introduction.tsx` | 216 | `Visualization Tools` | `Visualization` |
| `Introduction.tsx` | 228 | `Real-World Case Studies` | `Case Studies` |
| `Introduction.tsx` | 327 | `Visualization Tools` | `Visualization` |
| `ScalingStrategies.tsx` | 567 | `Interactive Scaling Demo` | The scenario's address, in the scenario's own pull request. Until then the button stays as it is |
| `Visualization.tsx` | 589 | `C4 Model Overview` | Remove. This part is on the same page |
| `Visualization.tsx` | 595 | `Diagramming Best Practices` | Remove, as above |
| `Visualization.tsx` | 601 | `Stakeholder Communication` | Remove, as above |
| `Visualization.tsx` | 607 | `Interactive C4 Builder` | Remove, as above. The card "🎨 Visualization" is then empty and goes too (lines 582 to 610) |
| `Visualization.tsx` | 649 | `Interactive Simulations` | `Distributed Systems`, which has the CAP simulator that the text promises |

**Not repeated here:** line 288 of `S/ScalingStrategies.tsx` (Redis "within application servers"). The approved spec for #281 corrects it as no. 8.

**Found while writing this spec**, the same mistake as no. 13 on another page. It goes into the same corrections pull request (approved decision 2):

| Where | Line | Current text | New text | Source |
|---|---|---|---|---|
| `S/CaseStudies.tsx` | 486 | `Cache Invalidation Patterns` | `Caching Patterns` | [ElastiCache strategies] |

### Text the report needs

New, after line 90, at the end of "Scaling Strategies and Resource Management":

> **Finding the bottleneck.** If requests arrive faster than one part can handle them, they wait in front of that part, and every answer takes longer. The number of waiting requests is the arrival rate times the waiting time (Little's law). Before adding servers, check for each resource how busy it is, how much work waits for it and how many errors it has ([Gregg, "The USE Method"](https://www.brendangregg.com/usemethod.html)). "A database, message broker, or downstream API might limit throughput even when more compute instances are available" ([Azure, "Autoscaling"](https://learn.microsoft.com/en-us/azure/architecture/best-practices/auto-scaling)). An overloaded server often gets slower still ([Amazon Builders' Library](https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/)).
>
> **A larger machine.** More cores let more queries run at the same time. A single query does not get faster if it runs on one core. Changing the size often makes the system unavailable for a time. It remains one machine.
>
> **Fewer queries.** A cache in front of a database leaves requests × (1 − hit rate) queries. The hit rate depends on the workload. A result that is not in the cache yet still costs a query. If the cache fails, the whole load can return to the database ([Amazon Builders' Library](https://aws.amazon.com/builders-library/caching-challenges-and-strategies/)).
>
> **Autoscaling** adds servers after a delay: a measurement, a start and a health check. It does not help if the database is the bottleneck.

## Checked on 2026-12-29

All runs are simulations with a virtual clock, in Node.js 26.12.1. No server was started, no port was opened and no load was produced.

| Check | Result |
|---|---|
| The architect's simulation of the outline (`outline.mjs`), run again | 100 identical runs of each path. The same answers and errors as here. 192 to 200 waiting, 32 queries, 6,000 and 2,890 errors |
| My own simulation of all paths (`sim.mjs`, `run.mjs`) | 200 identical runs of each path. It produced the snapshots in this file |
| This file (`check.mjs`) | It reads the tables below and compares every snapshot with a second simulation of its own, which steps through every millisecond and shares no code with the first. It also checks the word and shape limits, the times, the transcript, the focus keys, the quoted texts in "Prerequisites" and the quiz. More than 700 checks, and none failed |
| The 2D drawing (`lay2d.mjs`) | See "The 2D view" |
| The 3D scene (`lay3d.mjs`) | See "The 3D view" |

**How sensitive the text is to the assumptions**, all at 100 requests per second:

| Changed | Result |
|---|---|
| 1, 2, 4 or 8 app servers with 2 cores | Always 50 answers and 50 errors |
| Random arrivals, random durations and random products, 200 different seeds | On average the same: 47 to 53 answers with one app server or two; no errors with 8 cores or with the cache. An answer takes 49 to 53 ms with 8 cores, and 15 to 22 ms with the cache |
| The first second with the cache, random, 200 seeds | 21 to 52 queries, 37 in the middle. No errors in the first three seconds |
| The minute without the cache, random, 200 seeds | 2,637 to 3,137 errors, 2,915 in the middle |
| 3, 4 or 8 cores | 25 errors, none, none. With random arrivals, 4 cores are not always enough (up to 3 errors per second) |
| 8 cores, but the app uses only 2 connections | 50 answers and 50 errors: the new cores have nothing to do |
| Hit rate of 40, 50, 60 and 80% | 12, 0, 0 and 0 errors. At 50% the database is 100% busy |
| The cache with only one app server | 100 answers, no errors |
| The app gives up after 0.5, 1, 5 or 30 seconds | Always 50 answers and 50 errors. Only the waiting time changes |
| 10 database connections for each app server, as in a real app | The same rates. When B joins there are more errors for about two seconds (74 per second), and an answer then takes 2.4 seconds, not 2.2 |
| 100 or 1,000 popular products, not 10 | No errors with 100, but an answer takes up to 1.3 seconds at first. 570 errors with 1,000 |
| The load balancer notices the stopped server only after 10 seconds | 500 errors |
| More traffic | 8 cores: fine up to 200 per second. Cache: fine up to 240, errors from 250 |

**What the runs do not show:** real PostgreSQL, Redis, Node.js or load balancers; disk, locks, memory and network; the extra slowness of overloaded machines; visitors who reload the page; costs. Many equal results mean that the program always does the same, not that something is likely.

## What is simplified

- **All waiting requests stand in one row in front of the database**, and a free core takes the first one. A real app keeps a pool of connections for each server, and requests wait there. PostgreSQL has one process for each connection, so all connected queries run and share the cores. The rates stay the same, see the table above.
- **Requests arrive at equal distances**, and every query takes 40 ms.
- **Every request reads one product.** There are no logins, orders or images.
- **Machines notice at once** that another one is away. The app then answers with an error or, without the cache, asks the database. In reality, it can take a timeout.
- **Moving the traffic to the load balancer is not shown.** A real shop has to change its address or its routing for that.
- **The load balancer is one part that never fails here.** In reality, it can.
- The minute after a restart is not shown in detail.
- Every 60 seconds the results of the popular products expire, and that second has about 30 queries. The beats show other seconds.

## Cast

| id | Name tag | Role | Their region |
|---|---|---|---|
| `you` | You | developer | this second's numbers, from your monitoring page |
| `sam` | Sam | teammate | the load balancer and the app servers |
| `cache` | Cache | server | what it was asked and what it found |
| `database` | Database | server | its cores and the row of waiting requests |

You write the app's code. Sam runs the machines; the text uses "they" for Sam. No person is drawn. The visitors are drawn as the source of the requests, but they are not in the cast, because they do nothing in the transcript.

## Regions and entities

| Place | What it says | Other texts |
|---|---|---|
| Visitors | `visitors`, `100 requests` | |
| Load balancer | `load balancer: in turn` | `none`, `all to A`, `all to B` |
| Server A, server B | `server A`, `50% busy` | `none`, `starting`, `stopped` |
| Cache | `shared cache`, `80 of 100 found` | `none`, `away` |
| Waiting requests | `200 waiting`, and one block for every 10 | `0 waiting` |
| Database | `database, 2 cores`, `100% busy, 50 queries`, and one small box for each core | `away` |
| This second | five cells: `this second`, `in`, `answered`, `errors`, `per answer` | `–` if nothing was answered |

- **Every place is always there.** A machine that does not exist yet has a dashed outline and the word `none`.
- **"This second"** is one full second. Only `waiting` is a moment: the end of this second. If the number of waiting requests cannot be divided by 10, the last block counts as full (199 gives 20 blocks).
- **A core's box** is filled as far as the core worked in this second: 85% is 85% full.
- **Busy**: an app server works 5 ms for each request, so 100 requests are 50%. The database is the average of its cores. Percentages have a decimal only if they need one (`12.5%`).
- **Times** below one second are whole milliseconds, longer ones have one decimal (`1.8 s`).

### Types

For `src/features/systemdesign/utils/theNewsletterAtNoonScenario.ts`. The shared snapshot (stacks, heaps, queues) does not fit. The 2D and the 3D view both read these:

```ts
export type ShotId = 'overview' | 'entry' | 'stores';
export type CastId = 'you' | 'sam' | 'cache' | 'database';
export type PlaceId =
  | 'visitors' | 'balancer' | 'serverA' | 'serverB' | 'cache' | 'waiting' | 'database' | 'numbers';

/** `absent`: not there (yet). `away`: stopped or restarting. */
export type MachineState = 'absent' | 'starting' | 'running' | 'away';

export interface AppServer {
  state: MachineState;
  /** Requests it handled in this second, 5 ms each. */
  requests: number;
}

export interface TrafficSnapshot {
  balancer: { state: MachineState };
  servers: { A: AppServer; B: AppServer };
  /** Results it was asked for in this second, and those it had. */
  cache: { state: MachineState; asked: number; found: number };
  database: {
    state: MachineState;
    /** One entry per core: the share of this second in which it worked, 0 to 100. */
    cores: number[];
    /** Queries started in this second. */
    queries: number;
  };
  /** Requests in the row at the end of this second. */
  waiting: number;
  second: {
    in: number;
    answered: number;
    errors: number;
    /** Average for the answers of this second, in ms. Absent if there were none. */
    msPerAnswer?: number;
  };
}

/** One entry of the transcript. `'numbers'` prints this second's numbers. */
export interface TrafficEntry { actor: CastId; action: string; output?: string | 'numbers' }

export interface ScenarioBeat extends TrafficSnapshot {
  // id, title, caption, shot, focus, actor, time, choice?, outcome?
  entries: TrafficEntry[];
}

/** The same cell in every view: row = steps from the visitors, col = place in the row. */
export const CELL: Record<Exclude<PlaceId, 'waiting' | 'numbers'>, { col: number; row: number }>;
```

`CELL`: visitors (0, 0), balancer (0, 1), serverA (0, 2), serverB (1, 2), cache (0, 3), database (1, 3).

**Focus keys** are the eight `PlaceId`s.

## Shots

| Shot | Must keep in frame |
|---|---|
| overview | all six places, the row and the numbers |
| entry | visitors, load balancer, both servers |
| stores | both servers, cache, database, the row |

Everything always shows, in 2D and in 3D, so a shot only decides which places get the heavier outline in 2D, together with `focus`. (Changed after the first pictures: a closer 3D camera cut the load balancer at the lower edge.)

## Paths

```
main (8) ──► choice "What should change before Thursday's newsletter?"
   ├─► scale-up  (5) ──► ending: no errors, but one database machine for everything
   └─► scale-out (6) ──► ending: no errors, fewer queries, but more parts
```

19 beats. **It fits ADR 0003:** 1 choice point of at most 2, `main` needs 5 to 10 beats, the other paths 3 to 6, and 24 are allowed in total. The paths never rejoin.

Each beat is the state **after** its last entry. In an entry, `→` stands before the output. The clock times are part of the story.

### main (8 beats)

| # | id | Time | Actor | Shot | What happens (the transcript's entries) | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `ordinary-morning` | Mon 11:30 | You | overview | You: *Read the numbers* → `in 25, answered 25, errors 0, 45 ms per answer` | `numbers`, `serverA`, `database` | An ordinary morning | You and Sam run an online shop with one app server and one PostgreSQL database with 2 cores. 25 requests arrive per second. Each one needs a database query, and a query keeps one core busy for 40 ms. An answer takes 45 ms. The database is half busy: one core works, the other is free. |
| 2 | `newsletter` | Mon 12:00:02 | Sam | overview | Sam: *Sent the newsletter to all customers*<br>You: *Read the numbers* → `in 100, answered 50, errors 0, 765 ms per answer` | `visitors`, `database`, `numbers` | The newsletter goes out | At 12:00, Sam sends the newsletter. Now 100 requests arrive per second, but the database answers only 50. You and Sam do not see that yet, because your monitoring page shows only requests, answers, errors and time. After two seconds, 100 requests are waiting. |
| 3 | `row-grows` | Mon 12:00:04 | Database | stores | Database: *Both cores busy, 200 requests waiting*<br>You: *Read the numbers* → `in 100, answered 50, errors 0, 1.8 s per answer` | `waiting`, `database` | The rest have to wait | Each second, 50 more requests arrive than the database can answer. They wait in a row in front of it. After four seconds, 200 are waiting, and the first one has waited almost 2 seconds. There are still no errors, but an answer now takes 1.8 seconds, not 45 ms. |
| 4 | `alarm` | Mon 12:02 | You | overview | You: *Got an alarm: half of all requests fail*<br>You: *Read the numbers* → `in 100, answered 50, errors 50, 2.0 s per answer` | `numbers`, `waiting` | Half of all requests fail | You get an alarm. The app gives up on a request that has waited 2 seconds and answers with an error. This limit is a setting of the app. It keeps the row at 200. So each second brings 50 answers and 50 errors, and an answer takes 2 seconds. |
| 5 | `second-server` | Mon 12:10 | Sam | entry | Sam: *Started app server B and a load balancer* → `app server B: starting`<br>You: *Read the numbers* → `in 100, answered 50, errors 50, 2.0 s per answer` | `balancer`, `serverB` | Sam starts a second app server | Sam expects that a second app server will help. They start app server B and put a load balancer in front of A and B. B is not ready yet, so the load balancer still sends every request to A. For the visitors, nothing has changed so far. |
| 6 | `no-change` | Mon 12:15 | Sam | overview | Sam: *Checked app server B* → `app server B: ready`<br>You: *Read the numbers* → `in 100, answered 50, errors 50, 2.0 s per answer` | `serverA`, `serverB`, `numbers` | Two servers, the same numbers | Now the load balancer sends requests to A and B in turn. Each server is only 25% busy. Before, A was 50% busy. But there are still 50 answers and 50 errors per second, and 200 requests are still waiting. Both servers send their queries to the same database. |
| 7 | `measure-all` | Mon 12:20 | You | stores | You: *Measured every machine* → `app server A: 25% busy, app server B: 25% busy, database: 100% busy, 200 waiting`<br>You: *Read the numbers* → `in 100, answered 50, errors 50, 2.0 s per answer` | `database`, `waiting`, `serverA`, `serverB` | You measure every machine | You measure every machine, not only the app servers. A and B are 25% busy. The database is 100% busy: both cores work all the time, and 200 requests wait in front of it. The database is the bottleneck. In this example, four or eight app servers would change nothing either. |
| 8 | `spike-over` | Mon 12:45 | You | overview | You: *Read the numbers* → `in 25, answered 25, errors 0, 45 ms per answer` | `numbers`, `database` | The spike is over | 25 requests arrive per second again. Nobody is waiting, and an answer takes 45 ms. But the problem is not solved: only the visitors are gone. The next newsletter goes out on Thursday, and it will bring 100 requests per second again. The database needs more cores or fewer queries. |

Choice point at beat 8: "What should change before Thursday's newsletter?"

- "The database machine: 8 cores instead of 2" → path `scale-up`
- "The app: two app servers that ask a shared cache first" → path `scale-out`

Both options work on Thursday. The labels do not say what they cost.

### scale-up (5 beats)

| # | id | Time | Actor | Shot | What happens (the transcript's entries) | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `night-change` | Tue 02:00 | Sam | stores | Sam: *Removed app server B and the load balancer*<br>Sam: *Stopped the database to give it 8 cores* → `database: away`<br>You: *Read the numbers* → `in 5, answered 0, errors 5` | `database`, `serverB`, `balancer` | The shop is down at night | Sam moves the database to a machine with 8 cores. For this, the database has to stop, so every request fails. At night, that is only 5 per second. Sam also removes app server B and the load balancer, because they did not help. The code stays as it is. |
| 2 | `thursday-up` | Thu 12:05 | You | overview | Sam: *Sent the newsletter to all customers*<br>You: *Read the numbers* → `in 100, answered 100, errors 0, 45 ms per answer` | `database`, `waiting`, `numbers` | Thursday: no errors | The newsletter is out, and 100 requests arrive per second. All of them are answered. 100 queries of 40 ms keep 4 cores busy, and the machine has 8. No request has to wait. One app server is enough. It is 50% busy, as on Monday. |
| 3 | `same-query` | Thu 12:08 | You | stores | You: *Measured one query* → `40 ms`<br>You: *Read the numbers* → `in 100, answered 100, errors 0, 45 ms per answer` | `database`, `waiting` | One query is not faster | You measure one query. It still takes 40 ms, as on Monday. More cores do not make this query faster. They let more queries run at the same time. An answer takes 45 ms and not 2 seconds, because the waiting is gone. |
| 4 | `database-away` | Thu 12:20 | Database | overview | Database: *Restarted, away for a minute*<br>You: *Read the numbers* → `in 100, answered 0, errors 100` | `database`, `numbers` | The database is away | The database machine restarts and is away for a minute. The app server still runs, but every request needs a query. So all 6,000 requests of this minute fail: 100 per second for 60 seconds. No other machine has the data. |
| 5 | `one-machine` | Thu 12:25 | You | overview | Database: *Running again*<br>You: *Read the numbers* → `in 100, answered 100, errors 0, 45 ms per answer` | `database`, `numbers` | More room, but one machine | The database is back, and every request is answered again. In this example, the shop can now answer up to 200 requests per second. After that, both the app server and the database are full. Then you need the next larger machines, or another idea. |

Outcome (ending beat): No errors on Thursday, and no new code. This is the right choice if a larger machine is enough and a short stop at night does no harm. The price: everything still depends on one database machine.

### scale-out (6 beats)

| # | id | Time | Actor | Shot | What happens (the transcript's entries) | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `ask-cache-first` | Wed 10:00 | You | stores | Sam: *Started a shared cache*<br>You: *Released the code that asks the cache first*<br>You: *Read the numbers* → `in 25, answered 25, errors 0, 14 ms per answer` | `cache`, `serverA`, `serverB` | The code asks a cache first | Sam starts a cache that both app servers share, and you release new code. A server now asks the cache first. If the result is not there, the server queries the database and stores the result in the cache for 60 seconds. Of 25 requests, 20 already find their result. |
| 2 | `first-second` | Thu 12:00:01 | Cache | stores | Sam: *Sent the newsletter to all customers*<br>Cache: *Looked up 100 results* → `68 found, 32 not found`<br>You: *Read the numbers* → `in 100, answered 100, errors 0, 29 ms per answer` | `cache`, `database` | The first second on Thursday | The newsletter shows 10 products that are not in the cache yet. Each needs one query, and two are requested again before they are stored. With 20 requests for other products, that makes 32 queries in this second. The database can answer 50, so there are no errors. |
| 3 | `cache-works` | Thu 12:05 | Cache | stores | Cache: *Looked up 100 results* → `80 found, 20 not found`<br>You: *Read the numbers* → `in 100, answered 100, errors 0, 14 ms per answer` | `cache`, `database`, `numbers` | The cache does the work | Now the cache answers 80 of 100 requests, and the database gets only 20 queries per second. This is the work of the cache, not of the second app server. With one app server and the cache, there would be 100 answers and no errors too. |
| 4 | `server-a-stops` | Thu 12:10 | Sam | overview | Sam: *Saw that app server A had stopped* → `app server A: stopped`<br>You: *Read the numbers* → `in 100, answered 100, errors 0, 14 ms per answer` | `serverA`, `serverB`, `balancer` | Server A stops, B takes over | App server A stops. In this example, the load balancer notices it at once and sends every request to B. B is now 50% busy and answers all 100. It also finds the results that A has stored, because the cache is shared. This is what the second server is good for. |
| 5 | `cache-away` | Thu 12:20 | Cache | overview | Sam: *Started app server A again*<br>Cache: *Stopped, away for a minute*<br>You: *Read the numbers* → `in 100, answered 50, errors 50, 2.0 s per answer` | `cache`, `database`, `waiting`, `numbers` | The cache is away | Server A runs again, but now the cache is away for a minute. Every request needs a query again, and the database still has only 2 cores. It is like Monday: 50 answers and 50 errors per second. In total, about 2,900 requests fail. |
| 6 | `more-parts` | Thu 12:25 | You | overview | Cache: *Running again*<br>You: *Read the numbers* → `in 100, answered 100, errors 0, 14 ms per answer` | `cache`, `database`, `numbers` | Fewer queries, more parts | The cache is back. A few seconds later, there were no more errors. The database gets 20 queries per second, not 100. But the shop now has more parts that can stop, and a visitor can see a result that is up to a minute old. |

Outcome (ending beat): No errors on Thursday, and one app server can stop without harm. The price: new code, more machines, and answers that can be up to a minute old. It works only if many requests ask for the same results.

### Beats that need an exact state

- **`newsletter`**: the learner already sees that both cores are busy. You and Sam do not, and the caption says why. So `measure-all` is where the team finds out what the learner could see all the time.
- **`second-server`**: B is starting and gets no requests. A load balancer sends requests to a new server only after a health check.
- **`no-change`** has the same numbers as `alarm`. Only the two servers differ.
- **`night-change`** shows the moment without a database. It already has 8 cores, and none of them works. The caption gives no duration, because none was established.
- **`thursday-up`** and **`same-query`** have the same numbers on purpose. The second one is about the 40 ms.
- **`database-away`**: the app server works 50% and produces only errors.
- **`first-second`**: 100 answers, because one request from the second before is answered in this one.
- **`cache-away`**: 199 wait, not 200, because the times are shifted by a millisecond. The caption says "like Monday".

### Full snapshots

Generated by the simulation. The machines:

| Beat | Load balancer | Server A | Server B | Cache | Database |
|---|---|---|---|---|---|
| main 1 | absent | 25 requests, 12.5% busy | absent | absent | running, 2 cores |
| main 2 | absent | 100 requests, 50% busy | absent | absent | running, 2 cores |
| main 3 | absent | 100 requests, 50% busy | absent | absent | running, 2 cores |
| main 4 | absent | 100 requests, 50% busy | absent | absent | running, 2 cores |
| main 5 | running | 100 requests, 50% busy | starting | absent | running, 2 cores |
| main 6 | running | 50 requests, 25% busy | 50 requests, 25% busy | absent | running, 2 cores |
| main 7 | running | 50 requests, 25% busy | 50 requests, 25% busy | absent | running, 2 cores |
| main 8 | running | 13 requests, 6.5% busy | 12 requests, 6% busy | absent | running, 2 cores |
| scale-up 1 | absent | 5 requests, 2.5% busy | absent | absent | away, 8 cores |
| scale-up 2 | absent | 100 requests, 50% busy | absent | absent | running, 8 cores |
| scale-up 3 | absent | 100 requests, 50% busy | absent | absent | running, 8 cores |
| scale-up 4 | absent | 100 requests, 50% busy | absent | absent | away, 8 cores |
| scale-up 5 | absent | 100 requests, 50% busy | absent | absent | running, 8 cores |
| scale-out 1 | running | 13 requests, 6.5% busy | 12 requests, 6% busy | 20 of 25 found | running, 2 cores |
| scale-out 2 | running | 50 requests, 25% busy | 50 requests, 25% busy | 68 of 100 found | running, 2 cores |
| scale-out 3 | running | 50 requests, 25% busy | 50 requests, 25% busy | 80 of 100 found | running, 2 cores |
| scale-out 4 | running | stopped | 100 requests, 50% busy | 80 of 100 found | running, 2 cores |
| scale-out 5 | running | 50 requests, 25% busy | 50 requests, 25% busy | away | running, 2 cores |
| scale-out 6 | running | 50 requests, 25% busy | 50 requests, 25% busy | 80 of 100 found | running, 2 cores |

This second's numbers and the database:

| Beat | In | Answered | Errors | Time per answer | Queries started | Waiting at the end | Work of each core | Database busy |
|---|---|---|---|---|---|---|---|---|
| main 1 | 25 | 25 | 0 | 45 ms | 25 | 0 | 1 × 100%, 1 × 0% | 50% |
| main 2 | 100 | 50 | 0 | 765 ms | 50 | 100 | 2 × 100% | 100% |
| main 3 | 100 | 50 | 0 | 1.8 s | 50 | 200 | 2 × 100% | 100% |
| main 4 | 100 | 50 | 50 | 2.0 s | 50 | 200 | 2 × 100% | 100% |
| main 5 | 100 | 50 | 50 | 2.0 s | 50 | 200 | 2 × 100% | 100% |
| main 6 | 100 | 50 | 50 | 2.0 s | 50 | 200 | 2 × 100% | 100% |
| main 7 | 100 | 50 | 50 | 2.0 s | 50 | 200 | 2 × 100% | 100% |
| main 8 | 25 | 25 | 0 | 45 ms | 25 | 0 | 1 × 100%, 1 × 0% | 50% |
| scale-up 1 | 5 | 0 | 5 | – | 0 | 0 | 8 × 0% | 0% |
| scale-up 2 | 100 | 100 | 0 | 45 ms | 100 | 0 | 4 × 100%, 4 × 0% | 50% |
| scale-up 3 | 100 | 100 | 0 | 45 ms | 100 | 0 | 4 × 100%, 4 × 0% | 50% |
| scale-up 4 | 100 | 0 | 100 | – | 0 | 0 | 8 × 0% | 0% |
| scale-up 5 | 100 | 100 | 0 | 45 ms | 100 | 0 | 4 × 100%, 4 × 0% | 50% |
| scale-out 1 | 25 | 25 | 0 | 14 ms | 5 | 0 | 1 × 20%, 1 × 0% | 10% |
| scale-out 2 | 100 | 100 | 0 | 29 ms | 32 | 0 | 1 × 85%, 1 × 40% | 62.5% |
| scale-out 3 | 100 | 100 | 0 | 14 ms | 20 | 0 | 1 × 80%, 1 × 0% | 40% |
| scale-out 4 | 100 | 100 | 0 | 14 ms | 20 | 0 | 1 × 80%, 1 × 0% | 40% |
| scale-out 5 | 100 | 50 | 50 | 2.0 s | 50 | 199 | 2 × 100% | 100% |
| scale-out 6 | 100 | 100 | 0 | 14 ms | 20 | 0 | 1 × 80%, 1 × 0% | 40% |

### The transcript

- **40 entries**, in the column "What happens". Each becomes one `TranscriptEntry` with the time of its beat and its own actor.
- **Every beat ends with the numbers of this second**, so earlier numbers can be read again. The line is generated from the snapshot, never written by hand.
- **No `$`.** Nobody types a command here, so every entry is an `action`, and the section passes `prompt=""`.
- The longest word has 10 characters, so nothing scrolls sideways.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| main#6 `no-change` | "The site is slow, so add a server" | `numbersLine` is the same on `alarm` and here, while `busyOf(beat, 'serverA')` falls from 50 to 25. `bottleneck(beat)` is `database` on both |
| scale-up#3 `same-query` | "More cores make every query faster" | `second.msPerAnswer` is 45 here and on `ordinary-morning`, with 8 and with 2 cores. On `alarm` it is about 2,000, with `waiting` at 200 |
| scale-out#3 `cache-works` | "Now two servers share the work, so it is fast" | The simulation gives the same answers, errors and queries with server B switched off |
| scale-out#5 `cache-away` | "The cache is only an extra" | Answers and errors equal those of `alarm`, and `bottleneck(beat)` is `database` again |

Helpers, all pure:

- `busyOf(beat, machine)`: requests × 0.5 for an app server, the average of the cores for the database.
- `bottleneck(beat)`: the machine that is 100% busy while requests wait, or nothing.
- `blocks(beat)`: `waiting / 10`, rounded up.
- `formatTime(ms)`, `numbersLine(beat)`, `placeText(beat, place)`: the texts in the boxes and in the transcript. Both views use them.
- `linksOf(beat)`: which places send requests to which, and how many per second.
- `routeFor(picks)`, `getTranscript(route, index)` and `isFocused(beat, key)`, as in the Git scenario.

## What the tests must prove

**Shape:** three paths with 8, 5 and 6 beats; unique ids; one choice, on the last beat of `main`; both options lead to an existing path whose `from` points back; both endings have an outcome. Titles have at most 8 words, captions at most 60.

**For both routes:**

1. `time` never goes backwards, every `actor` is in the cast, and every focus key exists.
2. **Every snapshot equals a small simulation** that lives beside the test, in `theNewsletterAtNoonSim.ts`. The page never loads it.
3. A machine that is not `running` handles nothing. A cache or database that is `away` finds or starts nothing.
4. `cache.asked - cache.found` equals the queries when the cache runs and nobody waits.
5. The database has 2 cores on `main` and `scale-out`, and 8 on `scale-up`.
6. `waiting` is never above 200. Errors start only after it has reached 200, or when the database is away.
7. The requests of A and B together equal `second.in`.
8. The last entry of each beat is the numbers line.
9. **Captions:** every number in a caption comes from the snapshot, a helper or the table of assumptions.
10. Over the minute of `database-away`, 6,000 of 6,000 requests fail. Over the minute of `cache-away` and the seconds after it, between 2,850 and 2,950.

Plus one test for each aha beat.

**The page:** `?section=Visualization&scenario=the-newsletter-at-noon` opens the scenario, and an unknown id shows the gallery. The C4 part of the page still works. Both links on Scaling Strategies have this address. Switching to a mocked 3D view keeps the beat, and 2D shows without WebGL. On a phone, the section uses `STORY_PHONE_BLEED`.

## The 2D view

A new view, `TheNewsletterAtNoon2D.tsx`, with its positions in `theNewsletterAtNoonGeometry.ts`. Both layouts are the same picture with other widths. The order of the tiers and the first three rows have the same places as in #281, and so do the links.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 418 | 410 × 418 |
| Margin | 6 | 4 |
| Visitors, y 6 to 46 | x 195 to 395 | x 110 to 300 |
| Load balancer, y 102 to 128 | x 6 to 584 | x 4 to 406 |
| Server A, y 184 to 224 | x 6 to 289 | x 4 to 199 |
| Server B, y 184 to 224 | x 301 to 584 | x 211 to 406 |
| Waiting requests, y 254 to 294 | x 307 to 584 | x 215 to 406 |
| Shared cache, y 300 to 360 | under server A | under server A |
| Database, y 300 to 360 | under server B | under server B |
| This second, y 372 to 412 | five cells, 115.6 wide | five cells, 80.4 wide |
| Link from the visitors | x 295 | x 205 |
| Links from the load balancer to A, to B | x 147, x 443 | x 100, x 310 |
| Links from A to the cache, from B to the row | x 110, x 480 | x 80, x 330 |
| Links from A to the row, from B to the cache | between x 235 and x 355 | between x 165 and x 245 |
| A block, and its distance to the next | 11.6, 13.6 | 7.8, 9.3 |

- **Text** is 12 units, nothing smaller, in the code font. A line is 16 units high.
- **The row of blocks** grows from left to right, directly above the database, so it stands in front of it. The text `200 waiting` stands above the blocks. A thin outline marks the row's place, also when it is empty.
- **Links to the database** end at the row while requests wait. When nobody waits, they run on to the database, so that no arrow ends in an empty place.
- **Cores** are boxes of 14 × 12 units in one line at the bottom of the database, 18 units apart.
- **Without a load balancer**, the link goes from the visitors straight to server A. It crosses the empty dashed place, whose text stands at the right end.
- **A machine that is away** has a red outline and the word. So the state never shows in colour alone.

| Longest text | Characters | Needs | Has |
|---|---|---|---|
| Database: `62.5% busy, 32 queries` | 22 | 159 | 271 desktop, 183 phone |
| Load balancer: `load balancer: all to A` | 23 | 166 | 566 desktop, 390 phone |
| Cache: `68 of 100 found` | 15 | 108 | 271 desktop, 183 phone |
| Cell: `per answer` | 10 | 72 | 112 desktop, 76 phone |

A character counts as 7.23 units. On a phone, the cell `per answer` has only 4 units to spare. Check it first in a browser.

**Checked by script**, from the generated snapshots: 19 beats in both layouts. Every text fits, no box or label overlaps another, no used link runs through another box or through the text of the empty load balancer, and nothing leaves the drawing.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and a drawing at most 640px wide, as in #281. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 349px |
| 375 | phone | 10.4px | 357 × 364px |
| 390 | phone | 10.9px | 372 × 379px |
| 640 | desktop | 10.0px | 492 × 349px |
| 768 | desktop | 12.6px | 620 × 439px |
| 1023 | desktop | 13.0px | 638 × 452px |
| 1024 | desktop | 12.3px | 604 × 428px |
| 1280 | desktop | 13.0px | 638 × 452px |
| 1440 | desktop | 13.0px | 638 × 452px |
| 1536 | desktop | 13.0px | 638 × 452px |
| 1920 | desktop | 13.0px | 638 × 452px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `SystemDesignPage.tsx`, and the scenario's own padding and border.

Requirements:

1. 12-unit labels are at least 10px at every width in the table.
2. The `viewBox` is the same on all 19 beats, and no box moves.
3. On a phone, the whole drawing shows without scrolling inside it, and the page does not scroll sideways. The gallery stands outside `SectionLayout`, so `STORY_PHONE_BLEED` fits without a wrapper.
4. The option buttons are at least 44px high. This is the shell's default.
5. Text keeps a contrast of at least 4.5:1, also in places that are not in focus and in empty ones.
6. The drawing has `role="img"` and a label with the beat's title, this second's numbers, the state of every machine and the number of waiting requests.

**Not measured:** text widths in a browser, and whether drawing and caption fit on one phone screen.

### Showing the flow

**100 requests per second are not drawn one by one.** Nobody could follow them.

- A link that carried requests in this second is thick, with an arrowhead at the machine that gets them. An unused one is a thin grey line.
- The links from the visitors and from the load balancer have a label with the number: `100 per second`, `50 per second`. The links to the cache and the database have none, because their boxes say it.
- With motion on, short dashes move along the thick links, always at the same slow speed. The speed says nothing about the number. The answers going back are not drawn.
- When a beat changes, the numbers change at once. New blocks appear one after another, within one second, from the database outwards. Blocks that go fade out.
- **With reduced motion**, nothing moves: no dashes, and all blocks show at once. The arrowheads and the numbers say the same.

### Colours

The accent is **`indigo`**. The shell knows only `indigo` and `orange`. System Design is blue with indigo as its second colour (`theme.ts`, line 73), the shared 2D/3D switch is indigo, and a request is indigo in #281. A new accent `blue` would need changes in three shared files and would gain nothing.

| Role | Colour |
|---|---|
| Boxes, unused links, names | slate, as in #281: fill `#f8fafc`, border `#cbd5e1`, text `#1e293b`, second line `#475569` |
| A request: used links and waiting blocks | indigo `#4338ca`, as in #281 |
| The number of answers | green `#047857`, as in #281 |
| The number of errors, and a machine that is away | red `#be123c`, the red of #281 |
| A core at work | slate `#475569`. A free core is white |
| In focus | amber `#f59e0b`, only as an outline or a pad |
| Empty place | white, dashed border `#94a3b8`, text `#64748b` |

Name tags in the cast strip while acting, white text: You `bg-indigo-700`, Sam `bg-pink-700`, Cache `bg-cyan-700`, Database `bg-slate-700`. The lowest contrast of all these texts is 4.8:1, computed.

## The 3D view

Built after the 2D view, as `TheNewsletterAtNoon3D.tsx` with its positions in a three-free file, `theNewsletterAtNoonLayout.ts`. It renders the same `ScenarioBeat`.

**Why 3D carries meaning.** Each direction has one meaning:

- **Depth** is the number of steps a request has gone, as in #281. The cache and the database stand in the same, last row.
- **Width** is machines side by side. A second app server makes its row wider.
- **Height** is the cores of a machine. A larger database is taller, not wider.

So the two options look like what they are called: one path grows up, the other grows sideways. In 2D the cores have to be a line of small boxes, and that difference is lost.

**Positions**, in world units (x to the right, y up, z to the viewer). Everything stands on the floor, y = 0. Places, widths and depths are those of #281:

| Tier | Centre x | Centre z | Size (x × y × z) |
|---|---|---|---|
| Visitors | 0 | 4.8 | 2.6 × 0.5 × 0.8 |
| Load balancer | 0 | 1.6 | 6.0 × 0.3 × 0.8 |
| Server A, server B | -1.6, 1.6 | -1.6 | 2.8 × 0.4 × 0.8, one core |
| Shared cache | -1.6 | -4.8 | 2.8 × 0.8 × 0.8 |
| Database | 1.6 | -4.8 | 2.8 × (0.4 for each core) × 0.8: 0.8 with 2 cores, 3.2 with 8 |
| Waiting requests | from 0.27 to 2.93 | -3.9 | blocks of 0.11 × 0.22 × 0.12, 0.14 apart |

- **Only the app servers and the database show cores**, as layers with a visible gap between them. A working layer is dark, a free one is white, and a partly busy one is dark on that part of its width. The other tiers are plain blocks with the height of #281, because the example says nothing about their cores.
- With 2 cores, the database is exactly as high as in #281. An app server is 0.1 lower than there, because one core is always 0.4.
- **The row** stands between the servers and the database, in front of the database, as wide as the machine.
- An empty place is a dashed outline on the floor. A machine that is away keeps its layers, all white, with a red outline.

**Links** run at y = 0.15 on the same lines as in #281. Those to the database end at the row, at z = -3.7, while requests wait. When nobody waits, they run on to the front of the database, at z = -4.4. A request goes away from the viewer, so its arrow points up on the screen.

**Camera.** The isometric preset uses the direction `[1.2, 10, 10]`, as in #281, through the `directions` prop of `StoryCamera`. Padding: 18px left and right, 44px at the bottom, and at the top 112px. Every beat shows the whole shop, so no machine is cut and no link comes from outside the picture. The camera adds 44px on the right for the toolbar. The box of the database has the height it has on this beat.

| Database | Zoom at 342 × 420 | Zoom at 604 × 500 |
|---|---|---|
| 2 cores | 32 | 42 |
| 8 cores | 27 | 36 |

**Labels** are DOM elements on the kit's `Label`, 11px in the code font, with 13px per line. 11px is the smallest size that the 3D standard allows:

- **Every label except the load balancer's stands on the free floor next to its machine.** On a phone a card is about as large as a small machine, and on the top face it hid most of it. The visitors' label stands to the right, server A's behind it and left of its link to the cache, server B's behind it and right of its link to the database.
- The load balancer is wide enough to carry its label in the middle of its top face, as in #281.
- **The labels of the cache and the database stand above their block, from its back edge**, so that the top and the front with its layers stay free. #281 puts them on the top face, but there nothing has to be counted.
- The database's label has four lines: `database, 2 cores`, `100% busy`, `50 queries`, `200 waiting`. The cache's has three: `cache`, `80 of 100`, `found`.
- The links from the visitors and the load balancer have the same labels as in 2D.
- This second's numbers are two DOM lines at the top left of the viewer: `in 100 · answered 50` and `errors 50 · 2.0 s per answer`.
- Every machine has its label on every beat.
- When a beat has its focus on the row and nobody waits, there is no pad on the floor. The line `0 waiting` in the database's label is marked instead.

**Checked by script** (`lay3d.mjs`), before every beat showed the whole shop, with the site's own `frameShot`, all 19 beats, in viewers of 342, 357 and 372 × 420 (a phone), and 492, 597, 604, 638, 860 and 1117 × 500: 171 pictures. No label overlaps another label, the numbers, the toolbar's 44px or the hint at the bottom. No label leaves the frame or covers the row or the front of the database. Of every used link, at least 19px stay free on a phone and 35px on a desktop. The thinnest layer is 7.7px high. **Not checked:** the look, thin unused links behind labels, the front and top presets, and real text widths. The script takes 6.75px per character.

**Motion.** Dashes move along used links, as in 2D (`Arrow` with `dashed` and `marching`). The database grows from 2 to 8 layers when `night-change` appears. With reduced motion, camera, layers and blocks change at once, and nothing marches.

**On a phone**, 3D shows the same scene and labels in a viewer 420px high. No label is dropped. 2D stays the default there too.

**From the shared kit** (`src/shared/viz3d`): `StoryCamera`, `LabelFramer`, `frameShot`, `boundsOf`, `Label`, `useLabelHost` and `damp`. From `commitgraph/`: `GraphCanvas`, `Arrow`, `FocusPad` and `CardSlab`. `CardSlab` is a plain block with a size and a colour, so it can be a tier or a layer. The commit blocks are about Git and are not used.

**Loading**: `React.lazy`, only when the learner chooses 3D. three.js never reaches the entry bundle, and `manualChunks` gets no rule for it. While 3D loads or if it fails, the 2D view shows. Without WebGL, the 3D button is disabled. Switching keeps the beat and the chosen path.

## The shell and the files

**The shared shell of #354 fits without a change.** I read `ScenarioShell`, `ScenarioPanels`, `useScenarioPlayback`, `StoryCaption` and `StoryControls` on `origin/refactor/scenario-shell`:

| Needed here | In the shell |
|---|---|
| One choice, two endings, "Try the other path" | Yes |
| Several entries on one beat, all marked as current | Yes, `TranscriptEntry[]`. Entries without a command show their `action` |
| No prompt | Yes, `prompt=""` |
| A 2D/3D switch | Yes, in `headerAside`. The scenario brings the switch, the viewer box and the lazy view itself |
| Only one full-screen button in 3D | Yes, `fullscreenButton={view === '2d'}`. In 3D it is in the toolbar |
| Colour | Yes, `accent="indigo"` |
| Option buttons of at least 44px | Yes, unless `compactOptions` is set |
| Text below, only on an ending | Not in the shell. The section places it under the shell and reads `playback.atEnding`, as #280 does |

The Git scenario has its own 2D/3D switch and fallback, because it is orange. This one uses the shared `useViewChoice`, `ViewToggle` and `View3DBoundary`, as the Event Loop story does.

The viewer box is `mx-auto aspect-[590/418] w-full max-w-[640px]` in 2D from `sm` up, without a fixed height on a phone, and `h-[420px] w-full sm:h-[500px]` in 3D. In full screen it is `h-[75vh]`.

Its intro line: "A scenario with one choice point. The numbers are made up for this example, so that you can check them in your head."

| File | |
|---|---|
| `src/features/systemdesign/utils/theNewsletterAtNoonScenario.ts` and `.test.ts` | new |
| `src/features/systemdesign/utils/theNewsletterAtNoonSim.ts` | new, only for the tests |
| `src/features/systemdesign/components/sections/TheNewsletterAtNoonScenario.tsx` and `.test.tsx` | new |
| `src/features/systemdesign/components/visualizations/2d/TheNewsletterAtNoon2D.tsx` | new |
| `src/features/systemdesign/components/visualizations/2d/theNewsletterAtNoonGeometry.ts` and `.test.ts` | new |
| `src/features/systemdesign/components/visualizations/3d/TheNewsletterAtNoon3D.tsx` and `.test.tsx` | new |
| `src/features/systemdesign/components/visualizations/3d/theNewsletterAtNoonLayout.ts` and `.test.ts` | new |
| `src/shared/components/viz/`: `ScenarioShell`, `ScenarioPanels`, `useScenarioPlayback`, `StoryCaption`, `StoryControls`, `storyLayout`, `ScenarioGallery`, `ViewToggle`, `View3DBoundary`, `Viewer3DToolbar`, `ViewerHints` | reused |
| `src/shared/hooks`: `usePhoneScreen`, `useStoryViewer`, `useViewChoice`, `useReducedMotion` | reused |
| `src/shared/viz3d/` | reused, see "The 3D view" |
| `S/Visualization.tsx`, `S/ScalingStrategies.tsx`, `quiz-banks/systemdesign.quiz.json` | changed |
| `src/shared/components/viz/ScenarioGallery.tsx`, line 70 | changed only if nobody has done it yet, see below |
| `docs/3D-Visualization-Standard.md` | one new row in "Shipped 3D views", in the 3D pull request |
| `src/features/systemdesign/components/visualizations/2d/ScalingVisualization2D.tsx` | deleted (688 lines) |

### Order of the pull requests

1. **#354**, the shared shell.
2. **The Backend corrections of #281, then the System Design corrections.** Both change `S/ScalingStrategies.tsx`: #281 line 288, this one lines 88 to 117, 271, 298, 310 and 370. The lines are apart, so any order can be merged, but one after the other is easier to review. No open pull request changes a System Design page, the report or its quiz bank.
3. **This spec**, approved on 2026-12-29.
4. **The scenario**: beat model, then the 2D view with the page changes, the deletion and the quiz, then the 3D view.

**With the #281 story:** neither needs the other. Both 3D views use the same places for the tiers. Whoever comes second moves these places (the rows' z, the columns' x, widths and depths, and the camera direction) into one three-free file in `src/shared/viz3d/`, and both read them from there. A feature never imports from another feature.

## What changes on the pages

### Visualization

`S/Visualization.tsx` gets its first gallery, in the same way as the Git page:

- A list `SYSTEM_DESIGN_SCENARIOS` with one entry: `...SCENARIO`, the number of choice points counted from `SCENARIO_PATHS` (1), and the component `TheNewsletterAtNoonScenario`.
- `<ScenarioGallery scenarios={SYSTEM_DESIGN_SCENARIOS} />` is the first thing on the page, above `SectionLayout`. The hero and the C4 part stay below it, unchanged.

Summary for the card: "A newsletter brings four times the usual traffic, and half of all requests fail. A second server does not help. Find the machine that is full, choose a fix, and see where it is weak."

Deep link: `/systemdesign?section=Visualization&scenario=the-newsletter-at-noon`

`ScenarioGallery.tsx`, line 70, says "Follow a whole workflow with a team, step by step, and choose what happens next." The approved specs for #272, #276 and #280 change this to "Follow a whole workflow step by step, and choose what happens next." Both texts fit here. If this scenario is built first, it makes the change.

### Text below the scenario

Only on an ending, because the takeaway gives away the choice:

- The takeaway.
- "All numbers are assumptions for this example. Your own shop has others, so measure first."
- "The larger machine is the right choice if there is little time, if the growth fits a larger machine, if a stop at night does no harm, or if a cache cannot help: for writes, or when everyone asks for something else."
- "Four times the cores answer four times the queries only if the processor is the limit. If the disk, locks or memory are the limit, more cores help little."
- "How long the change to a larger machine takes depends on the system. Plan for a time without a database."
- "A hit rate of 80% is neither typical nor measured. In this example, the cache path needs more than 50%."
- "Giving up after 2 seconds is a setting. Without a limit, requests would wait longer and longer."
- "Real machines often get even slower when they are overloaded. This example leaves that out."
- "A real load balancer needs some failed checks before it notices that a server has stopped. Until then, some requests fail."

### Scaling Strategies

In `S/ScalingStrategies.tsx`:

| Line | Current text | New text |
|---|---|---|
| 6 | `import ScalingVisualization2D from '../visualizations/2d/ScalingVisualization2D';` | `import { Link } from 'react-router-dom';` |
| 158 | `{/* Interactive Scaling Visualization */}` | `{/* Link to the traffic spike scenario */}` |
| 160 | `Interactive Scaling Demonstration` | `When More Servers Do Not Help` |
| 162 | `Experience the difference between vertical and horizontal scaling. Adjust the load slider to see how each strategy handles increasing demand, and observe the impact on performance, cost, and architecture.` | `Follow a shop through a traffic spike, find out which machine is full, and choose how to scale.` |
| 166 | `<ScalingVisualization2D />` | A `Link` to the deep link above: "Open the scenario: The newsletter at noon" |
| 564 | `title="Interactive Scaling Demo"` | `title="The newsletter at noon"` |
| 565 | `description="Visualize scaling strategies in action"` | `description="A traffic spike, step by step"` |
| 567 | `onClick={() => navigateToSection('Interactive Scaling Demo')}` | Opens the deep link above |

**Autoscaling**, one new sentence above the box "Scaling Decision Framework" (line 128): "Autoscaling adds servers by itself when the load rises, but it reacts with a delay, and it does not help if another part, such as the database, is the bottleneck."

The text on read replicas and sharding (lines 443 to 541) stays. `Sidebar.tsx` and `moduleNavigation.ts` do not change. No Playground example, because the scenario is about machines, not about one program.

## Checked: does anything else become wrong or break?

- **Tests.** The System Design module has no tests today, and no test names the tool. `ScenarioGallery.test.tsx` uses its own entries.
- **Imports.** Only `S/ScalingStrategies.tsx` imports `ScalingVisualization2D`.
- **What learners lose** with the tool: its pictures of sharding, replication and "hybrid", and four company examples. Two of those are wrong. Sharding, read replicas and CQRS stay as text.
- **Quiz.** No question describes the tool. q17 scales the part that is the bottleneck, as here. q07 is about uneven servers and sessions, which this scenario does not have. q10 separates reads from writes, a third way that this scenario does not mention. q11, q25 and q28 agree with the second path.
- **#281.** Both say: the server asks the cache first and then itself asks the database, the cache is shared, and a load balancer usually takes turns. Here, too, a hit is not a shorter trip in depth. Both keep a result for 60 seconds. #281 deletes it after a change. This scenario changes no product, so its text says "up to a minute old".
- **DevOps.** After no. 28, Cloud Architecture and this scenario agree.
- **Progress.** The scenario earns nothing. The box "Module Progress" goes with the corrections.
- **Home** (`src/pages/Home.tsx`) says "96+" and "103+" visualizations. One tool goes and one scenario comes, so the total stays.
- **Bundle.** three.js is loaded only with 3D. System Design had no 3D view before, so check after the build that `WebGLRenderer` is only in the lazy chunk.

## Quiz

Two questions for `quiz-banks/systemdesign.quiz.json`. The bank ends at `systemdesign-q31`. Both are single-choice and reference exact labels in `moduleNavigation.ts`. Neither uses this scenario's shop or its numbers.

**systemdesign-q32** (`advanced`)

- Scenario: "A ticket site answers 80 requests per second, however many arrive. Its two app servers are 30% busy. The CPU of its database is 100% busy, and every request needs the database. The team adds two more app servers."
- Prompt: "What happens to the number of answers per second?"
- Options:
  1. "It doubles, because there are twice as many servers"
  2. **"It stays at about 80, because the database is the limit"** (correct, index 1)
  3. "It rises by 30%, the part of the servers that was busy"
  4. "It falls to 40, because each server gets half as many requests"
- Explanation: "The app servers have time left, so they are not the bottleneck. Every request still waits for the same full database, and it can do no more than before. The new servers only share the same work, so each of them is less busy. To get more answers, the database needs more capacity or fewer queries."
- Tags: `bottleneck`, `horizontal-scaling`, `database-scaling`, `utilization`
- References: `Scaling Strategies`, `Visualization`

**systemdesign-q33** (`advanced`)

- Scenario: "A news site gets 300 requests per second. Its database can answer 90 queries per second. A shared cache answers 60% of the requests. Every other request needs one query."
- Prompt: "Is that enough?"
- Options:
  1. "Yes, because the cache answers more than half of the requests"
  2. "Yes, because only 60 queries per second remain"
  3. **"No, 120 queries per second remain. At least 70% must come from the cache"** (correct, index 2)
  4. "No, because a cache never takes work off a database"
- Explanation: "60% of 300 are 180 requests, so 120 queries per second still reach the database, more than its 90. At 70%, 90 remain, which is just enough. A real team wants more than that, because at exactly 90 the database is full all the time and every small peak has to wait."
- Tags: `caching`, `hit-rate`, `capacity`, `database-scaling`
- References: `Scaling Strategies`, `Visualization`

**Simulated, 50 identical runs each:**

| Question | Run | Result |
|---|---|---|
| q32 | 200 requests per second, 3 ms on the app server, 2 cores with 25 ms per query. Two app servers | 80 answers per second, the servers 30% busy, the database 100% |
| q32 | The same with four app servers | 80 answers per second, the servers 15% busy |
| q33 | 300 requests per second, 9 cores with 100 ms per query, a hit rate of 60% | 36 errors per second, the database 100% busy |
| q33 | The same with 70% | No errors, the database 100% busy, 0.5 seconds per answer |
| q33 | The same with 80% | No errors, 61 queries per second, 24 ms per answer |

## Deliberately left out

- **Autoscaling as a path.** It would add app servers, and beat 6 shows what that does. One sentence on Scaling Strategies names it.
- **Read replicas, sharding and queues.** Scaling Strategies has them as text. They are other ways to give the database less work.
- **A second database machine as a standby.** It would shorten the minute without a database. A real team would think of it.
- **Both fixes together**, which is what many teams end up with.
- **Costs.** No source was found that fits both options.
- **Sessions in the memory of one server.** This shop has none. #281 leaves them out too.
- **Connection limits of the database** and pool sizes, except in the table of sensitivity.
- **Visitors who reload the page**, retries, and shedding load early.
- **Many misses for one product at once**, and merging them into one query. In this example it is two queries.
- **How to delete a cached result after a change.** #281 shows it.

## Claim sources

"Run" is a simulation from "Checked on 2026-12-29". All documents were read on 2026-12-29.

| Beat | Claim | Source |
|---|---|---|
| all | Every number | Run. It follows from the assumptions and does not measure a real system |
| main 1 | A query keeps one core busy | Assumption. PostgreSQL uses one process for each connection ([PostgreSQL connections]). A parallel plan could use more |
| main 2, 3 | Requests that arrive faster than they are answered wait, and the time per answer grows | [SRE cascading failures], "Queue Management". Run |
| main 3, 4 | 200 waiting = 100 per second × 2 seconds | [Little]. Run |
| main 4 | Giving up after a time limit is a setting | [node-postgres pool]: `connectionTimeoutMillis`, "By default this is 0 which means no timeout" |
| main 5 | A new server gets requests only when it is ready | [ALB health checks] |
| main 6 | A load balancer takes turns | [nginx]: "it defaults to round-robin". [ALB algorithm]: "The default routing algorithm is round robin" |
| main 6, 7 | More app servers do not help a full database | [Azure autoscaling]: "Identify the bottleneck before adding compute capacity. A database, message broker, or downstream API might limit throughput even when more compute instances are available." Run |
| main 7 | Measure every machine, and what waits for it | [Gregg]: "For every resource, check utilization, saturation, and errors." |
| scale-up 1 | A larger machine often means a stop | [EC2 resize], "You must stop". [RDS settings]: "Downtime occurs during this change". [Azure autoscaling]: "Vertical scaling often requires making the system temporarily unavailable" |
| scale-up 3 | More cores let more queries run at once; one query on one core is not faster | Inferred from [PostgreSQL connections] and [PostgreSQL parallel]. Run |
| scale-up 4, 5 | One machine is a common point of failure | [AWS reliability]: distribute requests across smaller resources "to ensure that they don't share a common point of failure". Run |
| scale-out 1 | The server asks the cache, then the database, and stores the result with a time limit | [ElastiCache strategies], "Lazy loading" and "Adding TTL" |
| scale-out 2 | A result that is not in the cache yet costs a query | [ElastiCache strategies]. The 32 is a Run |
| scale-out 3 | The cache does the work, not server B | Run with one app server |
| scale-out 4 | The load balancer sends requests only to healthy servers | [ALB health checks]: after `UnhealthyThresholdCount` failures in a row, it "takes the target out of service". "At once" is this example's assumption |
| scale-out 5 | Without the cache, the load goes back to the database | [Caching challenges]: "During an extended cache outage, this will cause an atypical spike in traffic to the downstream service". [SRE cascading failures]: "a service using a capacity cache cannot sustain its expected load under an empty cache" |
| scale-out 6 | A result can be old until it expires | [ElastiCache strategies], "Stale data" |
| Page | Overloaded machines get slower still | [Load shedding]: "their performance starts degrading even more rapidly" |
| Page | Autoscaling reacts with a delay | [Azure autoscaling]: "Autoscaling isn't an instant solution." [EC2 Auto Scaling]: metrics every five minutes by default, or every minute |

[ALB algorithm]: https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html
[ALB health checks]: https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html
[AWS reliability]: https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/design-principles.html
[Azure autoscaling]: https://learn.microsoft.com/en-us/azure/architecture/best-practices/auto-scaling
[Brewer]: https://www.infoq.com/articles/cap-twelve-years-later-how-the-rules-have-changed/
[Caching challenges]: https://aws.amazon.com/builders-library/caching-challenges-and-strategies/
[EC2 Auto Scaling]: https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html
[EC2 resize]: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/change-instance-type-of-ebs-backed-instance.html
[ElastiCache strategies]: https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html
[Fowler and Lewis]: https://martinfowler.com/articles/microservices.html
[Gregg]: https://www.brendangregg.com/usemethod.html
[Little]: https://doi.org/10.1287/opre.1110.0940
[Load shedding]: https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/
[Netflix]: https://about.netflix.com/en/news/completing-the-netflix-cloud-migration
[nginx]: https://nginx.org/en/docs/http/load_balancing.html
[Node.js cluster]: https://nodejs.org/docs/latest-v26.x/api/cluster.html
[Node.js event loop]: https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop
[node-postgres pool]: https://node-postgres.com/apis/pool
[PostgreSQL connections]: https://www.postgresql.org/docs/18/connect-estab.html
[PostgreSQL parallel]: https://www.postgresql.org/docs/18/how-parallel-query-works.html
[PostgreSQL transactions]: https://www.postgresql.org/docs/18/tutorial-transactions.html
[RabbitMQ queues]: https://www.rabbitmq.com/docs/queues
[RabbitMQ TTL]: https://www.rabbitmq.com/docs/ttl
[RDS settings]: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ModifyInstance.Settings.html
[SRE cascading failures]: https://sre.google/sre-book/addressing-cascading-failures/

## UNSOURCED

- Until the corrections pull request adds the proposed text, waiting requests, the bottleneck, the hit rate and the stop for a larger machine are outside the report. They rest on the documents above and the simulations.
- **Every number of the example.** The shop, Sam, the newsletter and the clock times are made up.
- **How long the change to a larger database machine takes.** No duration was established, so none is given.
- **What hit rate is typical for a shop**, and how often a cache or a database is away.
- **How much slower a real overloaded machine gets.** The source says that it happens, not how much.
- **When exactly the larger machine is the better choice.** The list below the scenario is a judgement that follows from the sources and the runs.
- How common the wrong ideas under "Aha beats" are.

## Approved decisions

The owner approved these with the spec on 2026-12-29:

1. **The load balancer and the cache show what they do, and not a percentage.** The example gives these two no limit, so a percentage would be invented. The app servers and the database show how busy they are.
2. **The corrections pull request also takes the one mistake found while writing this spec**, "Cache Invalidation Patterns" in `S/CaseStudies.tsx`, line 486. It is the same as no. 13. Otherwise two pages name the same list differently.
3. **All waiting requests stand in one shared row.** This makes the numbers before and after the second server exactly equal, and 200 = 100 × 2 can be checked by hand. With a pool for each server, as in a real app, there are more errors for two seconds, and an answer then takes 2.4 seconds, not 2.2. The spec says so under "What is simplified".
