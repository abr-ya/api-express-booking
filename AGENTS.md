# AGENTS.md

Technical memo about the project for agents and developers. User documentation lives in `README.md`.

## 1. What this is and the current state

- A small REST API on Express + MongoDB (Mongoose) for hotel booking.
- Repository: `git@github.com:abr-ya/api-express-booking.git`, branch/history is linear, no CI.
- No tests, linter, or build. Verification is manual over HTTP only.
- **MongoDB (Atlas) is reachable and holds data.** Verified 2026-12-07: the SRV record `_mongodb._tcp.cluster0.4ajdzvq.mongodb.net` resolves (both via 8.8.8.8 and via the system resolver) to the shards `ac-xbmrqao-shard-00-0X.4ajdzvq.mongodb.net`; TCP port 27017 is reachable; `app.listen` comes up and `mongoose.connect` succeeds. The database holds ~9 hotels (cities Riga, Porto, Vilnius, Prague, Milan), 3 rooms, products, and users. An `NXDOMAIN` was previously recorded here — that was a transient DNS failure, not a deleted cluster. **Check availability instead of assuming it is missing.**
- `.env` exists locally but is not tracked by git (it is in `.gitignore`). Do not print secrets in chat/logs and do not commit them.
- `node_modules` is present after `npm install`; `package-lock.json` and `yarn.lock` are generated but ignored (both are in `.gitignore`).

## 2. Running

```bash
npm install          # yarn.lock exists, but yarn may not be installed
npm run dev          # nodemon index.js
npm start            # node index.js
```

Port **8800** is hardcoded in `index.js` (`app.listen(8800, ...)`).
The Atlas host is hardcoded:

```js
const mongo_url = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@cluster0.4ajdzvq.mongodb.net/`;
```

Connecting to the current cluster works — there is no need to change the connection string. An alternative for local development: replace `mongo_url` with a local MongoDB (`mongodb://127.0.0.1:27017/booking`) or move it into `MONGO_URI`.

`connect()` is called inside the `app.listen` callback; if the connection fails the promise rejects (an unhandled rejection), while the server is already listening on the port.

### Environment variables

| Variable | Purpose |
|---|---|
| `MONGO_USER` | MongoDB user |
| `MONGO_PASS` | MongoDB password |
| `SECRET` | JWT signing secret |

Template — `.env.spec`. `SECRET` in the current `.env` is short (10 characters) — replace it for real use.

## 3. Architecture

```
index.js                  express, cors(), cookieParser(), json(), routes, error middleware
routes/index.js           barrel: exports all route modules
routes/*.route.js         only maps URL → controller + middleware
controllers/*.js          business logic, try/catch + next(err)
models/*.js               Mongoose schemas, default export
utils/error.js            createError(status, message)
utils/verifyToken.js      verifyToken / verifyUser / verifyAdmin
controllers/constants.js  TYPE_IMAGES — hardcoded image paths for countByType
```

Style: ESM, imports with an explicit `.js`, named exports in controllers, default export in models and routers, 2-space indentation (except `Product.js`/`product.js` — those use tabs).

Responses: `res.status(...).json(...)`; errors — `next(createError(...))` inside `try`. The global error handler returns `{ success:false, status, message, stack }` and always exposes `stack`.

## 4. Models and relations

- `User`: `username` (unique), `email` (unique), `password` (hash), `isAdmin` (default false), `country`, `img`, `city`, `phone`, timestamps.
- `Hotel`: required `name`, `type`, `city`, `address`, `distance`, `title`, `desc`, `cheapestPrice`; `photos: [String]`, `rating` 0–10, `rooms: [String]` — **an array of string ObjectIds of rooms**, `featured` (default false).
- `Room`: `title`, `price`, `maxPeople`, `desc`; `roomNumbers: [{ number: Number, bookedDates: [Date] }]`, timestamps. Booking is addressed by `roomNumbers._id` (the subdocument id), not by `Room._id`.
- `Product`: `name`, `price`, `image`, timestamps.

