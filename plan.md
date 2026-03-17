**Hostel Management System** using **Prisma + Next.js** (App Router + TypeScript) and produce an end-to-end implementation doc: schema, API routes, frontend pages/components, concurrency/edge-case handling, tests, deployment and security. I’ll base the structure & deliverables on the QuickTalk project you uploaded as a template. 

Below is a single, copy-pasteable developer spec + key code snippets you can drop into a Next.js + Prisma project. I cover architecture, Prisma schema, API route examples, frontend skeletons, concurrency & edge cases, tests, and deployment notes.

# High level overview

* Stack: **Next.js (app router, TypeScript)** + **Prisma** (Postgres) + **NextAuth / JWT** for auth + **React Query / SWR** for frontend data fetching + **TailwindCSS** for UI.
* Goals: manage hostels, blocks, rooms, beds, student assignments (check-in/out), payments, maintenance requests, visitors, notices, staff, reporting.
* Nonfunctional: ACID correctness for bed assignment, RBAC, validation, audit logs, sensible rate limits, test coverage.

---

# 1 — Data model (Prisma schema)

Save this as `prisma/schema.prisma`. It’s opinionated but covers nearly every entity and edge case (audit fields, enums, unique constraints).

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  ADMIN
  MANAGER
  STUDENT
  STAFF
}

enum BookingStatus {
  PENDING
  CONFIRMED
  CHECKED_IN
  CHECKED_OUT
  CANCELLED
  REJECTED
}

model User {
  id            String    @id @default(uuid())
  email         String    @unique
  name          String
  passwordHash  String
  role          Role      @default(STUDENT)
  phone         String?
  avatarUrl     String?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  studentProfile Student?
  staffProfile   Staff?
  payments       Payment[]
}

model Hostel {
  id        String   @id @default(uuid())
  name      String
  address   String
  managerId String?  // optional manager user
  manager   User?    @relation(fields: [managerId], references: [id])
  blocks    Block[]
  createdAt DateTime @default(now())
}

model Block {
  id        String  @id @default(uuid())
  name      String
  hostelId  String
  hostel    Hostel  @relation(fields: [hostelId], references: [id])
  rooms     Room[]
}

model Room {
  id          String   @id @default(uuid())
  number      String
  blockId     String
  capacity    Int
  roomType    String   // eg. single/double/dorm
  beds        Bed[]
  createdAt   DateTime @default(now())

  @@unique([blockId, number])
}

model Bed {
  id        String   @id @default(uuid())
  identifier String
  roomId    String
  room      Room     @relation(fields: [roomId], references: [id])
  isActive  Boolean  @default(true) // removed/under_repair
  bookings  Booking[]
  createdAt DateTime @default(now())

  @@unique([roomId, identifier])
}

// Booking = assignment of student -> bed for duration
model Booking {
  id           String        @id @default(uuid())
  studentId    String
  student      Student       @relation(fields: [studentId], references: [id])
  bedId        String
  bed          Bed           @relation(fields: [bedId], references: [id])
  status       BookingStatus @default(PENDING)
  startDate    DateTime
  endDate      DateTime
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
  // concurrency guard
  version      Int           @default(1)

  @@index([bedId, status])
  @@unique([bedId, startDate, endDate, status], name: "unique_bed_active_booking", map: "unique_bed_active_booking")
}

model Student {
  id           String    @id @default(uuid())
  userId       String    @unique
  user         User      @relation(fields: [userId], references: [id])
  rollNumber   String?   @unique
  course       String?
  bookings     Booking[]
  checkIns     CheckIn[]
}

model CheckIn {
  id        String   @id @default(uuid())
  bookingId String
  booking   Booking  @relation(fields: [bookingId], references: [id])
  at        DateTime @default(now())
  byUserId  String   // who performed checkin
}

model Payment {
  id         String   @id @default(uuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id])
  amount     Float
  currency   String   @default("INR")
  status     String
  method     String?
  externalId String?  // payment gateway id
  createdAt  DateTime @default(now())
}

model MaintenanceRequest {
  id         String   @id @default(uuid())
  hostelId   String
  hostel     Hostel   @relation(fields: [hostelId], references: [id])
  roomId     String?
  bedId      String?
  raisedById String
  description String
  status     String   @default("OPEN")
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
}

