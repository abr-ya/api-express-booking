# api-express-booking

REST API for a hotel booking service — a training analogue of Booking.com.
It lets you search hotels, browse rooms, book them, and lets an administrator manage hotels, rooms, and products.

## Features

- **Users**: registration, login by username/password, JWT authorization.
- **Hotels**: search with filters by city, price, and other fields, counters by city and by type, a hotel together with its rooms.
- **Rooms**: CRUD, linking to a hotel, booking dates.
- **Products**: a simple catalogue (name, price, image).
- **Roles**: regular user and administrator (the `isAdmin` flag).

## Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js (ESM, `"type": "module"`) |
| HTTP | Express 4 |
| Database | MongoDB + Mongoose 8 |
| Authorization | JWT (`jsonwebtoken`), passwords — `bcryptjs` |
| Misc | `cors`, `cookie-parser`, `dotenv` |
| Dev | `nodemon` |

## Quick start

### 1. Requirements

- Node.js 18+ (the project was written against 20–24)
- Access to MongoDB (MongoDB Atlas or a local server)

### 2. Install

```bash
npm install
# or
yarn
```

### 3. Environment variables

Copy the template and fill in the values:

```bash
cp .env.spec .env
```

```env
MONGO_USER=<MongoDB user>
MONGO_PASS=<MongoDB password>
SECRET=<secret used to sign JWTs>
```

> `SECRET` — any sufficiently long string, e.g. the output of `openssl rand -hex 32`.

### 4. Database

**Important:** the MongoDB host is hardcoded in `index.js`:

```js
mongodb+srv://${MONGO_USER}:${MONGO_PASS}@cluster0.4ajdzvq.mongodb.net/
```

The author's Atlas cluster is still up and reachable (verified 2026-12-07: the SRV record resolves and `mongoose.connect` succeeds), so in most cases it is enough to put your own database user credentials into `.env`. If you want to run against your own cluster instead, **replace the connection string** in `index.js`, or move it into a `MONGO_URI` environment variable.

For a local MongoDB the line becomes:

```js
const mongo_url = "mongodb://127.0.0.1:27017/booking";
```

### 5. Run

```bash
npm run dev    # nodemon, auto-restart
npm start      # plain run
```

The server comes up on **http://localhost:8800**.

## Tests

The API has a Vitest + Supertest characterization suite. Tests import the Express
app from `app.js` directly and do not start the production listener on port 8800.

Requirements:

- a local `.env` with `MONGO_USER` and `MONGO_PASS` (the same values used for
  local startup), or set `TEST_MONGO_URI` to a dedicated test database
  connection string;
- the default test database is `booking_test` on the Atlas cluster. The suite
  asserts that the connected database name contains `test` before clearing any
  collection and refuses to run against a non-test database;
- when `SECRET` is not set, tests use a test-only JWT signing secret.

Run the suite:

```bash
npm test          # run once
npm run test:watch # watch mode
```

Each test file connects to the test database, clears its collections between
tests and disconnects after finishing. The initial suite characterizes products,
auth and the global error envelope; hotels, users and rooms/booking tests are
added in follow-up changes.

## Production deployment (VPS)

Current target: a shared **Ubuntu 24.04** VPS running Node.js 22 LTS, pm2 and a
dedicated application port. The API is exposed directly on port `8800`; there is
no nginx, reverse proxy or port redirect.

Layout:

```text
/var/www/api-express-booking   # checkout owned by the deploy user
/home/deploy                   # service account; pm2 runs as this user
booking-api                    # pm2 process name
8800                           # dedicated public port
```

Runtime secrets (`MONGO_USER`, `MONGO_PASS`, `SECRET`) live in the server-local
`.env` with mode `600`. The local `.env.deploy` file holds the VPS host, SSH user,
key path and deploy path; it is ignored by git.

First deploy on a prepared host:

```bash
ssh deploy@<vps-ip>
sudo mkdir -p /var/www && sudo chown deploy:deploy /var/www
git clone --branch ops-001-vps-bootstrap-and-first-deploy \
  https://github.com/abr-ya/api-express-booking.git \
  /var/www/api-express-booking
cd /var/www/api-express-booking
# create .env with MONGO_USER, MONGO_PASS and SECRET, then:
chmod 600 .env
npm ci --omit=dev
pm2 start index.js --name booking-api
pm2 save
sudo env PATH="$PATH" pm2 startup systemd -u deploy --hp /home/deploy
```

Update an existing deployment:

```bash
ssh deploy@<vps-ip>
cd /var/www/api-express-booking
git fetch origin
git checkout <branch-or-sha>
git pull --ff-only
npm ci --omit=dev
pm2 reload booking-api --update-env
```

Smoke check after every deploy:

```bash
ssh deploy@<vps-ip>
pm2 ls
```

PM2 keeps a **separate process list per Unix user**. Run `pm2 ls` as `deploy`;
from a root shell use `sudo -iu deploy pm2 ls`. Running it as `root` shows an
empty list because that is a different PM2 daemon.

Then open `http://<vps-ip>:8800/api/products` in a browser. It should return the
JSON product list; the same check can be run with `curl -fsS` if a browser is not
available.

