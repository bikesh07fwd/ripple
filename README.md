# Ripple

**See what else breaks when one service goes down.**

Small teams often don't know which services depend on each other until something fails. Ripple maps those dependencies, simulates an outage, and shows what goes down, what gets worse, who owns it, and why.

![Simulating a RabbitMQ outage](docs/images/simulation.png)

## Features

- **Accounts:** register and log in. You can only see your own projects.
- **Services and dependencies:** each service has an owner and a criticality. Each dependency is *hard* (cannot work without it) or *soft* (works, but worse).
- **Scan a project:** pick a folder on your computer, or give the address of a public GitHub repository. AI finds its services and links.
- **Import:** paste a `docker-compose.yml`. For both, you check a preview before anything is saved.
- **Outage simulation:** click a service to see which others are down, degraded or unaffected, the owners affected, and the path the failure took.
- **Search:** press Ctrl+K to open any project, or to take down any service in any project.
- **Risk ranking:** Ripple simulates every service failing and ranks them by how much each one breaks.
- **AI summary:** explains the system, its biggest risks and what to improve first.

![Import preview with a hard/soft conflict](docs/images/import.png)

## How to use it

1. **Create a project** for your app.
2. **Add its services:** scan a GitHub repository or a folder, paste a compose file, or type them in.
3. **Check the links:** hard or soft, and who owns each service.
4. **Click a service** to simulate its outage, and see what breaks and why.
5. **Plan the fix:** use the risk ranking and the AI summary to decide what to improve first.

## Tech stack

| Part | Tools |
|---|---|
| Client | React, Vite, React Router, React Flow (graph), dagre (layout) |
| Interface | Plain CSS, Motion (animation), Radix UI (tabs, dialogs), cmdk (search), Sonner (messages), Lucide and Simple Icons |
| Server | Node.js, Express, Mongoose, Zod, js-yaml, bcrypt, JSON Web Tokens, AI SDK with DeepInfra |
| Database | MongoDB |
| Tests | Vitest, Supertest, mongodb-memory-server-core, React Testing Library |

## Architecture

```mermaid
flowchart LR
  subgraph Client [React client]
    Pages[Pages and components] --> ApiClient[api/client.js]
  end
  subgraph Server [Express server]
    Routes[Routes and middleware] --> Controllers --> Services
    Services --> Models[Mongoose models]
    Services --> Domain["Domain: impact engine, ranking, compose parser"]
  end
  ApiClient -- JSON over HTTP --> Routes
  Models --> DB[(MongoDB)]
```

- **Middleware** checks the login token, then that the project belongs to the user, then the request body.
- **Services** hold the business rules and database queries.
- **Domain** code is plain functions. It knows nothing about Express or MongoDB, so it is easy to test.

## Run it on your computer

You need Node.js, and Docker (or see "Without Docker" below).

| To do this | Node.js version |
|---|---|
| Run the app | 22.12 or newer |
| Run the server tests | 22.12 or newer (not 23 or 25) |
| Run the client tests | 24.15 or newer (not 25), or 22.22.2 or newer on the 22 line |

Only the client tests need 24.15. Their test browser, jsdom, sets that limit. With an older version, `npm ci` in `client` prints "Unsupported engine" warnings, but the app still runs. **Node 24.15 or newer on the 24 line covers everything.**

**1. Start MongoDB**, in the root folder:

```sh
docker compose up -d
```

**2. Start the server**, in a second terminal:

```sh
cd server
npm ci
cp .env.example .env
```

Open `server/.env` and set `JWT_SECRET` to a long random value. This command prints one:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Then add the demo data and start:

```sh
npm run seed
npm run dev
```

**3. Start the client**, in a third terminal:

```sh
cd client
npm ci
npm run dev
```

Open http://localhost:5173 and log in with `demo@ripple.example` / `ripple-demo`, or create your own account.

The seed is safe to run again. It adds what is missing and never changes existing data.

### Without Docker

After `npm ci` in `server`, run this in its own terminal instead of step 1. The first time, it downloads MongoDB, which is large (882 MB on Windows). The data is lost when you stop it.