model Notice {
  id        String   @id @default(uuid())
  title     String
  body      String
  postedBy  String
  scope     String?  // hostel/block/room/all
  createdAt DateTime @default(now())
}

model Staff {
  id       String @id @default(uuid())
  userId   String @unique
  user     User   @relation(fields: [userId], references: [id])
  roleDesc String?
}
```

> Notes:
>
> * `Booking` has `version` to enable optimistic concurrency if you want to guard race updates.
> * Unique constraints help avoid double allocation; combination unique/index enforced on DB is our final guard against races.

---

# 2 — Important DB constraints & concurrency patterns

## 2.1 Prevent double booking (transactional pattern)

Use a transaction where you:

1. Check bed availability (no overlapping CONFIRMED/CHECKED_IN booking for same date range).
2. Create booking with status `CONFIRMED`.
3. Commit.

Example (server-side, Prisma + TypeScript):

```ts
// prisma is an instance of PrismaClient
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function createBookingAtomic(studentId, bedId, startDate, endDate) {
  return prisma.$transaction(async (tx) => {
    // check for overlapping active bookings
    const overlapping = await tx.booking.findFirst({
      where: {
        bedId,
        status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
        OR: [
          { startDate: { lte: endDate }, endDate: { gte: startDate } },
        ],
      },
    });
    if (overlapping) {
      throw new Error("Bed already booked for the chosen dates");
    }

    const b = await tx.booking.create({
      data: {
        student: { connect: { id: studentId } },
        bed: { connect: { id: bedId } },
        status: "CONFIRMED",
        startDate,
        endDate,
      },
    });

    return b;
  });
}
```

If extremely high contention you can also maintain a `bed_available_slots` table updated via row locks (but prefer simple unique constraints + transaction checks first).

## 2.2 Soft deletes / bed under maintenance

Mark `Bed.isActive = false` for repairs. All booking checks must filter by `bed.isActive`.

---

# 3 — Next.js API routes (app router route handlers) — auth + example endpoints

Project structure (important parts):

```
/app
  /api
    /auth     -> route handlers for login/register (NextAuth or custom JWT)
    /bookings -> route handlers (route.ts)
    /beds
    /rooms
/pages (optional for some legacy pages)
```

Example `app/api/bookings/route.ts` (create booking):

```ts
// app/api/bookings/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma"; // your prisma client wrapper
import { getServerUser } from "@/lib/auth"; // returns current user or throws