`Hotel.rooms` and `Room` form a manual relation: creating/deleting a room synchronizes the array in the hotel. Populate is not used; `getHotelWithRooms` does `Promise.all(hotel.rooms.map(Room.findById))`.

## 5. Auth

- JWT payload: `{ id: user._id, isAdmin }`, **without `expiresIn`** — the token never expires.
- The token is accepted from `Authorization: Bearer <token>` or from the `access_token` cookie.
- On register/login the cookie is set with `httpOnly: true, secure: false`; the token is duplicated in the JSON body (`token`).
- `verifyToken`: no token → 401, invalid → 403. On success it sets `req.user`.
- `register` does `new User({ ...req.body, password: hash })` — **anyone can send `isAdmin: true`**.
- `login` looks up by `username` (not by email).

### Critical authorization bug

`verifyUser`/`verifyAdmin` call `verifyToken(req, res, next, callback)`, but `verifyToken` only accepts `(req, res, next)` and ignores the 4th argument. The role-check callback **never runs**; `next()` is called immediately after the token is validated. Result: admin endpoints are protected only by the presence of a valid token — the role is not checked. When fixing this, do not break the signature: either `verifyToken` must accept and invoke the callback, or `verifyUser`/`verifyAdmin` must call `verifyToken` themselves and check `req.user` after it.

## 6. API contracts (important not to break)

- Auth response: `{ details: { id, email, username }, isAdmin, token }`.
- `GET /api/hotels` returns an array **with `id` instead of `_id`** and without `__v`; every other response is a "raw" Mongoose document (with `_id`, `__v`, `createdAt`, `updatedAt`).
- `GET /api/hotels/countByCity?cities=a,b` — an array of numbers **in the order of the input cities**; only the first character is capitalized (`paris` → `Paris`), so `PARIS` yields 0. Without `cities` — the process crashes (see below).
- The `city` filter in `GET /api/hotels` is **case-insensitive** (a strict RegExp with the `i` flag), unlike `countByCity`, where `RIGA` yields 0 while `Riga`/`riga` yield 1. Do not confuse these two behaviors when editing.
- `GET /api/hotels/countByType` — an array in a fixed order: hotel, apartments, resorts, villas, cabins; items are `{ type, count, imgSrc }`, where `imgSrc` is hardcoded in `controllers/constants.js`.
- `GET /api/hotels/with-rooms/:id` — `{ ...hotel, rooms: [full Room documents] }`.
- `GET /api/users/:id` requires a token (the client sends `Authorization`).
- `GET /api/users/` is a placeholder — plain text `Hello from Users!`. There is no user listing endpoint.
- `PUT /api/rooms/booking/:id` — body `{ dates: [...] }`, pushes the dates into the `bookedDates` of the matched `roomNumbers` subdoc. **Note:** it uses `$push` without `$each`, so the submitted array lands in `bookedDates` as **a single nested element** (`[["2027-06-01","2027-06-02"]]`) rather than as two separate elements. A client reading `bookedDates` will get an array of arrays. Verified through Mongoose casting: `{"$push":{"roomNumbers.$.bookedDates":[...]}}` — `$each` is not substituted automatically.

Route order in `routes/hotels.route.js` matters: `countByCity`, `countByType`, `with-rooms/:id` are declared **before** `/:id`, otherwise they get captured as an id. When adding new static paths, put them above `/:id`.

## 7. Known bugs and risks

Full write-ups, rough priorities and proposed fixes for these items live in
`docs/techdebt.txt`. They are queued as `debt-` rows in the **Tech debt** table of
`openspec/backlog.md`; promote a row to `bug-` if a published spec later makes it a
requirement violation.