Rollback:

```bash
cd /var/www/api-express-booking
git fetch origin master
git log --oneline -5
git checkout --detach <previous-sha>
npm ci --omit=dev
pm2 restart booking-api
curl -fsS http://127.0.0.1:8800/api/products
```

### Automated deployment (GitHub Actions)

The workflow `.github/workflows/deploy-production.yml` automates the validated
manual sequence. It runs on pushes to `master` and on manual
`workflow_dispatch` runs started from `master`. A manual run from another ref is
skipped before SSH. Production runs are serialized by a workflow concurrency
group (`cancel-in-progress: false`), and a delayed run whose commit is no longer
the head of `origin/master` exits without changing the host.

The job uses the GitHub Actions environment **`booking-prod`**. Configure these
environment secrets in the repository settings (Settings → Environments):

| Secret | Value |
|---|---|
| `VPS_HOST` | VPS IP address or hostname |
| `VPS_SSH_PRIVATE_KEY` | Passphrase-free private SSH key whose public key is authorized for `deploy` on the VPS |
| `VPS_KNOWN_HOSTS` | Verified SSH host key in `known_hosts` format for `VPS_HOST` |

`VPS_SSH_PRIVATE_KEY` must not require an interactive passphrase because the
workflow connects with `BatchMode=yes`.

`MONGO_USER`, `MONGO_PASS` and `SECRET` are **not** GitHub secrets: they remain
only in the server-local `/var/www/api-express-booking/.env`. The runner gets no
Atlas or JWT credentials.

To prepare a verified host key, fetch it and compare the fingerprint with the
value obtained from the VPS console or another trusted source before saving it as
`VPS_KNOWN_HOSTS`:

```bash
ssh-keyscan -t ed25519 <vps-ip> > /tmp/vps_known_hosts
ssh-keygen -lf /tmp/vps_known_hosts
# after verifying the fingerprint, paste /tmp/vps_known_hosts into VPS_KNOWN_HOSTS
```

Protection rules on the `booking-prod` environment (for example required
reviewers or a branch restriction to `master`) add an approval gate without
changing the workflow. Rotate the deploy key or host key by updating the matching
environment secret.

A production run:

1. checks out the workflow repository and validates the target commit SHA and
   required environment secrets;
2. connects to `deploy@$VPS_HOST` using strict host-key checking and streams
   `scripts/deploy-remote.sh` over SSH;
3. verifies the service account, `/var/www/api-express-booking`, a clean tracked
   working tree, Node.js 22, and the available `git`/`npm`/`pm2`/`curl` commands;
4. fetches `origin master`, requires the target commit to be the current head of
   `origin/master`, records and prints the previous and target SHAs, and checks
   out the exact target SHA in detached state (ignored `.env` is retained);
5. runs `npm ci --omit=dev` and `pm2 reload booking-api --update-env`;
6. checks the bounded local `pm2` online state and HTTP 200 JSON response from
   `http://127.0.0.1:8800/api/products` on the VPS;
7. checks `http://<vps-ip>:8800/api/products` from the GitHub runner and requires
   HTTP 200 with a JSON body before reporting success.

The first automated run moves the host checkout from the earlier `ops-001`
branch to the selected `master` commit. After that, the host checkout is detached
at the deployed SHA.

A tracked working-tree change on the server blocks deployment. A failed fetch,
install, reload, or local/public smoke check fails the workflow; the previous SHA
is printed before mutation and in the failure output. The host checkout may stay
at the failed revision until an operator rolls back. Use the manual rollback
commands above with the previous SHA from the failed run, then repeat the local
and public smoke checks. Automated rollback is intentionally not implemented.

> Firewall and reboot survival are **possible improvements**, not part of this
> deployment. Port `8800` is currently directly reachable from the internet, so
> enable ufw and TLS before a public launch.

## API

The base prefix is `/api`. Authorization uses the header:

```
Authorization: Bearer <token>
```

or the `access_token` cookie (the server sets it itself on login).
On registration and login the token is also returned in the response body — it is more convenient to use it in the header.

### Authentication

| Method | Path | Access | Body / parameters |
|---|---|---|---|
| POST | `/api/auth/register` | open | `username`, `email`, `password`, optionally `country`, `img`, `city`, `phone` |
| POST | `/api/auth/login` | open | `username`, `password` |

Registration/login response (`201` / `200`):

```json
{
  "details": { "id": "...", "email": "...", "username": "..." },
  "isAdmin": false,
  "token": "eyJhbGciOi..."
}
```

### Users

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/users/:id` | token | get a user |
| PUT | `/api/users/:id` | token | update a user (no password/`__v` in the response) |
| DELETE | `/api/users/:id` | token | delete a user |

`GET /api/users/` is a placeholder that returns the plain text `Hello from Users!` — there is no user listing endpoint.

### Hotels

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/hotels` | open | hotel list with filters |
| GET | `/api/hotels/:id` | open | one hotel |
| GET | `/api/hotels/with-rooms/:id` | open | hotel + its rooms |
| GET | `/api/hotels/countByCity?cities=paris,london` | open | hotel count per city (array of numbers) |
| GET | `/api/hotels/countByType` | open | count per type + images |
| POST | `/api/hotels` | admin | create a hotel |
| PUT | `/api/hotels/:id` | admin | update a hotel |
| DELETE | `/api/hotels/:id` | admin | delete a hotel |

