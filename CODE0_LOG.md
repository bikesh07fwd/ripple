# Code0 log

Four activities done with Code0 on the finished app (commit `4ddf9ea`). The prompts were drafted with Claude Code. Each one told Code0 not to change any code.

"Checked by Claude Code" means that Claude Code read the code, ran it, or tested it in Chrome. Those are not my own checks. What I found by using the app myself is at the end.

---

## 1. Trace: one outage simulation, from click to colours

**Asked:** Follow one simulation from the click in `DependencyGraph.jsx`, through the server to MongoDB, and back until the graph shows its colours. List every check that can stop the request, with its status code.

**Code0 said:** An 11-step trace, the response JSON, where the page uses each part, and a table of possible errors.

**Right:**
- The whole path through the client and server, with correct line numbers.
- The request, `GET /api/projects/:projectId/services/:serviceId/impact`.
- The three 401 errors, and the 404 for another user's project.
- The three database queries: project, then services and dependencies together.

**Wrong or incomplete:**
- It said a badly formed *service* ID gives 400 `INVALID_ID`. It gives 404 `SERVICE_NOT_FOUND`. Only a bad *project* ID gives 400.
- It said an old click is "dropped silently". That was only true when the old request succeeded. If it failed, its error was still shown.
- It missed the 400 for a badly encoded URL.

**Checked by Claude Code:** Compared every line number with the code, and sent 11 real requests to a test server to see the status codes. Later reproduced the old-click error in Chrome.

**Outcome:** Checking this answer led to a bug that Code0 had not noticed: an old click's error could appear above a newer result. Fixed in `c5400ac`, with a test. The 400/404 difference was left as it is.

---

## 2. Review: impact engine and risk ranking

**Asked:** Look for wrong results, edge cases and slowness with 200 services in `impactEngine.js` and `riskRanking.js`. Give a concrete input for every claim.

**Code0 said:** The results are correct. Ranking is fast enough at 200 services, but the link map is rebuilt for every simulation.

**Right:**
- It found no wrong status or path, and testing its inputs did not find one either.
- Self-links, missing services, unknown services and the ranking order all behave as it described.

**Wrong or incomplete:**
- In example 2 it said service C stays degraded. With its own input, C goes down.
- In example 3 it followed a link in the wrong direction. Its input never reaches the cycle it was meant to test.
- It could not find a rule against duplicate links. There is one: a unique index, and a 409 error.
- It only considered about 3 links per service, so it missed the slow case.

**Checked by Claude Code:** Ran all of its inputs through the real engine in both link orders, and counted the operations. Also imported a 5.6 KB file that uses YAML aliases to create 20,000 links. Each ranking then took about 1 second, and another request had to wait up to 939 ms.

**Outcome:** An import is now limited to 1,000 links, in `794373a`, with a test. The link map is still rebuilt each time, because the gain is too small to notice in a normal project (38 ms to 29 ms).

---

## 3. Debug: a link passes behind an unrelated box

**Asked:** Why does the link from `orders` to `postgres` pass behind `payments`? Give the cause, evidence, the smallest fix, and what the fix could make worse.

**Code0 said:** dagre calculates a route around the boxes, but `layoutGraph.js` only keeps the box positions, so React Flow draws its own curve through `payments`. It suggested drawing links on top of boxes with `defaultEdgeOptions={{ zIndex: 1 }}`.

**Right:**
- The cause, including the unused route points from dagre.
- That its small fix would draw lines over the text, and that using dagre's points would be the proper fix.

**Wrong or incomplete:**
- The small fix has a side effect it did not mention. The invisible click area of the link covered 20% of the `payments` box, and clicking there did nothing.
- The link still crossed `payments` after the fix.
- It suggested that more spacing might hide the problem. None of the six larger spacings tried did.
- Using dagre's points exactly as given creates new overlaps. Only the middle points should be used.

**Checked by Claude Code:** Tried the fix in Chrome on a copy of the client. Also measured 300 random graphs: 265 had at least one link behind an unrelated box.

**Outcome:** Code0's fix was rejected, but its diagnosis was used. Links now follow dagre's middle points, in `3fd2de8`, with tests. There were no overlaps in 300 random graphs without cycles. A link that goes backwards in a cycle can still cross a box.

---

## 4. Missing tests: the 5 riskiest untested behaviours

**Asked:** Find the 5 riskiest behaviours without a test, mainly in the client, with proof that each is untested.

**Code0 said:**
1. The graph crashes if the results and the services do not match.
2. A double-click can send an action twice.
3. The protection against old replies is untested.
4. A 401 without a token does not show the login page.
5. The server has no check for self-links or duplicates.

**Right:**
- The client had no tests at all.
- 1 and 4 were real gaps, and more serious than it said. Both could already happen: 1 after deleting a service in another tab (the whole page went blank), and 4 after logging out in another tab.
- 3 was untested, although the code worked.

**Wrong or incomplete:**
- 2: a real double-click sent only one request. Only a script submitting twice at the same moment sent two.
- 3: its example mistake would not show the older result, as it said. No result would ever appear.
- 5: both checks exist and are tested in `dependencies.test.js`. Code0 said that it had not opened that file.

**Checked by Claude Code:** Reproduced 1 to 4 in Chrome. For 5, removed the self-link check in a copy, and an existing test failed.

**Outcome:** 1 was fixed in `1f6ef47` and 4 in `d03a695`, each with a test that failed before the fix. A test for 3 was added in `3efc1d1`. 2 and 5 needed no change.

---

## What I found by using the app myself

These are not Code0 results. I used the app with my own projects, and reported these problems. Each one was then fixed with Claude Code.

| What I saw | What changed |
|---|---|
| A new project was empty and did not explain what to do | It now shows three ways to add services |
| A scan of my Node.js project found only one service | Fixed rules were replaced by an AI scan, with the rules as a fallback |
| The map of a project with 34 services was one long, unreadable column | Large groups are now shown as a grid |
| The AI summary used more tokens than needed | A shorter prompt and answer use about half |

## What the four activities showed

- Code0 was good at explaining code and finding causes: the full request path in 1, and the unused route in 3.
- Its details were less reliable. All four answers had at least one wrong claim, so each one was tested before anything was changed.
- Checking its answers was useful in itself. It led to two problems that Code0 had missed: the old-click error in 1, and the slow import in 2.