export async function POST(req: NextRequest) {
  const user = await getServerUser(req); // verify JWT/session
  if (!user || user.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const { bedId, startDate, endDate } = body;
  if (!bedId || !startDate || !endDate) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  try {
    const booking = await prisma.$transaction(async (tx) => {
      // confirm bed exists & active
      const bed = await tx.bed.findUnique({ where: { id: bedId }, include: { room: true }});
      if (!bed || !bed.isActive) throw new Error("Bed unavailable");

      const overlapping = await tx.booking.findFirst({
        where: {
          bedId,
          status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
          OR: [{ startDate: { lte: new Date(endDate) }, endDate: { gte: new Date(startDate) } }],
        },
      });
      if (overlapping) throw new Error("Bed already booked");

      const b = await tx.booking.create({
        data: {
          student: { connect: { userId: user.id } },
          bed: { connect: { id: bedId } },
          status: "CONFIRMED",
          startDate: new Date(startDate),
          endDate: new Date(endDate),
        },
      });
      return b;
    });

    return NextResponse.json({ booking });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
```

### Useful endpoints to implement

* `POST /api/auth/register` — register user, hash password (bcrypt) and create User + Student profile
* `POST /api/auth/login` — return JWT cookie / session
* `GET /api/rooms` — list rooms (with occupancy)
* `GET /api/hostels/:id/availability` — vacancy counts per block/room
* `POST /api/bookings` — create booking (transactional)
* `PATCH /api/bookings/:id/checkin` — perform checkin (change Booking.status => CHECKED_IN, create CheckIn row) — only manager/staff
* `PATCH /api/bookings/:id/checkout` — checkout, mark CHECKED_OUT, release bed
* `POST /api/payments/webhook` — payment gateway webhook
* `POST /api/maintenance` — create maintenance request
* `GET /api/reports/occupancy` — aggregated stats

---

# 4 — Authentication & RBAC

* Use NextAuth or custom JWT. Store user role in token.
* Secure API: middleware that checks JWT in cookie/Authorization header, rejects if invalid.
* Protect endpoints with role checks (ADMIN/MANAGER for administrative endpoints).

Example middleware skeleton (`middleware.ts`):

```ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyJwt } from "@/lib/jwt";

export async function middleware(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  if (!token) return NextResponse.next(); // allow public routes

  try {
    const payload = await verifyJwt(token);
    (req as any).user = payload;
  } catch {
    // invalid token => clear cookie
    const res = NextResponse.next();
    res.cookies.delete("token");
    return res;
  }
  return NextResponse.next();
}
```

Then in route handler access `(req as any).user`.

---

# 5 — Frontend pages & components (outline + key patterns)

Pages (app router):

* `/` — Dashboard (summary occupancy, upcoming check-ins, alerts)
* `/hostels` — list hostels
* `/hostels/[id]` — hostel view (blocks, rooms)
* `/rooms/[id]` — room view, beds and occupancy
* `/bookings` — user booking history / manager booking management
* `/students/[id]` — profile
* `/maintenance` — create/list tickets
* `/payments` — payments admin view

Key components:

* `components/RoomCard.tsx` — shows occupancy, open beds, click to book
* `components/BookingForm.tsx` — form with date picker, checks availability via API
* `components/ConfirmDialog.tsx` — reuse for destructive actions
* `lib/fetcher.ts` — wrapper for fetch with auth token
* Use React Query for caching and optimistic updates.

Example booking form hook (frontend):

```ts
function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation(
    (payload) => fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(res => res.json()),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(["room", "availability"]);
      },
      onError: (err) => {
        toast.error(err?.message || "Booking failed");
      },
    }
  );
}
```

Edge UX: show availability in real-time and disable booking button when `isLoading` or `aiTyping`; provide detailed error messages from API.

---

# 6 — Edge cases & how to handle each (this is the important part you asked for)

I list common real-world edge cases and how to handle them.

1. **Double booking / race conditions**

   * Use DB transaction checks + unique constraints.
   * Return clear 409 conflict error if attempt collides.

2. **Partial payments / failed webhooks**

   * Keep Payment record with `status` = PENDING. Only change booking status to CONFIRMED after successful payment webhook (idempotent).
   * Reconcile webhook events (store `externalId` and dedupe).

3. **Concurrent check-in while maintenance request**

   * When creating `MaintenanceRequest` that references bed, set `Bed.isActive = false` inside a transaction; reject check-in if `isActive === false`.

4. **Early checkout / refunds**

   * Define refund policy in docs. Implement endpoint to compute pro-rata refund and create `Payment` refund record. Require admin approval for manual refunds.

5. **Booking overlaps across midnight/timezones**

   * Prefer storing dates as UTC; normalize startDate inclusive, endDate exclusive. Validate in backend.

6. **User cancels last minute**

   * Enforce business rules (e.g., full/partial/no refund based on days before start). API returns cancellation fee and asks for confirmation.

7. **User loses internet mid-booking**

   * Make booking creation idempotent by returning booking reference; client retry uses same payload and server checks duplicates by user+bed+startDate unique key.

8. **Bed marked inactive while occupied**

   * Prevent marking bed inactive if active bookings exist; require reassign/check-out first, or move occupant via manager flow.

9. **Data integrity after schema change**

   * Use migrations and careful migration scripts; keep backward compatible fields where possible.

10. **Unauthorized access / privilege escalation**

    * Server checks role at every admin endpoint. Frontend hides admin UI but server does final check.

11. **Large hostel bulk imports**

    * Provide CSV bulk import with validation and a dry-run mode that returns a validation report. Use a background job worker to process large imports.

12. **Payment disputes**

    * Store payment metadata and provide download of receipts and audit logs. Allow admins to flag disputes.

13. **Visitor & guest management (short stays)**

    * Treat as separate `Booking` with shorter duration and `visitor` flag; require host student to approve.

14. **Switching rooms / bed transfer**

    * Implement `transfer` endpoint that creates a new booking then cancels old booking atomically (transaction), or adds a transfer record to audit log.

15. **Expired JWT / session switching**

    * Return 401 with clear message; implement refresh tokens or silent refresh in frontend.

---

# 7 — Testing & QA

* **Unit tests (server)**: Jest + ts-node + `prisma/test` DB (SQLite or separate Postgres test DB). Mock Prisma for pure logic.
* **Integration tests**: `supertest` + in-memory or test Postgres. Test booking flows (concurrent booking attempts).
* **E2E tests**: Playwright to cover user journeys: register -> book -> pay -> check-in -> maintenance.
* **Property / concurrency tests**: Write a test that spins multiple parallel booking requests to same bed and assert only 1 success.

Example jest test skeleton:

```ts
describe("concurrent bookings", () => {
  it("should allow only one booking at the same time", async () => {
    // spawn 5 parallel requests to POST /api/bookings
    // ensure exactly 1 success, others 409
  });
});
```

---

# 8 — Logging, Monitoring, Observability

* Request logs (structured JSON): userId, endpoint, latency, error stack.
* Audit trail for bookings/checkins/transfers: who performed action + timestamp.
* Error reporting: Sentry.
* Healthchecks & metrics: Prometheus + Grafana for DB connections, request rate, error rate.

---

# 9 — Deployment checklist

* Host DB on managed Postgres (Neon / Supabase / Railway / AWS RDS).
* `prisma migrate deploy` during build or migration pipeline.
* Vercel for Next.js (app router) or use a server (Node) when using custom server functions.
* Environment variables required:

  * `DATABASE_URL`
  * `JWT_SECRET`
  * `NEXT_PUBLIC_API_BASE` (if needed)
  * Payment gateway keys
* Set up `PRISMA_CLIENT_ENGINE_TYPE` if needed for Vercel compatibility.

---

# 10 — Developer README (copy-ready)

> Save as `docs/hostel-system-spec.md` in repo.

(Short excerpt — include this in your repo)

```
# Hostel Management System — Developer Spec

