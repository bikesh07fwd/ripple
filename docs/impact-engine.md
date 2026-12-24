# How the impact engine works

Code: `server/src/domain/impactEngine.js`

The engine answers one question: if this service fails, what happens to every other service?

It is a pure function. It takes plain data, returns plain data, and knows nothing about Express or MongoDB.

## Link direction

"A depends on B" is stored as `source: A, target: B`.

The link points from A to B, but failure travels the other way. When B fails, we look for every service that depends on B.

## The 4 rules

These are in `getImpact(dependencyStatus, linkType)`. A depends on B.

| B is | Link | A becomes |
|---|---|---|
| down | hard | down |
| down | soft | degraded |
| degraded | hard | degraded |
| degraded | soft | ok (unaffected) |

When several links affect A, the worst status wins. From best to worst: `ok`, `degraded`, `down`.

## The algorithm

1. Mark every service `ok`, except the failed one, which is `down`.
2. Put the failed service in a queue.
3. Take the first service from the queue.
4. For each service that depends on it, use the 4 rules to find its new status.
5. If the new status is **worse** than the old one, save the status and path, then add that service to the queue.
6. Repeat from step 3 until the queue is empty.

The path is the path of the service that caused the change, plus the affected service. When a service gets worse, the new path replaces the old one, so it always explains the current status.

## Trace: "upgrades degraded to down"

`db` fails. The links are:

- `api` depends on `db` (soft)
- `cache` depends on `db` (hard)
- `api` depends on `cache` (hard)
- `web` depends on `api` (hard)
- `reports` depends on `api` (soft)

Each row shows the state **after** that step.

| Step | Taken from queue | What changed | db | cache | api | web | reports | Queue |
|---|---|---|---|---|---|---|---|---|
| 0 | (start) | db fails | down | ok | ok | ok | ok | db |
| 1 | db (down) | api degraded, cache down | down | down | degraded | ok | ok | api, cache |
| 2 | api (degraded) | web degraded | down | down | degraded | degraded | ok | cache, web |
| 3 | cache (down) | **api upgraded to down** | down | down | down | degraded | ok | web, api |
| 4 | web (degraded) | nothing | down | down | down | degraded | ok | api |
| 5 | api (down) | **web upgraded to down**, reports degraded | down | down | down | down | degraded | web, reports |
| 6 | web (down) | nothing | down | down | down | down | degraded | reports |
| 7 | reports (degraded) | nothing | down | down | down | down | degraded | (empty) |

`api` is taken from the queue twice: as `degraded` in step 2 and as `down` in step 5. Step 5 is what corrects `web` and reaches `reports`.

The path for `api` starts as `db → api`. In step 3 it becomes `db → cache → api`, because `cache` is the reason it is down.

## Why cycles terminate

A service joins the queue only when its status gets worse. Status only moves in one direction:

`ok → degraded → down`

So each service can get worse at most twice, and it joins the queue at most twice. With N services, the loop runs at most 2N times, whatever the links look like.

Example: A and B depend on each other with hard links, and A fails.

1. A is `down`, so B becomes `down` and joins the queue.
2. B is `down`, so the rules say A should be `down`. It already is, so nothing is added.
3. The queue is empty and the loop stops.

The failed service also stays `down`, because no status is worse.

## Why a visited-once BFS is wrong

A normal BFS (breadth-first search) handles each node once and then ignores it. It keeps the first answer it finds, but here the first answer may not be the worst one.

In the trace above, a visited-once BFS would do this:

1. `db` reaches `api` through the soft link. `api` is marked `degraded` and visited.
2. `cache` later shows that `api` should be `down`, but `api` is already visited, so this is ignored.

| Service | Visited-once BFS | Correct |
|---|---|---|
| api | degraded | down |
| web | degraded | down |
| reports | ok | degraded |

The outage would look smaller than it really is. Our rule is "process again if the status got worse", not "process once".