```sh
cd server
node -e "import('mongodb-memory-server-core').then(m => m.MongoMemoryServer.create({ instance: { port: 27017 } })).then(() => console.log('MongoDB ready'))"
```

## How the AI summary works

1. The impact engine simulates every service failing. The AI does not calculate anything.
2. The server sends service names, criticality, links and the worst outages to the AI. Owners are not sent, because they can be names of people.
3. The answer is [cleaned](server/src/domain/projectSummary.js): a service that is not in the project is left out, and the numbers next to each risk come from the engine.
4. The answer is saved. The same map gives the same summary for free, for up to 30 days. After an edit, you can ask for a new one.

A summary needs `DEEPINFRA_API_KEY`, and it counts towards the same daily limits as a scan. To keep it cheap, the prompt says each thing once (services that break the same others share one line) and the answer has word limits. In tests with 4 to 34 services, one summary used 500 to 700 tokens in total, cost $0.0002 to $0.0004 and took about 7 seconds.

## How the project scan works

1. The browser reads the folder, or [downloads the useful files](client/src/utils/readGithubRepo.js) of a public GitHub repository. Nothing is cloned. It never opens `.env`, and it skips folders such as `node_modules`.
2. If there is a compose file with `depends_on` that also builds the project, it is used as it is. This is free, so the AI is not asked.
3. If not, [collectClues.js](client/src/utils/collectClues.js) makes a short list of **names**: folders, libraries, environment variables and web hosts. Code and the values of variables are not sent.
4. The server sends this list to an AI model (`XiaomiMiMo/MiMo-V2.6-Pro` on DeepInfra), and then [cleans the answer](server/src/domain/serviceDetection.js): names must be valid, and links must join known services.
5. The result is compose text. You can edit it, and the normal import checks and saves it.

If the AI fails, or the server has no key, [simple rules](client/src/utils/detectServices.js) are used instead and the page says so.

**What keeps the cost low:** the input is only names (about 600 tokens for the projects we tried), the model's "thinking" is off, the same project is answered from the database for 30 days, and there is a daily limit (20 AI requests per user, 500 in total). The small projects we measured cost $0.0003 to $0.0005 per scan. A very large one ([Dub](https://github.com/dubinc/dub), 33 services) cost $0.002.