## Tech
- Next.js (app router) + TypeScript
- Prisma + PostgreSQL
- React Query
- TailwindCSS
- Jest + Playwright for tests

## Getting started
1. Install
```

pnpm install

```
2. Set env vars:
- DATABASE_URL=postgres://...
- JWT_SECRET=...
3. Prisma
```

npx prisma generate
npx prisma migrate dev --name init

```
4. Run
```

pnpm dev

```

## Endpoints (high level)
- POST /api/auth/register
- POST /api/auth/login
- GET /api/rooms
- POST /api/bookings
- PATCH /api/bookings/:id/checkin
- PATCH /api/bookings/:id/checkout
- POST /api/payments/webhook
- POST /api/maintenance

## Tests
- Unit: `pnpm test:unit`
- E2E: `pnpm test:e2e`
```

---

# 11 — Example code snippets you can copy

* Prisma schema above.
* Server booking route above.
* Frontend booking mutation hook above.
* Password hashing: use `bcrypt` with `saltRounds = 12`.
* Payment webhook: validate signature, idempotency key.

---

# 12 — Next steps I can do right now (pick any and I’ll produce the files in this conversation)

I can **immediately** (no waiting):

1. Generate a full `schema.prisma` (done above) plus `prisma/seed.ts` seed script (I can provide it).
2. Generate fully fleshed Next.js API route files for auth, bookings, rooms, payments (TypeScript).
3. Create a starter Next.js app router layout and the React components (Dashboard, RoomList, BookingForm).
4. Produce Jest tests for the booking concurrency case (supertest + prisma test db).
5. Produce a CSV bulk import endpoint and validation report.

Tell me which of the numbered items (1–5) you want me to output *right now* and I’ll paste the complete files (TSX/TS/SQL/migrations) directly into this chat. I won’t ask you to wait — I’ll produce the code in the next message.

(PS: used your QuickTalk project as a structural inspiration; it contains helpful design & modularization patterns you can reuse for frontend stores and routes. )