Search filters: `min`, `max` (price), `limit`, `city`, plus any other model field, e.g. `?type=hotel&featured=true`.
The list is returned as `{ id, ...hotelFields }` — without `_id` and `__v`.

### Rooms

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/rooms` | open | all rooms |
| GET | `/api/rooms/:id` | open | one room |
| POST | `/api/rooms/:hotelid` | admin | create a room and link it to a hotel |
| PUT | `/api/rooms/:id` | admin | update a room |
| PUT | `/api/rooms/booking/:id` | open | book dates |
| DELETE | `/api/rooms/:id/:hotelid` | admin | delete a room and unlink it from the hotel |

Booking takes the `id` of a specific physical room (`roomNumbers._id`) and the body:

```json
{ "dates": ["2026-12-10", "2026-12-11"] }
```

The dates are appended to `bookedDates` without any overlap check.

### Products

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/products` | open | product list |
| POST | `/api/products` | admin | create a product (`name`, `price`, `image`) |

## Examples

### Register and log in

```bash
curl -X POST http://localhost:8800/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"ivan","email":"ivan@example.com","password":"secret123"}'

curl -X POST http://localhost:8800/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"ivan","password":"secret123"}'
```

### Search hotels

```bash
curl "http://localhost:8800/api/hotels?city=Paris&min=50&max=300&limit=10"

curl "http://localhost:8800/api/hotels/countByCity?cities=paris,london,berlin"
```

> `countByCity` capitalizes only the first letter of each city, so the names must match the database exactly. Calling it without the `cities` parameter crashes the server process — see `AGENTS.md`.

### Create a hotel (admin)

```bash
curl -X POST http://localhost:8800/api/hotels \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "name": "Grand Hotel",
    "type": "hotel",
    "city": "Paris",
    "address": "1 Rue de Rivoli",
    "distance": "500m from center",
    "title": "Grand Hotel",
    "desc": "Cozy hotel downtown",
    "cheapestPrice": 120,
    "rating": 9.1
  }'
```

## Error format

All errors arrive in a single shape:

```json
{
  "success": false,
  "status": 404,
  "message": "User not found!",
  "stack": "..."
}
```

`stack` is always included — it should be turned off in production.

## Limitations

The project is a training exercise, so it has known quirks:

- roles are not actually checked: any valid token is enough for the admin routes (details in `AGENTS.md`);
- registration accepts `isAdmin` from the request body;
- `GET /api/users/:id` returns the password hash;
- changing the password through `PUT /api/users/:id` does not hash the new password;
- booking does not check whether the dates are already taken;
- JWT without an expiry;
- no input validation, no tests, no rate limiting.

Detailed descriptions, rough priorities and proposed fixes are in
`docs/techdebt.txt`; the queue is the **Tech debt** table in
`openspec/backlog.md`.

## Update to TypeScript

The recommended migration plan below is the original sketch. The incremental
plan — slice by slice, with the OpenSpec specs written in parallel — is in
[`docs/typescript-migration-plan.md`](docs/typescript-migration-plan.md).

Recommended migration plan:

1. Install TypeScript tooling:

```bash
npm install -D typescript tsx @types/node @types/express
```

2. Add `tsconfig.json` with ES module support and Node-friendly settings.

3. Update scripts in `package.json`:

```json
{
  "dev": "tsx watch index.ts",
  "start": "node dist/index.js",
  "build": "tsc"
}
```

4. Rename project files from `.js` to `.ts`.

5. Update local imports to match the TypeScript build strategy.

6. Type Express handlers:

```ts
import type { Request, Response, NextFunction } from "express";
```

7. Add interfaces for Mongoose models:

- `User`
- `Hotel`
- `Room`
- `Product`

8. Extend the Express `Request` type for JWT user data:

```ts
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        isAdmin: boolean;
      };
    }
  }
}
```

9. Validate required env variables before using them, especially `MONGO_USER`, `MONGO_PASS`, and `SECRET`.

10. Replace direct `_doc` usage with safer object conversion, for example `.toObject()`.

11. Fix and type the auth middleware flow in `utils/verifyToken`.

12. Build and run the project:

```bash
npm run build
npm run dev
```

Expected complexity: low to medium. The project is small and already split into clear `routes`, `controllers`, `models`, and `utils` layers, so the migration can be done incrementally.

## Project structure

```
├── index.js              # entry point: express, MongoDB, routes, error handler
├── routes/               # endpoint definitions
├── controllers/          # business logic
├── models/               # Mongoose schemas (User, Hotel, Room, Product)
├── utils/
│   ├── error.js          # createError(status, message)
│   └── verifyToken.js    # JWT and role checks
├── .env.spec             # environment variable template
└── package.json
```

Main request flow:

```text
client -> route -> controller -> model -> MongoDB
```

## License

ISC