1. **Roles are not checked** — see the Auth section.
2. **`register` accepts `isAdmin`** from the body — privilege escalation.
3. **`GET /api/users/:id` returns the password hash** (`controllers/user.js`, `getUser`). `updateUser` strips it, `getUser` does not.
4. **`getUsers` is dead code**: `controllers/user.js` exports it, but `routes/users.route.js` imports only `updateUser`, `deleteUser`, `getUser` — so there is no `GET /api/users` listing at all. If it were ever wired up as written, it would return every user document **including the password hashes** (it does not strip `password` either). Delete it or fix it before exposing it.
5. **`updateUser` does not hash the password**: `$set: req.body` stores the password in plaintext; `isAdmin` can also be changed.
6. **`bookingRoom` has no authorization and no date-overlap check** — already-booked dates can be booked; it accepts an arbitrary array. Plus the write format: `$push` without `$each` → a nested array (see section 6).
7. **`getHotels`**: the filter `cheapestPrice: { $gte: min | 1, ... }` is a bitwise OR. `?min=50` yields `$gte: 51` (the string is coerced to an int, then `|1`); without `min` it yields `$gte: 1`. `max` defaults to 999. Do not replace it with `||` without understanding that the frontend may have come to rely on the current behavior — but it is clearly a bug.
8. **`countByCity`** does `req.query.cities.split(",")` outside of `try`; without `cities` this is a rejection in an async handler. Express 4 does not catch rejected promises → unhandled rejection → **the Node process dies entirely** (reproduced twice on Node 24: the server stops listening on 8800 and `nodemon` does not restart it — you need `touch index.js` or a manual restart). An unhandled endpoint: anyone can take the API down with a single request that omits `cities`.
9. **`getHotelWithRooms`** does not check `hotel === null`; for a non-existent id it returns 500 (`Cannot read properties of null`) instead of 404. Verified: `GET /api/hotels/with-rooms/000000000000000000000000` → 500.
10. **`createProduct`** rejects `price: 0` because of `!product.price`.
11. **`deleteHotel`** does not delete the related rooms and does not clean up references; `deleteRoom` deletes the room before updating the hotel, and the nested `catch` calls `next(err)`, after which `res.status(200)` still runs — a possible `ERR_HTTP_HEADERS_SENT`.
12. **CORS** is open to everyone (`cors()` without `credentials: true`), so cross-origin cookie auth will not work — the client is better off sending `Authorization`.
13. **No 404 handler** — an unknown path returns Express's HTML.
14. **No request body validation** except in `createProduct`; `createHotel`/`updateHotel` accept any field, including `rooms`.
15. **No tests, rate limiting, helmet, or JWT expiry.**

## 8. How to verify manually

MongoDB is reachable (section 1) and the server comes up with `npm run dev` / `npm start`. After starting:

```bash
curl -s http://localhost:8800/api/products
curl -s -X POST http://localhost:8800/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"tester","email":"t@example.com","password":"secret123"}'
curl -s "http://localhost:8800/api/hotels/countByType"
curl -s -X POST http://localhost:8800/api/hotels \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer <token>" -d '{...}'
```

**Do not call `GET /api/hotels/countByCity` without the `cities` parameter** — that kills the process (bug 8). It works with `cities`:

```bash
curl -s "http://localhost:8800/api/hotels/countByCity?cities=riga,porto"
```

Checking the DB without the server:

```bash
node --input-type=module -e '
import mongoose from "mongoose"; import dotenv from "dotenv"; dotenv.config();
const url = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASS}@cluster0.4ajdzvq.mongodb.net/`;
try { await mongoose.connect(url, { serverSelectionTimeoutMS: 10000 });
  console.log(await mongoose.connection.db.admin().ping());
} catch (e) { console.log(e.name, e.message); }
finally { await mongoose.disconnect().catch(()=>{}); }'
```

The expected result is `{ ok: 1 }` (the ping succeeds). If you ever get `querySrv ENOTFOUND`, that is a transient DNS failure rather than a "dead cluster": re-check with `nslookup -type=SRV _mongodb._tcp.cluster0.4ajdzvq.mongodb.net` and retry.

If the server has crashed (port 8800 is not listening), `nodemon` will not restart the process on its own after a crash. `touch index.js` in the project root helps.

## 9. Change rules

- Do not commit `.env`, `node_modules`, `package-lock.json` (the last one is in `.gitignore`).
- Wire up new routes through `routes/index.js` and `index.js`.
- Preserve the current response formats unless the task is about changing them: the frontend/tests may rely on `id` in the hotel list, `details` + `token` in auth, and the order and `imgSrc` in `countByType`.
- Wrap errors in async controllers in `try/catch` + `next(err)` (Express 4).
- When fixing auth, do not rename the middleware used in the routes (`verifyAdmin`, `verifyUser`).
- Models use a default export, controllers use named exports; imports carry `.js`.
- If `MONGO_URI` is added, keep backward compatibility with `MONGO_USER`/`MONGO_PASS` or update the README along with the code.
- Keep the route/controller/model separation and prefer focused fixes over broad refactors; reuse the existing helpers (`createError`) unless the architecture is being changed on purpose.
- Be careful not to overwrite unrelated user changes in this repo.

## 10. OpenSpec workflow and backlog

- Follow the full operating loop in `docs/openspec-workflow.md`: branch, proposal,
  per-stage commit approval, manual checks, archive, final branch + English summary.
- For a first/manual server deployment, use the universal playbook in
  `docs/manual-deployment.md`; its runbook is the input for a later automation change.
- OpenSpec is initialized in `openspec/` (`config.yaml`, `specs/`, `changes/`).
- `openspec/specs/` describes current behavior; `openspec/changes/` holds work in
  flight; `openspec/changes/archive/` holds completed changes.
- `openspec/backlog.md` is a planning index for **proposed** work. It is not an
  OpenSpec artifact and is not read by the CLI.
- Before proposing work: check the backlog, use its lowest unused ID for the
  matching prefix (`feature-`, `bug-`, `debt-`, `refactor-`, `research-`, `ops-`), and keep
  the same kebab name for the change directory, git branch, and proposal title.
- Update the backlog row to `In Progress` only when the change directory exists,
  and to `Done` only after archiving. `openspec list` is authoritative for what is
  active; fix the backlog if they disagree.
- Do not duplicate README/AGENTS/spec content in the backlog. Requirements, design,
  and tasks belong in the OpenSpec change artifacts.

## 11. Production VPS

- Host: `paris26`, Ubuntu 24.04.5 LTS, x86_64; shared with other applications.
- Service account: `deploy` (NOPASSWD sudo, SSH key only). App path:
  `/var/www/api-express-booking`.
- Runtime: Node.js 22.23.5, npm 10.9.9, pm2 7.1.4. Process name: `booking-api`.
  PM2 is per-user: run `pm2 ls` as `deploy` (or `sudo -iu deploy pm2 ls` from
  root); root's own PM2 daemon shows an empty list.
- App branch on the host: `ops-001-vps-bootstrap-and-first-deploy` until merged.
- Exposure: direct HTTP on port `8800`; no nginx, reverse proxy or redirect.
- Port table: `22/tcp` → sshd; `8800/tcp` → `booking-api`.
- Runtime config: server-local `.env` (`deploy:deploy`, mode `600`). Local
  `.env.deploy` stores host/user/key/path and is git-ignored; tracked docs use
  `<vps-ip>` placeholders.
- Atlas: a real query from the VPS succeeds, so the cluster's Network Access
  already permits this host; no extra allowlist entry was needed.
- pm2 startup unit `pm2-deploy` is enabled and `pm2 save` has run. Reboot
  survival is an optional improvement, not a verification gate.
- Firewall hardening is an optional improvement: `ufw` is not installed/enabled
  yet, so port `8800` is publicly reachable.
- Deploy, update, smoke-check and rollback commands live in `README.md`
  ("Production deployment (VPS)").