To turn it on, add a [DeepInfra](https://deepinfra.com) key to `server/.env` as `DEEPINFRA_API_KEY`.

## API

All paths start with `/api`. Everything except `/auth` needs the header `Authorization: Bearer <token>`.

| Method | Path | What it does |
|---|---|---|
| POST | `/auth/register` | Create an account and get a token |
| POST | `/auth/login` | Get a token, valid for 1 day |
| GET | `/overview` | Get all your projects with their graphs and riskiest service |
| GET | `/projects` | List your projects |
| POST | `/projects` | Create a project |
| GET | `/projects/:projectId` | Get a project with its services and dependencies |
| DELETE | `/projects/:projectId` | Delete a project and everything in it |
| POST | `/projects/:projectId/services` | Add a service |
| PATCH | `/projects/:projectId/services/:serviceId` | Edit a service |
| DELETE | `/projects/:projectId/services/:serviceId` | Delete a service and all of its links |
| GET | `/projects/:projectId/services/:serviceId/impact` | Simulate this service failing |
| POST | `/projects/:projectId/dependencies` | Add a dependency |
| DELETE | `/projects/:projectId/dependencies/:dependencyId` | Remove a dependency |
| POST | `/projects/:projectId/import/detect` | Find services with AI, from a list of names |
| POST | `/projects/:projectId/import/preview` | Check a compose file without saving |
| POST | `/projects/:projectId/import` | Import a compose file |
| GET | `/projects/:projectId/risk-ranking` | Rank services by impact |
| POST | `/projects/:projectId/summary` | Get an AI summary of the risks and improvements |

Every error looks like this:

```json
{ "error": { "code": "DUPLICATE_LINK", "message": "This dependency already exists", "details": [] } }
```

Another user's project returns 404, the same as one that does not exist, so its existence is never revealed.

## How the impact engine works

"A depends on B" means that a failure in B can affect A.

| B is | Link | A becomes |
|---|---|---|
| down | hard | down |
| down | soft | degraded |
| degraded | hard | degraded |
| degraded | soft | unaffected |

1. The failed service is marked down and put in a queue.
2. Ripple takes a service from the queue and applies the rules to everything that depends on it.
3. If a service gets **worse**, it saves the new status and path, and that service joins the queue.
4. It stops when the queue is empty.

A status can only get worse twice (ok → degraded → down), so this always stops, even when services depend on each other in a circle. A service that was degraded and later goes down is processed again, so everything after it is corrected too.

There is a step-by-step example in [docs/impact-engine.md](docs/impact-engine.md).

## Tests

```sh
cd server && npm test
cd client && npm test
```

- **Server (135 tests):** the impact engine, ranking, compose parser, AI scan and AI summary (with a fake AI, so tests are free), plus every API route against a real MongoDB running in memory. Every project route is tested with another user's account and with no login.
- **Client (51 tests):** scanning a folder or a GitHub repository, including that no secrets are sent, old replies arriving late, changes made in another tab, expired logins, and links that avoid other boxes.

The client tests also use the server's compose parser, so run `npm ci` in both folders first.

The first server test run downloads MongoDB if it is not on your computer yet (882 MB on Windows).

There are no automated browser tests in this repo. The full flow was checked in Chrome with a temporary script during development.

## Trying it on a real project: Apache Airflow

Ripple was tested with the [official docker-compose.yaml of Apache Airflow](https://github.com/apache/airflow/blob/572f57299d2431d0d5a4bd485cc55c528c856484/airflow-core/docs/howto/docker-compose/docker-compose.yaml) (Apache-2.0 licence). The file is not copied into this repo.

![Apache Airflow in Ripple](docs/images/airflow.png)

It imported without changes: **10 services and 23 dependencies**, most of them shared through YAML merge keys (`<<`).

| If this fails | Others down |
|---|---|
| postgres | 8 |
| redis | 8 |
| airflow-init | 6 |
| airflow-apiserver | 1 |

**What this teaches:** `depends_on` describes the order in which services *start*. `airflow-init` runs once and then exits, so it "failing" later would not really take 6 services down. After an import, check the links and correct the ones that only matter at startup.

A second file did not work. The [OpenTelemetry Demo](https://github.com/open-telemetry/opentelemetry-demo/blob/a361d0079be62ebd375be2b9655623b232dec9c2/compose.yaml) was rejected with "Line 732: deficient indentation". See "Known limitations" below.

## Deploy with Render and MongoDB Atlas

In production, Express also serves the built client, so you need only one web service. These steps have not been tried on Render itself. The same build and start commands were tested locally.

1. **Atlas:** create a cluster and a database user, then copy the connection string. Add a database name to it, such as `/ripple`.
2. **Render:** create a **Web Service** from this repository, and leave the root directory empty.
3. Set the **build command**. `--include=dev` is needed because Vite is a development dependency.
   ```sh
   npm ci --prefix client --include=dev && npm run build --prefix client && npm ci --prefix server
   ```
4. Set the **start command**:
   ```sh
   npm start --prefix server
   ```
5. Add these **environment variables**. Render sets `PORT` itself.

   | Name | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `NODE_VERSION` | `24.19.0` |
   | `MONGODB_URI` | your Atlas connection string |
   | `JWT_SECRET` | a new long random value |
   | `DEEPINFRA_API_KEY` | optional, for AI scans and summaries |

6. **Atlas network access:** allow the outbound IP ranges that Render shows for your service.

A free Render service sleeps after 15 minutes without visitors, and the next visit takes about a minute. The demo password is public, so only seed a deployment that is meant to be a demo.

## Known limitations

- **Imported links are a starting point, not proof.** `depends_on` describes the order in which services start. It does not prove that one service needs another while running, and it can miss links that do matter. Review every imported link: remove the ones that only matter at startup, correct hard or soft, and add what is missing. Imported services have the owner "unassigned" until you edit them.
- **A scan can be wrong.** The AI sees only names, so it can miss a service, name one twice, or choose hard instead of soft. That is why you check the result first. Scanning a folder needs Chrome or Edge on a computer.
- **A summary is advice, not proof.** The AI sees only the map. It cannot know which copies, caches or fallbacks you already have.
- **GitHub scans have limits.** Only public repositories work, about 60 scans per hour (GitHub's limit without a login). In a large repository, at most 100 library lists and 150 code files are read, so some services may be missed. A branch name with a `/` in a link does not work.
- **Some compose files are rejected.** js-yaml 5, the YAML parser Ripple uses, is strict about indentation. It rejects the OpenTelemetry Demo file linked above with "Line 732: deficient indentation", because a closing `]` is level with its key. js-yaml 4 accepts that file. Indenting the bracket fixes it.
- **Links can still cross boxes** when services depend on each other in a circle, or after you drag a box.
- **The graph is small on a phone** until you zoom in. The results and ranking are readable.
- **The import limit is per file** (100 KB, 200 services, 1,000 links). There is no limit for a whole project.
- **No login rate limit,** so passwords can be guessed repeatedly.
- **Logging out does not cancel the token** on the server. It stays valid for up to 1 day. It is kept in localStorage, which injected scripts could read.
- **No database transactions.** If the server stops halfway through an import, some services may be saved without their links. Importing the file again adds the rest.

## AI development experience

This project was built with AI tools:

- **Claude Code** was used for planning, implementation, tests, and checking Code0's answers.
- **Code0** (VS Code extension) was used to understand, review, debug and find missing tests in the working application.

### What I decided

AI tools wrote the code. The problem, the rules and the main choices came from me:

| Decision | Why it matters |
|---|---|
| **Two link types, hard and soft, with 4 impact rules** | A failed cache and a failed database are not the same outage. The rules were fixed before any code was written |
| **A worse status is processed again** | A service that is degraded first and goes down later must also update everything after it. A normal search that visits each service once gets this wrong |
| **Cycles are allowed** | Real systems have them, so the engine must handle them and still stop |
| **The impact engine is plain functions, without Express or MongoDB** | It can be tested without a server or a database. Its tests were written before the engine |
| **Preview before every import, and the project's own link type wins** | An import never silently changes something that the user has corrected |
| **AI instead of a growing list of rules for scans** | A fixed list always misses the next product. The list is now only the fallback |
| **Lowest possible AI cost** | "Thinking" is off, answers are saved, and prompts are short. A summary costs about $0.0003 |

### Four tasks done with Code0

| Task | How Code0 helped | How it was verified | Outcome |
|---|---|---|---|
| **1. Understand:** trace one outage simulation from the click to MongoDB and back | Explained the whole path in 11 steps, with the possible errors | Line numbers compared with the code, and 11 real requests sent to a test server | One status code was wrong. The check also led to a bug that Code0 had missed: an old click's error could appear above a newer result. Fixed in `c5400ac` |
| **2. Review:** impact engine and risk ranking | Found no wrong results, and pointed out repeated work in the ranking | All its inputs run through the real engine, plus an import with 20,000 links | Two of its examples were wrong. The slow case led to a limit of 1,000 links for each import, in `794373a` |
| **3. Debug:** a link passed behind an unrelated box | Found the real cause: the route from dagre was calculated but not used | Its fix tried in Chrome, and 300 random graphs measured | Its quick fix was rejected, because it made part of a box unclickable. Links now follow dagre's route, in `3fd2de8` |
| **4. Test:** find the 5 riskiest untested behaviours | Found two real gaps: a page crash, and a missing login page after a 401 | Four of the five reproduced in Chrome, and the fifth checked by breaking the code | Fixed in `1f6ef47` and `d03a695`, with tests. One more test added in `3efc1d1`. The other two needed no change |

Code0's replies were not accepted as they were, and some claims were wrong. [CODE0_LOG.md](CODE0_LOG.md) has the full record: what was asked, what was right, what was wrong, and who checked it.
