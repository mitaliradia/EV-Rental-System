# EVGo — Complete Project Explanation & Interview Preparation Guide

> **Beginner-Friendly, Complete Technical Guide (Synced with Final Codebase)**
>
> This guide explains **every concept, file, diagram, flow, and design decision** in the **EV-Rental-System (EVGo)** project. Every path, model, route, formula, and behavior documented here reflects the final cleaned-up and fixed codebase.

---

## Table of Contents

1. [Project Overview & Real-World Problem](#1-project-overview--real-world-problem)
2. [Complete Technology Stack (What & Why)](#2-complete-technology-stack-what--why)
3. [System Architecture & Request Lifecycle](#3-system-architecture--request-lifecycle)
4. [Complete Project Folder Structure](#4-complete-project-folder-structure)
5. [User Roles & Access Control Matrix](#5-user-roles--access-control-matrix)
6. [Database Design — MongoDB, Mongoose & All 8 Models](#6-database-design--mongodb-mongoose--all-8-models)
7. [Authentication & Security Architecture](#7-authentication--security-architecture)
8. [Complete Booking Lifecycle, Concurrency, Modifications & One-Way Trips](#8-complete-booking-lifecycle-concurrency-modifications--one-way-trips)
9. [Payment System — Razorpay, HMAC Verification, Webhooks & Unlinked Recovery](#9-payment-system--razorpay-hmac-verification-webhooks--unlinked-recovery)
10. [Refund System & Staff Approval Workflow](#10-refund-system--staff-approval-workflow)
11. [Real-Time Engine — Socket.IO, Rooms & Redis Adapter](#11-real-time-engine--socketio-rooms--redis-adapter)
12. [Background Jobs — BullMQ Workers & Node-Cron Schedulers](#12-background-jobs--bullmq-workers--node-cron-schedulers)
13. [Caching Strategy — Redis + In-Memory Fallback & Cache Warming](#13-caching-strategy--redis--in-memory-fallback--cache-warming)
14. [Notifications, PDF Invoices & Email Pipeline](#14-notifications-pdf-invoices--email-pipeline)
15. [Messaging, Emergency SOS, Phone OTP, Reviews & Favorites](#15-messaging-emergency-sos-phone-otp-reviews--favorites)
16. [Station Master & Super Admin Operations + Analytics](#16-station-master--super-admin-operations--analytics)
17. [Frontend Architecture — React 19, Context API, Routing & Components](#17-frontend-architecture--react-19-context-api-routing--components)
18. [Docker, Nginx Reverse Proxy & Deployment](#18-docker-nginx-reverse-proxy--deployment)
19. [Complete REST API Reference Table](#19-complete-rest-api-reference-table)
20. [Interview Prep: Data Model Critique, Breaking Your Own Auth & Key Q&As](#20-interview-prep-data-model-critique-breaking-your-own-auth--key-qas)
21. [Appendices: Environment Variables & HTTP Status Codes](#21-appendices-environment-variables--http-status-codes)

---

## 1. Project Overview & Real-World Problem

### What is EVGo?

**EVGo (EV-Rental-System)** is a full-stack web application for renting **Electric Vehicles (EVs)** by the hour across multiple physical rental stations.

Instead of a basic CRUD project, it handles **real-world rental challenges**:
- **Time-slot overlap checks & double-booking prevention** using MongoDB ACID transactions.
- **Server-side pricing, security deposits, and one-way drop-off fees** so users cannot tamper with prices from the browser.
- **Razorpay payments** with HMAC signature verification, asynchronous webhooks, and automated unlinked-payment recovery/refunds.
- **Automated background tasks** (BullMQ on Redis + `node-cron`) for cancelling unpaid bookings at exact deadlines, calculating hourly overtime charges after a 15-minute grace period, sending PDF-attached confirmation emails, and warming admin analytics.
- **Real-time updates** via Socket.IO (booking confirmations, live station dashboard refreshes, booking chat, emergency SOS alerts, and forced logouts on admin updates).

### End-to-End Customer Journey

```mermaid
flowchart LR
    A["1. Browse Stations & EVs"] --> B["2. Register / Login (JWT + Phone)"]
    B --> C["3. Verify Phone (OTP) & Pick Slot"]
    C --> D["4. Book Vehicle (DB Transaction)"]
    D --> E["5. Pay via Razorpay + Deposit"]
    E --> F["6. Email + Downloadable PDF Invoice"]
    F --> G["7. Station Master Starts Ride"]
    G --> H["8. Ride Active (Chat / Extend / SOS)"]
    H --> I["9. Station Master Ends Ride"]
    I --> J["10. Reviews & Refund Requests"]
```

---

## 2. Complete Technology Stack (What & Why)

### 2.1 Backend Stack (`backend/package.json`)

| Package | What It Is | Why It Is Used in This Project |
|---|---|---|
| **Node.js (>=18)** | JavaScript runtime outside the browser | Executes backend API, Socket.IO server, and background workers |
| **Express (`^5.1.0`)** | Web framework for Node.js | Defines REST API routes, parses requests, runs middleware |
| **MongoDB + Mongoose (`^8.18.1`)** | Document database + ODM library | Stores 8 collections; provides schemas, validation, hooks, indexes, and transactions |
| **jsonwebtoken (`^9.0.2`)** | Signs and verifies JWT tokens | Stateless auth across HTTP APIs and Socket.IO handshakes |
| **bcryptjs (`^3.0.2`)** | Salted password hashing library | Hashes passwords via Mongoose `pre('save')` hook — never stores plain text |
| **cookie-parser (`^1.4.7`)** | Parses `Cookie` headers | Reads the `jwt` HttpOnly cookie on incoming requests |
| **cors (`^2.8.5`)** | Cross-Origin Resource Sharing middleware | Whitelists frontend origins and allows `credentials: true` |
| **Socket.IO (`^4.8.3`)** | Real-time bidirectional communication | Live notifications, chat, SOS alerts, and dashboard auto-refresh |
| **@socket.io/redis-adapter (`^8.3.0`)** | Redis Pub/Sub adapter for Socket.IO | Broadcasts socket events across multiple backend server instances |
| **ioredis (`^5.11.1`)** | Fast Redis client for Node.js | Powers caching (`cacheService`), BullMQ queues, and Socket.IO Redis adapter |
| **bullmq (`^5.78.0`)** | Redis-backed distributed job queue | Delayed payment timeouts, hourly overtime billing, retryable email jobs |
| **node-cron (`^4.2.1`)** | Cron-style task scheduler | Periodic checks every 1 min, 5 min, 10 min, and 3 hours |
| **razorpay (`^2.9.6`)** | Official Razorpay Node.js SDK | Creates payment orders and processes refunds |
| **nodemailer (`^7.0.12`)** | Email transport library | Sends booking confirmation emails via Gmail SMTP |
| **pdfkit (`^0.19.0`)** | Programmatic PDF generator | Generates itemized rental tax invoices for email & download |
| **multer (`^2.0.2`)** | `multipart/form-data` file upload middleware | Uploads vehicle images in Super Admin fleet management |
| **express-rate-limit (`^8.2.1`)** | Request rate limiter middleware | Protects auth, booking, payment, and OTP routes from abuse |
| **dotenv (`^17.2.2`)** | Loads `.env` variables into `process.env` | Keeps secrets out of source code |

### 2.2 Frontend Stack (`frontend/package.json`)

| Package | What It Is | Why It Is Used in This Project |
|---|---|---|
| **React (`^19.1.1`)** | Component-based UI library | Builds interactive pages, modals, dashboards, and state contexts |
| **Vite (`^7.1.6`)** | Dev server & production bundler | Fast HMR in dev and optimized static bundle for Nginx |
| **React Router (`react-router-dom ^7.9.1`)** | Client-side SPA router | Handles navigation and role-protected route wrappers |
| **Tailwind CSS (`^3.4.17`)** | Utility-first CSS framework | Responsive styling and class-based dark mode (`dark:`) |
| **Axios (`^1.12.2`)** | HTTP client | Sends REST requests with `withCredentials: true` and `Authorization: Bearer` interceptor |
| **socket.io-client (`^4.8.3`)** | Browser client for Socket.IO | Connects to WebSocket server and listens for real-time events |
| **react-datepicker (`^8.10.0`) + date-fns (`^4.1.0`)** | Date/time picker UI & date helpers | Pickup and return time selection on `VehiclesPage` |

### 2.3 Infrastructure Stack

| Technology | What It Is | Why It Is Used |
|---|---|---|
| **Docker & Docker Compose** | Containerization & multi-service orchestration | Runs MongoDB 6, Redis 7, Node.js Backend, and Nginx Frontend in one command |
| **Nginx (`nginx:alpine`)** | Web server & reverse proxy | Serves static React bundle (`dist/`), handles SPA fallback, and proxies `/api/` & `/socket.io/` |

---

## 3. System Architecture & Request Lifecycle

### 3.1 Full System Architecture Diagram

```mermaid
flowchart TB
    Browser["Browser (React 19 + Vite SPA)<br/>Axios REST + Socket.IO Client + Razorpay Checkout"]

    subgraph AppLayer["Application Layer"]
        Nginx["Nginx Reverse Proxy (Port 5173 -> 80)<br/>Serves static React bundle<br/>Proxies /api/* and /socket.io/*"]
        Express["Node.js + Express 5 Server (Port 5000)<br/>CORS + Raw Webhook + JSON + Cookie Parser"]
        Middlewares["Security Middleware<br/>protectRoute | stationMaster | superAdmin | rateLimiter"]
        Controllers["12 Active Domain Controllers<br/>auth, booking, payment, refund, otp, message, etc."]
        SocketSrv["Socket.IO Server + socketAuthMiddleware<br/>Rooms: userId, station_id, super_admin_room"]
        Workers["Background Workers & Crons<br/>emailWorker | paymentTimeoutWorker | overtimeWorker | cronJobs | paymentTimeout"]
    end

    subgraph DataLayer["Data & External Services"]
        Mongo[("MongoDB 6.0<br/>8 Collections + Indexes + Transactions")]
        Redis[("Redis 7<br/>Cache + BullMQ Queues + Socket.IO Pub/Sub")]
        Razorpay["Razorpay Payment Gateway<br/>Orders, Checkout, Refunds, Webhooks"]
        Gmail["Gmail SMTP (Nodemailer)<br/>HTML Email + PDFKit Invoice"]
    end

    Browser -->|HTTP / WebSocket| Nginx
    Nginx -->|/api/* & /socket.io/*| Express
    Nginx -->|/socket.io/*| SocketSrv
    Express --> Middlewares --> Controllers
    Controllers --> Mongo
    Controllers --> Redis
    Controllers --> Razorpay
    Controllers --> SocketSrv
    SocketSrv <-->|Pub/Sub Adapter| Redis
    Workers <-->|BullMQ Queues| Redis
    Workers --> Mongo
    Workers --> SocketSrv
    Workers --> Gmail
    Razorpay -->|Webhook POST| Express
```

### 3.2 Why `http.createServer(app)` Is Needed in `server.js`

- Express (`app`) handles standard HTTP requests (`GET`, `POST`, `PUT`, `DELETE`).
- Socket.IO needs access to the **raw Node.js `http.Server`** to intercept HTTP `Upgrade` requests and turn them into persistent **WebSocket** connections on the **same port (5000)**.
- `backend/server.js` creates `const server = http.createServer(app)`, passes `server` to `new Server(server, ...)`, attaches `io` to every request (`req.io = io`), and exposes `global.io = io` for background workers and cron jobs.

---

## 4. Complete Project Folder Structure

```text
EV-Rental-System/
├── docker-compose.yml              # Orchestrates mongo, redis, backend, frontend
├── cleanup-db.js                   # Standalone script to remove vehicles from unmanaged stations
├── README.md                       # Setup, schema, API overview, and data model notes
├── PROJECT_EXPLAINED.md            # This complete study & interview guide
│
├── backend/
│   ├── Dockerfile                  # Node 18 Alpine production image
│   ├── package.json                # Backend dependencies ("type": "module")
│   ├── server.js                   # Entry point: MongoDB connect, Express, CORS, Socket.IO, routes, workers
│   ├── seeder.js                   # Seeds stations, users (hashed via User.create), and vehicles
│   ├── cleanup.js                  # Backend-local copy of unmanaged-station cleanup
│   ├── data/
│   │   ├── stations.js             # 4 sample stations
│   │   ├── users.js                # 10 sample users (with phone numbers, roles)
│   │   └── vehicles.js             # 8 sample EV models with hourly pricing
│   ├── models/                     # 8 Mongoose schemas
│   │   ├── User.js
│   │   ├── Vehicle.js
│   │   ├── Station.js
│   │   ├── Booking.js
│   │   ├── Notification.js
│   │   ├── Message.js
│   │   ├── Review.js
│   │   └── Favorite.js
│   ├── middleware/
│   │   ├── protectRoute.js         # JWT verification + stationMaster & superAdmin role guards
│   │   ├── rateLimiter.js          # 5 express-rate-limit configurations
│   │   └── socketAuth.js           # Socket.IO JWT verification + validateRoomAccess ACL
│   ├── routes/                     # 13 Express router files (all mounted in server.js)
│   ├── controllers/                # 12 controller files containing business logic
│   ├── services/
│   │   ├── cacheService.js         # Redis cache + JavaScript Map TTL fallback
│   │   ├── queueService.js         # BullMQ queues (emails, paymentTimeout, overtime) + inline fallback
│   │   └── invoiceService.js       # PDFKit invoice builder -> backend/uploads/invoices/
│   ├── jobs/
│   │   ├── emailWorker.js          # BullMQ Worker (concurrency: 2) for emails queue
│   │   ├── paymentTimeoutWorker.js # BullMQ Worker (concurrency: 5) for paymentTimeout queue
│   │   ├── overtimeWorker.js       # BullMQ Worker (concurrency: 5) for overtime queue
│   │   ├── paymentTimeout.js       # 1-minute cron fallback + 10-minute payment reminders
│   │   └── cronJobs.js             # Stuck payments (5m), unlinked recovery (10m), analytics warm (3h + startup)
│   ├── images/                     # Static vehicle photos served at /images/*
│   └── uploads/invoices/           # Generated PDFKit invoices
│
└── frontend/
    ├── Dockerfile                  # Multi-stage build: Node 18 build -> Nginx Alpine serve
    ├── nginx.conf                  # Serves SPA + proxies /api/ and /socket.io/ to backend:5000
    ├── vercel.json                 # SPA rewrite rule for Vercel deployment
    ├── index.html                  # Loads Razorpay checkout.js script & #root div
    ├── package.json                # React 19, Vite 7, Tailwind CSS 3, Router 7, Axios, Socket.IO Client
    └── src/
        ├── main.jsx                # Mounts BrowserRouter -> ThemeProvider -> AuthProvider -> SocketProvider -> App
        ├── App.jsx                 # Route table + UserRoute / StationMasterRoute / AdminRoute wrappers
        ├── services/api.js         # Axios instance (withCredentials: true + Bearer token interceptor)
        ├── context/
        │   ├── AuthContext.jsx     # Checks /auth/me on mount; provides authUser, setAuthUser, loading
        │   ├── SocketContext.jsx   # Manages Socket.IO lifecycle, joinAdminRooms, role_changed, force_logout
        │   └── ThemeContext.jsx    # Dark/light mode state persisted in localStorage
        ├── pages/                  # 11 full-page components
        └── components/             # 19 shared components + 10 super-admin sub-components
```

---

## 5. User Roles & Access Control Matrix

The system enforces **3 distinct roles** stored in `User.role`:

| Capability / Area | `user` (Customer) | `station-master` | `super-admin` |
|---|---|---|---|
| Browse public stations & available vehicles | Yes | Yes | Yes |
| Create, modify, extend, pay for bookings & download PDF invoices | Yes | Yes | Yes |
| Verify phone via OTP, view personal analytics, favorites, reviews, chat | Yes | Yes | Yes |
| Request refunds (`POST /api/refund/request`) | Yes | Yes | Yes |
| Station Dashboard (start/complete/cancel rides at own station) | No | Yes | Yes (`stationMaster` middleware allows both) |
| Add vehicle to own station (`POST /api/station-master/vehicles`) | No | Yes (locked to `req.user.station`) | Yes (can specify `stationId`) |
| View & approve/reject refund requests (`GET /api/refund/requests`, `POST /api/refund/process/:id`) | No | Yes (own station) | Yes (all stations) |
| CRUD Stations, assign/edit/demote Station Masters (max 3 per station) | No | No | Yes |
| Full Fleet CRUD (with Multer image upload), System Analytics Tab, Cancel any active ride, Delete regular users | No | No | Yes |

> **Important Code Detail:** In `backend/middleware/protectRoute.js`, `stationMaster` allows `req.user.role === 'station-master' || req.user.role === 'super-admin'`, so a `super-admin` inherits all `station-master` capabilities as well.

---

## 6. Database Design — MongoDB, Mongoose & All 8 Models

### 6.1 Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    STATION ||--o{ USER : "assigned station-masters"
    STATION ||--o{ VEHICLE : "home & currentLocation"
    STATION ||--o{ BOOKING : "pickup & returnStation"
    USER ||--o{ BOOKING : "places"
    VEHICLE ||--o{ BOOKING : "reserved by"
    USER ||--o{ NOTIFICATION : "receives"
    BOOKING ||--o{ REVIEW : "reviewed in"
    USER ||--o{ REVIEW : "writes"
    VEHICLE ||--o{ REVIEW : "rated by"
    USER ||--o{ FAVORITE : "saves"
    VEHICLE ||--o{ FAVORITE : "favorited in"
    BOOKING ||--o{ MESSAGE : "chat thread"
    USER ||--o{ MESSAGE : "sends/receives"
```

### 6.2 Detailed Breakdown of All 8 Models

#### 1. `User` (`backend/models/User.js`)
| Field Group | Key Fields & Rules | Purpose |
|---|---|---|
| **Identity** | `name` (req), `email` (req, unique), `phone` (req, unique), `password` (req) | Core credentials |
| **Authorization** | `role`: `['user', 'station-master', 'super-admin']` (default `'user'`), `station` (ref `Station`) | Role & assigned station |
| **Phone OTP** | `isPhoneVerified` (bool), `phoneOTP`, `phoneOTPExpires` | SMS/OTP verification state |
| **Security Deposit** | `securityDeposit`: `{ amount, isHeld, heldAt, releaseScheduledAt, transactionId }` | User-level deposit summary |
| **Usage Stats** | `totalRides` (default 0), `totalSpent` (default 0) | Ride & spending counters |

- **Hooks & Methods:**
  - `pre('save')`: Checks `if (!this.isModified('password')) return next()`, generates salt (`bcrypt.genSalt(10)`), hashes password.
  - `matchPassword(enteredPassword)`: Runs `bcrypt.compare(enteredPassword, this.password)`.
- **Indexes:** `{ role: 1, station: 1 }`, plus unique indexes on `email` and `phone`.

#### 2. `Vehicle` (`backend/models/Vehicle.js`)
| Field Group | Key Fields & Rules | Purpose |
|---|---|---|
| **Basic Info** | `modelName` (req), `imageUrl` (req), `station` (ref `Station`, req), `pricePerHour` (req) | Listing & pricing |
| **Availability** | `status`: `['available', 'reserved', 'in-use', 'maintenance']` (default `'available'`), `availableAfter` | Fleet state |
| **One-Way Support** | `allowOneWayTrip` (bool, default `false`), `oneWayDropOffFee` (default `0`), `currentLocation` (ref `Station`) | Inter-station drop-offs |
| **Fleet Maintenance** | `licensePlate` (unique, sparse), `vin` (unique, sparse), `batteryLevel` (0–100), `mileage` (0), `lastServiceDate`, `nextServiceDue`, `insuranceExpiry` | Real-world fleet tracking |

- **Indexes:** `{ station: 1, status: 1 }`, `{ status: 1 }`. (`sparse: true` allows multiple vehicles without `licensePlate` or `vin` set yet.)

#### 3. `Station` (`backend/models/Station.js`)
- Fields: `name` (String, required, unique), `location` (String, required).

#### 4. `Booking` (`backend/models/Booking.js`)
| Field Group | Key Fields & Rules | Purpose |
|---|---|---|
| **Core** | `user`, `vehicle`, `station` (all required refs), `startTime`, `endTime`, `originalEndTime`, `totalCost` | Rental record |
| **Statuses** | `status`: `['confirmed', 'active', 'completed', 'cancelled', 'pending-confirmation']`; `paymentStatus`: `['pending', 'processing', 'completed', 'failed', 'unlinked']` | Lifecycle tracking |
| **Payment Metadata** | `paymentId`, `paymentDeadline`, `confirmationDeadline`, `paymentReminderSent`, `failureReason`, `failedAt` | Razorpay & timeout tracking |
| **Security Deposit** | `securityDeposit`: `{ amount, status: ['pending', 'held', 'released', 'deducted'], heldAt, releasedAt, deductedAmount, deductionReason, transactionId }` | Per-booking refundable deposit |
| **Overtime** | `overtimeCharges`: `{ isOvertime, overtimeHours, overtimeCost, overtimeRate, gracePeriodMinutes (15), lastCalculatedAt }` | Late return billing at `1.5x` hourly rate |
| **Refund** | `refund`: `{ status: ['none', 'pending', 'processing', 'completed', 'failed'], amount, reason, requestedAt, processedAt, refundId, refundMethod: ['original', 'wallet', 'bank'], initiatedAt }` | Cancellation/deposit refunds |
| **Extras** | `returnStation` (ref `Station`), `oneWayFee`, `modifications: [{ type: 'extend'|'shorten', oldEndTime, newEndTime, additionalCost, timestamp }]`, `emergencyContacts: [{ name, phone, relation }]` | One-way trips, extensions, safety |

- **6 Compound Indexes:** `{ user: 1, status: 1 }`, `{ vehicle: 1, status: 1, startTime: 1, endTime: 1 }`, `{ station: 1, status: 1 }`, `{ status: 1, paymentDeadline: 1 }`, `{ status: 1, confirmationDeadline: 1 }`, `{ status: 1, endTime: 1 }`.

#### 5. `Notification` (`backend/models/Notification.js`)
- Fields: `user` (ref `User`), `title`, `message`, `type` (`booking`, `payment`, `emergency`, `system`, `reminder`), `data` (`Mixed`), `channels: { push, email, sms }`, `isRead`, `priority` (`low`, `medium`, `high`, `urgent`).
- **TTL Index:** `notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 })` — MongoDB automatically deletes notifications after **30 days**.

#### 6. `Message` (`backend/models/Message.js`)
- Fields: `booking` (ref `Booking`), `sender` (ref `User`), `receiver` (ref `User`), `message`, `type` (`text`, `emergency`, `system`), `isRead`, `attachments[]`.

#### 7. `Review` (`backend/models/Review.js`)
- Fields: `user`, `booking`, `vehicle`, `station`, `rating` (1–5), `comment` (max 500 chars), `type` (`vehicle` or `station`).

#### 8. `Favorite` (`backend/models/Favorite.js`)
- Fields: `user`, `vehicle`.
- **Compound Unique Index:** `favoriteSchema.index({ user: 1, vehicle: 1 }, { unique: true })` prevents duplicate favorites at the database level.

---

## 7. Authentication & Security Architecture

### 7.1 Dual-Channel JWT Auth (HttpOnly Cookie + Bearer Header)

```mermaid
sequenceDiagram
    participant U as React Frontend
    participant API as Express Auth Controller
    participant DB as MongoDB (User)

    U->>API: POST /api/auth/register or /login
    API->>DB: Validate & lookup User (trimmed lowercase email, phone)
    API->>API: bcrypt.compare(password, user.password)
    API->>API: jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: "30d" })
    API-->>U: Set-Cookie: jwt=... (httpOnly, sameSite, secure) + JSON { ..., station, phone, token }
    U->>U: localStorage.setItem("token", data.token)

    Note over U,API: Subsequent Protected Request
    U->>API: GET /api/bookings/mybookings (Bearer token + Cookie: jwt)
    API->>API: protectRoute checks Bearer header first, then req.cookies.jwt
    API->>DB: User.findById(decoded.userId).select("-password")
    API-->>U: 200 OK (req.user attached)
```

- On logout (`Navbar.jsx` or Socket `role_changed`/`force_logout`), the frontend calls `POST /api/auth/logout` (clearing the `jwt` cookie) **and** executes `localStorage.removeItem('token')` cleanly in a `finally` block.
- `authController.js` normalizes emails (`trim().toLowerCase()`), requires `phone` on registration, checks both `email` and `phone` duplicates, and returns `station` so `SocketContext` can join `station_{id}` right after a Station Master logs in.

### 7.2 Rate Limiting (`backend/middleware/rateLimiter.js`)

| Limiter | Window | Max Requests | Applied To |
|---|---|---|---|
| `authLimiter` | 15 minutes | 5 | `POST /api/auth/register`, `POST /api/auth/login` |
| `paymentLimiter` | 1 minute | 10 | `POST /api/payments/create-order`, `POST /api/payments/verify` |
| `bookingLimiter` | 10 minutes | 20 | `POST /api/bookings` |
| `otpLimiter` | 1 hour | 3 | `POST /api/otp/send` |
| `generalLimiter` | 15 minutes | 100 | Exported in `rateLimiter.js` |

### 7.3 CORS Configuration (`backend/server.js`)
- Whitelists `FRONTEND_URL` / `CLIENT_URL` + `localhostOrigins` (`5173`, `5174`, `5175` on `localhost`/`127.0.0.1`) with `credentials: true`. Allows `!origin` for server-to-server webhooks and API clients.

---

## 8. Complete Booking Lifecycle, Concurrency, Modifications & One-Way Trips

### 8.1 Booking State Machine

```mermaid
stateDiagram-v2
    [*] --> confirmed: createBooking() sets status="confirmed", paymentStatus="pending", vehicle="reserved"
    confirmed --> confirmed: Payment verified -> paymentStatus="completed", cancel timeout job
    confirmed --> cancelled: Payment timeout (BullMQ / 1m Cron) OR payment.failed OR Master cancels -> vehicle="available"
    confirmed --> active: Station Master starts ride (requires paymentStatus=="completed") -> vehicle="in-use", schedule overtime job
    active --> completed: Station Master ends ride -> vehicle="available", update return station, totalRides++, cancel overtime
    active --> cancelled: Station Master / Super Admin emergency cancel -> vehicle="available", cancel overtime
```

### 8.2 Step-by-Step Booking Creation (`POST /api/bookings`)

Inside `bookingController.js -> createBooking()`:
1. **Start MongoDB ACID Transaction:** `mongoose.startSession()` + `session.startTransaction()`.
2. **Validations (`400` + `abortTransaction()`):**
   - Required fields present (`vehicleId`, `stationId`, `startTime`, `endTime`).
   - Start time in the future, with **minimum 30-minute lead time**.
   - Duration between **1 hour** and **7 days (168 hours)**.
   - Station operating hours: **6:00 AM to 11:00 PM**.
   - Managed station check: `User.countDocuments({ station: stationId, role: 'station-master' }) > 0`.
3. **Server-Side Pricing:** `totalCost = durationHours * vehicle.pricePerHour`.
4. **Security Deposit:** `Math.min(Math.max(totalCost * 0.1, 500), 5000)` -> **10% of rental cost, clamped between ₹500 and ₹5,000**.
5. **One-Way Trips:** If `returnStationId !== stationId` and `vehicle.allowOneWayTrip === true`, adds `oneWayFee = vehicle.oneWayDropOffFee || 500`. When the ride is later marked `completed` in `stationMasterController.js`, the vehicle's `station` and `currentLocation` are updated to `returnStation`!
6. **Atomic Overlap Check:** Finds any non-cancelled booking for the same vehicle where `startTime < requestedEndTime && endTime > requestedStartTime` inside `.session(session)` -> returns `409 Conflict` if overlapped.
7. **Smart Payment Window:** **2 hours** if booking is 12+ hours ahead; **30 minutes** otherwise.
8. **Post-Commit:** Schedules BullMQ `payment-timeout` job, emits `dashboard_refresh` to `station_${stationId}`, and schedules a 1-hour-prior `booking_reminder` socket alert.

### 8.3 Booking Modification & Active Ride Extension (`PUT /api/bookings/:bookingId/modify`)
- Allowed for `['pending-confirmation', 'confirmed', 'active']`.
- Validates `1 <= newDuration <= 168` hours and checks overlapping conflicts excluding `_id: { $ne: bookingId }`.
- Re-calculates `additionalCost` server-side and records the entry in `booking.modifications[]`.
- If `booking.status === 'active'`:
  - **Reschedules the BullMQ `overtime` job** to the new `endTime + gracePeriodMinutes`!
  - If `extend` with `additionalCost > 0`, sets `paymentStatus = 'pending'` (10-min deadline) and returns `requiresPayment: true` so `ModifyBookingModal` opens `PaymentModal` showing `Extension Amount Due` (`additionalCost`).

---

## 9. Payment System — Razorpay, HMAC Verification, Webhooks & Unlinked Recovery

### 9.1 Payment Sequence Diagram

```mermaid
sequenceDiagram
    participant C as Customer Browser
    participant API as Express Payment Controller
    participant RZP as Razorpay API
    participant DB as MongoDB
    participant Q as BullMQ / Redis
    participant IO as Socket.IO

    C->>API: POST /api/payments/create-order { bookingId }
    API->>DB: Booking.findById(bookingId)
    Note over API: Amount = totalCost + securityDeposit<br/>(or lastMod.additionalCost if active extension)
    API->>RZP: razorpay.orders.create({ amount: paise, currency: "INR", notes })
    RZP-->>API: { id: order_xxx, amount, currency }
    API-->>C: { orderId, amount, currency, keyId }

    C->>RZP: Opens window.Razorpay(options) Checkout Modal
    RZP-->>C: Callback handler({ razorpay_order_id, razorpay_payment_id, razorpay_signature })

    C->>API: POST /api/payments/verify (order_id, payment_id, signature, bookingId)
    API->>API: HMAC-SHA256(order_id + "|" + payment_id, RAZORPAY_KEY_SECRET)
    alt Signature Valid
        API->>DB: finalizeSuccessfulPayment() -> paymentStatus="completed", securityDeposit="held", totalSpent += totalCost
        API->>Q: cancelPaymentTimeoutJob(bookingId) & addEmailJob(booking, user)
        API->>IO: Emit "booking_confirmed" to userId & "dashboard_refresh" to station + super_admin
        API-->>C: 200 { success: true, status: "completed" }
    else Signature Invalid
        API-->>C: 400 Invalid payment signature
    end

    Note over RZP,API: Asynchronous Backup (Server-to-Server)
    RZP->>API: POST /api/payments/webhook (raw Buffer body + x-razorpay-signature)
    API->>API: Verify HMAC-SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)
    API->>DB: Handle payment.captured / payment.failed / refund.processed
```

### 9.2 Key Payment Details (`backend/controllers/paymentController.js`)
- **Idempotency:** Duplicate `/verify` calls with the same `razorpay_payment_id` when already `completed` return `200` immediately without double-charging `totalSpent` or sending duplicate emails.
- **Raw Webhook Body:** `app.use('/api/payments/webhook', express.raw({ type: 'application/json' }))` is mounted before `express.json()` in `server.js` so `HMAC-SHA256` matches the exact incoming payload bytes.
- **Unlinked Payment Recovery:** If DB update fails after Razorpay captures payment, `handleUnlinkedPayment` marks `paymentStatus = 'unlinked'`, retries once, or calls `initiateRefund` (which also frees `booking.vehicle`). Additionally, the 10-minute `cronJobs.js` loop calls `recoverUnlinkedBooking(booking)` for any missed unlinked records.

---

## 10. Refund System & Staff Approval Workflow

Implemented in `backend/controllers/refundController.js`, `backend/routes/refundRoutes.js`, `RefundPage.jsx`, and `RefundRequestsManager.jsx`:

### 10.1 Cancellation & Completion Refund Rules

| Booking Status | Timing Before `startTime` | Rental Cost Refunded | Security Deposit |
|---|---|---|---|
| `cancelled` | **> 24 hours** | **100%** of `totalCost` | **100%** refunded (if `held`) |
| `cancelled` | **12 to 24 hours** | **75%** of `totalCost` | **100%** refunded (if `held`) |
| `cancelled` | **6 to 12 hours** | **50%** of `totalCost` | **100%** refunded (if `held`) |
| `cancelled` | **< 6 hours** | **25%** of `totalCost` | **100%** refunded (if `held`) |
| `completed` | After ride ends | 0% | **100%** refunded if `held` and `deductedAmount` is 0/falsy |

### 10.2 Refund Approval Flow

```mermaid
flowchart LR
    A["Customer requests refund on RefundPage<br/>POST /api/refund/request"] --> B["booking.refund.status = 'pending'"]
    B --> C{"Station Master (own station) or Super Admin<br/>views RefundRequestsManager (GET /api/refund/requests)<br/>POST /api/refund/process/:bookingId"}
    C -->|approve: true| D["razorpay.payments.refund(paymentId, amount*100)<br/>refund.status = 'processing'<br/>securityDeposit.status = 'released'<br/>Notify customer"]
    C -->|approve: false| E["Reject: refund.status = 'none'<br/>Notify customer"]
    D --> F["Razorpay Webhook: refund.processed<br/>refund.status = 'completed'"]
```

---

## 11. Real-Time Engine — Socket.IO, Rooms & Redis Adapter

- **Authentication (`middleware/socketAuth.js`):** Extracts JWT from `handshake.auth.token`, query, or `jwt` cookie and attaches `socket.userId` + `socket.userRole`.
- **Room Access Control (`validateRoomAccess`):**
  - `{userId}`: Personal room (auto-joined on connect).
  - `station_{stationId}`: Restricted to `station-master` and `super-admin`.
  - `super_admin_room`: Restricted to `super-admin`.
- **Events:** `notification`, `booking_confirmed`, `booking_reminder`, `booking_update`, `dashboard_refresh`, `new_message`, `role_changed`, `force_logout`, `joinAdminRooms`, `join_room`.
- **Redis Adapter:** Uses `@socket.io/redis-adapter` (`pubClient`/`subClient`) for multi-server scaling, falling back silently to local memory if Redis is offline.

---

## 12. Background Jobs — BullMQ Workers & Node-Cron Schedulers

```mermaid
flowchart LR
    subgraph Producers["Controllers"]
        C1["paymentController<br/>finalizeSuccessfulPayment()"]
        C2["bookingController<br/>createBooking()"]
        C3["stationMasterController<br/>updateBookingStatus('active')"]
    end

    subgraph Queues["BullMQ Queues (Redis)"]
        Q1["emails queue<br/>(3 attempts, exp backoff 5s)"]
        Q2["paymentTimeout queue<br/>(jobId: payment-timeout-{id})"]
        Q3["overtime queue<br/>(jobId: overtime-{id})"]
    end

    subgraph Workers["BullMQ Workers"]
        W1["emailWorker.js<br/>(concurrency: 2)<br/>PDFKit + Nodemailer"]
        W2["paymentTimeoutWorker.js<br/>(concurrency: 5)<br/>Cancels unpaid booking at deadline"]
        W3["overtimeWorker.js<br/>(concurrency: 5)<br/>1.5x billing + self-reschedules every 1h"]
    end

    subgraph Crons["Node-Cron Watchdogs"]
        CR1["paymentTimeout.js (* * * * *)<br/>Every 1m: 10m reminders + fallback timeouts"]
        CR2["cronJobs.js (*/5 * * * *)<br/>Every 5m: stuck 'processing' alert"]
        CR3["cronJobs.js (*/10 * * * *)<br/>Every 10m: recoverUnlinkedBooking()"]
        CR4["cronJobs.js (0 */3 * * * + 5s startup)<br/>Every 3h: warm super_admin_analytics cache"]
    end

    C1 -->|addEmailJob| Q1 --> W1
    C2 -->|schedulePaymentTimeoutJob| Q2 --> W2
    C1 -.->|cancelPaymentTimeoutJob| Q2
    C3 -->|scheduleOvertimeJob| Q3 --> W3
    W3 -.->|scheduleOvertimeRecheckJob 1h| Q3
```

---

## 13. Caching Strategy — Redis + In-Memory Fallback & Cache Warming

Implemented in `backend/services/cacheService.js`:
- Connects to Redis (`connectTimeout: 2000`, max 2 retries). If Redis is offline, automatically falls back to a local JavaScript `Map` with TTL tracking.
- **Cached Keys:**
  1. `public:stations` (`GET /api/public/stations`): TTL **1 hour (3600s)**, explicitly invalidated via `cacheService.del('public:stations')` in `createStation` and `updateStation`.
  2. `super_admin_analytics` (`GET /api/super-admin/analytics`): TTL **12 hours (43200s)**, pre-warmed 5 seconds after startup and every **3 hours** (`0 */3 * * *`) by `cronJobs.js`.

---

## 14. Notifications, PDF Invoices & Email Pipeline

- **In-App + Push Notifications (`notificationController.js`):** `createNotificationUtil` stores a `Notification` document (30-day TTL) and pushes it immediately via Socket.IO (`notification` event) to `NotificationBell.jsx` and `PushNotifications.jsx` (5s toast + Browser Desktop Notification).
- **PDFKit Tax Invoices (`invoiceService.js`):**
  - Generated automatically into `backend/uploads/invoices/invoice_<bookingId>.pdf` when `sendBookingConfirmationEmail` runs.
  - Also downloadable anytime on paid bookings via **`GET /api/bookings/:bookingId/invoice`** and the **Invoice PDF** button in `MyBookings.jsx` (generates on-demand if missing and streams via `res.download`).

---

## 15. Messaging, Emergency SOS, Phone OTP, Reviews & Favorites

| Feature | Backend Files | Frontend Files | Key Mechanics |
|---|---|---|---|
| **Booking Live Chat** | `messageController.js`, `messageRoutes.js`, `Message.js` | `ChatModal.jsx` | Customer ↔ Station Master messages scoped to `bookingId`; marks unread messages read on fetch; emits `new_message` via Socket.IO |
| **Emergency SOS** | `POST /api/messages` (`type: 'emergency'`) | `EmergencyButton.jsx` | Available on `active` rides in `MyBookings.jsx`; sends urgent alert directly to the station master |
| **Phone OTP Verification** | `otpController.js`, `otpRoutes.js` | `PhoneVerification.jsx` (mounted on `ProfilePage.jsx`) | Generates 6-digit OTP via `crypto.randomInt(100000, 999999)` with 10-min expiry, protected by `otpLimiter` (3/hr), validates uniqueness across accounts, returns `devOtp` in non-production for local testing |
| **Reviews & Ratings** | `reviewController.js`, `reviewRoutes.js`, `Review.js` | `ReviewModal.jsx`, `StarRating.jsx` | Only allowed on `'completed'` bookings; one review per `(bookingId, type)` for `'vehicle'` and `'station'` |
| **Favorites & Rating Sort** | `favoriteController.js`, `favoriteRoutes.js`, `publicRoutes.js` | `FavoritesPage.jsx`, `VehicleCard.jsx`, `VehiclesPage.jsx` | Compound unique index `{ user: 1, vehicle: 1 }`; aggregates real `averageRating` & `totalReviews` on `/api/favorites` and `/api/public/vehicles` to power real rating display & rating sort |

---

## 16. Station Master & Super Admin Operations + Analytics

- **Station Master (`stationMasterController.js`, `StationMasterDashboard.jsx`):**
  - Parallel `Promise.all` + `.lean()` queries for station dashboard (`vehicles`, `confirmedBookings`, `activeRides` flagged with `isOverdue`).
  - Validates transitions (`confirmed -> active`, `active -> completed`, or `-> cancelled`), requires `paymentStatus === 'completed'` before starting a ride, updates `vehicle.station` & `currentLocation` on one-way completion, increments `user.totalRides`, and embeds `RefundRequestsManager`.
- **Super Admin (`superAdminController.js`, `SuperAdminDashboard.jsx`):**
  - **7 tabs:** `StationManager`, `VehicleManager`, `UserManager` (Staff Management), `CustomerManager`, `ActiveRidesManager`, `RefundRequestsManager`, and `SystemAnalytics`.
  - Enforces max **3 station masters per station**, requires `phone` when creating/editing masters, deletes vehicles automatically if the last master is demoted, emits `role_changed`/`force_logout` via Socket.IO, blocks deleting users with booking history (`409`) while cascading cleanup for zero-booking users, and uploads vehicle images via Multer (`backend/images/`).
  - **System Analytics (`SystemAnalytics.jsx` -> `GET /api/super-admin/analytics`):** Runs 5 parallel aggregations/counts (`financials`, `fleet`, `topStations`, `monthlyRevenue`, cached 12h in Redis).
  - **User Analytics (`AnalyticsDashboard.jsx` -> `GET /api/bookings/analytics`):** Computes real `avgRating` from `Review`, total bookings, total spent, hours driven, top vehicles, and 6-month spending breakdown.

---

## 17. Frontend Architecture — React 19, Context API, Routing & Components

- **Provider Tree (`main.jsx`):** `BrowserRouter` → `ThemeProvider` → `AuthProvider` (`/api/auth/me` session restore) → `SocketProvider` (connects when `authUser` exists, joins admin/station rooms, listens for `role_changed` / `force_logout`) → `App.jsx`.
- **Route Guards (`App.jsx`):**
  - Public: `/`, `/login`, `/register`, `/vehicles`
  - `UserRoute`: `/profile`, `/favorites`, `/analytics`, `/refunds`
  - `StationMasterRoute`: `/dashboard`
  - `AdminRoute`: `/super-admin`, `/super-admin/station/:id`, `/super-admin/user/:id`
- **Axios (`services/api.js`):** Sets `withCredentials: true` and attaches `Authorization: Bearer <token>` from `localStorage` on every request.

---

## 18. Docker, Nginx Reverse Proxy & Deployment

```mermaid
flowchart LR
    Client["User Browser<br/>http://localhost:5173"] -->|Port 5173:80| FE["ev-frontend (Nginx Alpine)"]
    subgraph evNetwork["ev-network (Docker Bridge)"]
        FE -->|"/api/* & /socket.io/*"| BE["ev-backend (Node 18 Alpine)<br/>Port 5000 SHIELDED from host"]
        BE -->|27017| Mongo[("ev-mongo (mongo:6.0)")]
        BE -->|6379| Redis[("ev-redis (redis:7-alpine)")]
    end
    Mongo --- V1[("mongo-data volume")]
    Redis --- V2[("redis-data volume")]
    BE --- V3[("backend-uploads volume")]
```

- **Multi-stage Frontend Dockerfile:** Builds React static bundle with Node 18 (`VITE_API_URL=/`), copies `dist/` to `nginx:alpine`.
- **Nginx (`frontend/nginx.conf`):** Uses `try_files $uri $uri/ /index.html;` for SPA routing, proxies `/api/` to `http://backend:5000`, and forwards HTTP/1.1 `Upgrade` headers on `/socket.io/` for WebSockets. Backend port `5000` is shielded behind Nginx.

---

## 19. Complete REST API Reference Table

| Domain | Mount Prefix | Exact Endpoints | Protection |
|---|---|---|---|
| **Auth** | `/api/auth` | `POST /register`, `POST /login`, `POST /logout`, `GET /me` | `authLimiter` on register/login; `protectRoute` on `/me` |
| **Public** | `/api/public` | `GET /stations` (cached 1h), `GET /vehicles?stationId&startTime&endTime` (with ratings) | Public |
| **Bookings** | `/api/bookings` | `POST /`, `GET /mybookings`, `GET /analytics`, `GET /vehicle/:vehicleId/availability`, `PUT /:bookingId/modify`, `GET /:bookingId/invoice` | `protectRoute` (+ `bookingLimiter` on `POST /`) |
| **Payments** | `/api/payments` | `POST /create-order`, `POST /verify`, `POST /webhook` | `protectRoute` + `paymentLimiter` (webhook uses raw HMAC signature) |
| **Refunds** | `/api/refund` | `POST /request`, `GET /status/:bookingId`, `GET /requests`, `POST /process/:bookingId` | `protectRoute` (`stationMaster` on `/requests` & `/process`) |
| **OTP** | `/api/otp` | `POST /send` (`otpLimiter`), `POST /verify`, `GET /status` | `protectRoute` |
| **Notifications** | `/api/notifications` | `POST /`, `GET /`, `PUT /:notificationId/read`, `POST /test` | `protectRoute` |
| **Messages** | `/api/messages` | `POST /`, `GET /booking/:bookingId`, `GET /unread-count` | `protectRoute` |
| **Reviews** | `/api/reviews` | `POST /` (`protectRoute`), `GET /vehicle/:vehicleId`, `GET /vehicle/:vehicleId/rating` | Mixed |
| **Favorites** | `/api/favorites` | `POST /toggle/:vehicleId`, `GET /`, `GET /check/:vehicleId` | `protectRoute` |
| **Station Master** | `/api/station-master` | `POST /vehicles`, `GET /bookings/pending`, `PUT /bookings/:id`, `GET /dashboard-data` | `protectRoute` + `stationMaster` |
| **Super Admin** | `/api/super-admin` | `GET /analytics`, `POST /stations`, `GET /stations`, `GET /stations/overview`, `GET /stations/:id`, `PUT /stations/:id`, `GET /staff-data`, `POST /cleanup-unmanaged`, `GET /users/regular`, `DELETE /users/regular/:userId`, `GET /users/:id/details`, `GET /users/masters`, `POST /users/masters`, `PUT /users/masters/:id`, `DELETE /users/masters/:userId`, `POST /vehicles` (`upload.single('image')`), `GET /vehicles`, `PUT /vehicles/:vehicleId` (`upload.single('image')`), `DELETE /vehicles/:vehicleId`, `GET /rides/active`, `PUT /rides/:bookingId/cancel` | `protectRoute` + `superAdmin` |

---

## 20. Interview Prep: Data Model Critique, Breaking Your Own Auth & Key Q&As

### 20.1 Data Model Decision & What I Would Change Now
- **Decision made:** Embedded subdocuments inside `Booking` (`securityDeposit`, `overtimeCharges`, `refund`, `modifications[]`) while referencing `User`, `Vehicle`, and `Station` via `ObjectId`. That keeps single-booking reads fast for dashboards.
- **What I would change now:** Move to a **relational database (PostgreSQL)** for financial/booking data so:
  1. Overlapping booking prevention can be enforced directly by PostgreSQL (`EXCLUDE USING gist` on `tstzrange(start_time, end_time)`), not only at the application layer.
  2. Foreign keys (`ON DELETE RESTRICT`) prevent orphaned records without manual application-level cascade deletes.
  3. Payment, refund, and modification histories live in normalized audit tables rather than growing arrays inside a document.

### 20.2 "Try to Break Your Own Authentication" (Honest Security Critique)
1. **What is solid:** Passwords hashed with `bcryptjs` (salt rounds 10), `protectRoute` verifies JWT signature and re-fetches user from DB (`select('-password')`), `stationMaster` and `superAdmin` guards return `403`, `authLimiter` caps login/register to 5 tries per 15 minutes, and `HttpOnly` cookies block JS access.
2. **Where I could break / improve it:**
   - **Dual storage (`localStorage` + cookie):** Because the SPA also saves the token in `localStorage` for `Authorization: Bearer` headers and Socket.IO auth, any future XSS vulnerability could read `localStorage`. Using short-lived access tokens (15m) + `HttpOnly` refresh token rotation would harden this.
   - **Stateless revocation:** Logging out clears cookies and `localStorage`, but a stolen 30-day JWT stays valid until expiry unless paired with a Redis token blacklist or token-version check on `User`.
   - **Socket `joinAdminRooms`:** While `validateRoomAccess` checks `socket.userRole` from the verified JWT, `joinAdminRooms` currently reads `user.station` from the client event payload instead of fetching the authoritative `station` from MongoDB using `socket.userId`.

### 20.3 Core Interview Questions & Short, Clear Answers

1. **How do you prevent two users from booking the same vehicle at the same time?**
   - `createBooking()` runs the time-slot overlap query (`startTime < requestedEndTime && endTime > requestedStartTime` excluding `cancelled`) and the booking creation + vehicle reservation inside a **MongoDB transaction** (`mongoose.startSession()` + `session.startTransaction()`). If a conflict exists, it aborts and returns `409 Conflict`.
2. **Why calculate prices, deposits, and refund amounts on the backend?**
   - Client requests can be modified in browser DevTools or Postman. The backend fetches `vehicle.pricePerHour` from MongoDB, validates time bounds, computes `totalCost` + `oneWayFee`, clamps the 10% security deposit between ₹500 and ₹5,000, and calculates refund tiers from booking timestamps.
3. **Walk through the Razorpay payment & webhook flow.**
   - Backend creates a Razorpay order in paise (`POST /api/payments/create-order`). After checkout, frontend sends `order_id`, `payment_id`, and `signature` to `POST /api/payments/verify`, which verifies `HMAC-SHA256(order_id + "|" + payment_id, RAZORPAY_KEY_SECRET)`. As a backup if the browser closes, Razorpay sends a `payment.captured` webhook to `/api/payments/webhook` (parsed with `express.raw` so the raw bytes verify cleanly).
4. **How does idempotency work in payment verification?**
   - If a user or webhook triggers verification twice for the same `razorpay_payment_id`, `verifyPayment` sees `booking.paymentStatus === 'completed'` and returns success immediately without double-counting `user.totalSpent` or queueing duplicate confirmation emails.
5. **What if payment succeeds on Razorpay, but our DB save fails?**
   - We mark the booking `paymentStatus = 'unlinked'`, retry once, and if it still fails, automatically issue a Razorpay refund via `initiateRefund()` and release the vehicle. A 10-minute cron job also calls `recoverUnlinkedBooking()` as a safety net.
6. **Why use BullMQ instead of `setTimeout` for timeouts and overtime?**
   - `setTimeout` disappears if the server restarts and cannot share state across instances. BullMQ persists delayed jobs in Redis (`payment-timeout-{id}`, `overtime-{id}`), lets us cancel them deterministically when payment arrives or a ride ends, and retries failed email jobs automatically.
7. **What happens if Redis goes down?**
   - The app degrades gracefully without crashing: `cacheService` falls back to a local JavaScript `Map` with TTL expiry, `queueService` executes confirmation emails inline synchronously, the 1-minute `paymentTimeout.js` cron covers payment expiry, and Socket.IO runs on its in-memory adapter.
8. **How does the overtime billing system work?**
   - When a ride becomes `active`, a BullMQ job is scheduled for `endTime + 15 minutes` (grace period). If the ride is still `active` when it fires, `overtimeWorker` charges `Math.ceil(overdueHours) * (pricePerHour * 1.5)`, alerts the user and station master, and schedules the next check 1 hour later until the ride finishes.
9. **How does Docker + Nginx work in production?**
   - `docker-compose.yml` runs `mongo`, `redis`, `backend`, and `frontend` on `ev-network`. The Node backend (port 5000) is hidden from the host; Nginx serves the React build on port 80 (mapped to `5173`), uses `try_files $uri $uri/ /index.html` for SPA routing, and reverse-proxies `/api/` and WebSocket `/socket.io/` to `backend:5000`.

---

## 21. Appendices: Environment Variables & HTTP Status Codes

### Appendix A: Environment Variables

| Variable | Side | Purpose |
|---|---|---|
| `PORT` | Backend | Express & Socket.IO listening port (default `5000`) |
| `MONGO_URI` | Backend | MongoDB connection URI (`mongodb://mongo:27017/ev-rental` in Docker) |
| `REDIS_URL` | Backend | Redis connection URI (`redis://redis:6379` in Docker) |
| `JWT_SECRET` | Backend | Secret key for signing/verifying JWTs |
| `NODE_ENV` | Backend | `development` or `production` (controls CORS, cookie flags, and `devOtp`) |
| `FRONTEND_URL` / `CLIENT_URL` | Backend | Allowed frontend origin(s) for CORS & cross-site cookies |
| `RAZORPAY_KEY_ID` | Backend | Razorpay public key ID sent to Checkout modal |
| `RAZORPAY_KEY_SECRET` | Backend | Secret used to create orders, verify HMAC signatures, and process refunds |
| `RAZORPAY_WEBHOOK_SECRET` | Backend | Secret used to verify `x-razorpay-signature` on `/api/payments/webhook` |
| `EMAIL_USER` / `EMAIL_PASS` | Backend | Gmail credentials for Nodemailer |
| `VITE_API_URL` | Frontend | Base URL for Axios & Socket.IO (`/` behind Nginx, `http://localhost:5000` locally) |

### Appendix B: HTTP Status Codes Used Across Controllers

| Code | Meaning | Real Examples in This Project |
|---|---|---|
| `200` | OK | Login, fetch bookings, payment verified, refund requested, PDF downloaded |
| `201` | Created | User registered, booking created, vehicle/station/review created |
| `400` | Bad Request | Missing phone, invalid OTP, past start time, <30 min lead time, <1h or >7d duration, outside 6 AM–11 PM, invalid Razorpay signature |
| `401` | Unauthorized | Missing/invalid/expired JWT, wrong email or password |
| `403` | Forbidden | Customer trying to access `/api/super-admin/*`, `/api/station-master/*`, or another user's invoice |
| `404` | Not Found | Booking, vehicle, station, or user not found |
| `409` | Conflict | Overlapping booking time slot, station already has 3 masters, deleting user with booking history |
| `429` | Too Many Requests | Rate limiter triggered (`authLimiter`, `paymentLimiter`, `bookingLimiter`, `otpLimiter`) |
| `500` | Internal Server Error | Unexpected DB/Razorpay failure |
