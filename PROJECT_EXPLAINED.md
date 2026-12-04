# EVGo — Complete Project Explanation & Interview Preparation Guide

> **Beginner-Friendly, Zero-Omission Technical Guide**
>
> This guide explains **every single concept, file, diagram, flow, and design decision** in the **EV-Rental-System (EVGo)** project. Every path, formula, status code, and behavior documented here is verified directly against the actual codebase (`backend/` and `frontend/`).

---

## Table of Contents

1. [Project Overview & Real-World Problem](#1-project-overview--real-world-problem)
2. [Complete Technology Stack (What & Why)](#2-complete-technology-stack-what--why)
3. [System Architecture & Request Lifecycle](#3-system-architecture--request-lifecycle)
4. [Complete Project Folder Structure](#4-complete-project-folder-structure)
5. [User Roles & Access Control Matrix](#5-user-roles--access-control-matrix)
6. [Database Design — MongoDB, Mongoose & All 10 Models](#6-database-design--mongodb-mongoose--all-10-models)
7. [Authentication & Security Architecture](#7-authentication--security-architecture)
8. [Complete Booking Lifecycle, Concurrency & One-Way Trips](#8-complete-booking-lifecycle-concurrency--one-way-trips)
9. [Payment System — Razorpay, HMAC Verification, Webhooks & Unlinked Recovery](#9-payment-system--razorpay-hmac-verification-webhooks--unlinked-recovery)
10. [Refund System & Tiered Cancellation Policy](#10-refund-system--tiered-cancellation-policy)
11. [Real-Time Engine — Socket.IO, Rooms & Redis Adapter](#11-real-time-engine--socketio-rooms--redis-adapter)
12. [Background Jobs — BullMQ Workers & Node-Cron Schedulers](#12-background-jobs--bullmq-workers--node-cron-schedulers)
13. [Caching Strategy — Redis + In-Memory Fallback & Cache Warming](#13-caching-strategy--redis--in-memory-fallback--cache-warming)
14. [Notifications, PDF Invoices & Email Pipeline](#14-notifications-pdf-invoices--email-pipeline)
15. [Loyalty, Tiers & Referral Program](#15-loyalty-tiers--referral-program)
16. [Support Ticket System & SLA Tracking](#16-support-ticket-system--sla-tracking)
17. [Messaging, Emergency SOS, Phone OTP, Reviews & Favorites](#17-messaging-emergency-sos-phone-otp-reviews--favorites)
18. [Station Master & Super Admin Operations + Analytics](#18-station-master--super-admin-operations--analytics)
19. [Frontend Architecture — React 19, Context API, Routing & Components](#19-frontend-architecture--react-19-context-api-routing--components)
20. [Docker, Nginx Reverse Proxy & Deployment](#20-docker-nginx-reverse-proxy--deployment)
21. [Complete REST API Reference Table](#21-complete-rest-api-reference-table)
22. [Codebase Evolution & Honest Caveats (Know Before Your Interview!)](#22-codebase-evolution--honest-caveats-know-before-your-interview)
23. [Top 15 Interview Questions & Model Answers](#23-top-15-interview-questions--model-answers)
24. [Appendices: Environment Variables & HTTP Status Codes](#24-appendices-environment-variables--http-status-codes)

---

## 1. Project Overview & Real-World Problem

### What is EVGo?

**EVGo (EV-Rental-System)** is a full-stack web application for renting **Electric Vehicles (EVs)** by the hour across multiple physical rental stations.

Instead of a simple "CRUD app" (Create, Read, Update, Delete), this project models **real-world rental operations**:
- **Time-slot availability & double-booking prevention** using MongoDB ACID transactions.
- **Server-side price, security deposit, and one-way fee calculation** so users cannot tamper with prices in browser DevTools.
- **Razorpay payments** with cryptographic signature verification, asynchronous webhooks, and automatic refunds if a booking update crashes after payment succeeds.
- **Automated background jobs** (BullMQ on Redis + `node-cron`) for cancelling unpaid bookings at exact deadlines, billing hourly overtime charges after a 15-minute grace period, sending PDF-attached confirmation emails, and pre-warming admin analytics.
- **Real-time updates** via Socket.IO (booking confirmations, live station dashboard refreshes, chat messages, emergency SOS alerts, and forced logouts on role changes).

### End-to-End Customer Journey

```mermaid
flowchart LR
    A["1. Browse Stations & EVs"] --> B["2. Register / Login (JWT)"]
    B --> C["3. Pick Time Slot & Station"]
    C --> D["4. Book Vehicle (DB Transaction)"]
    D --> E["5. Pay via Razorpay + Deposit"]
    E --> F["6. Receive PDF Invoice Email"]
    F --> G["7. Station Master Starts Ride"]
    G --> H["8. Ride Active (Chat / Extend / SOS)"]
    H --> I["9. Station Master Ends Ride"]
    I --> J["10. Reviews, Loyalty & Refunds"]
```

---

## 2. Complete Technology Stack (What & Why)

### 2.1 Backend Stack (`backend/package.json`)

| Package | What It Is (Beginner Explanation) | Why It Is Used in This Project |
|---|---|---|
| **Node.js (>=18)** | JavaScript runtime outside the browser | Executes backend API, Socket.IO server, and background workers |
| **Express (`^5.1.0`)** | Minimalist web framework for Node.js | Defines REST API routes, parses requests, runs middleware |
| **MongoDB + Mongoose (`^8.18.1`)** | NoSQL document database + Object Data Modeling (ODM) library | Stores users, vehicles, bookings, tickets; provides schemas, validation, hooks, indexes, and transactions |
| **jsonwebtoken (`^9.0.2`)** | Creates and verifies digitally signed JWT tokens | Stateless authentication across HTTP APIs and Socket.IO handshakes |
| **bcryptjs (`^3.0.2`)** | Password hashing library using salted hashing | Hashes passwords before saving to DB (`pre('save')` hook) — never stores plain text |
| **cookie-parser (`^1.4.7`)** | Parses `Cookie` headers into `req.cookies` | Reads the `jwt` HttpOnly cookie on incoming requests |
| **cors (`^2.8.5`)** | Cross-Origin Resource Sharing middleware | Allows frontend origins (`localhost:5173`, production URL) to send credentials/cookies |
| **Socket.IO (`^4.8.3`)** | Real-time bidirectional communication library (WebSocket + polling fallback) | Live notifications, chat, emergency alerts, dashboard auto-refresh |
| **@socket.io/redis-adapter (`^8.3.0`)** | Redis Pub/Sub adapter for Socket.IO | Broadcasts socket events across multiple backend server instances |
| **ioredis (`^5.11.1`)** | Fast Redis client for Node.js | Powers caching (`cacheService`), BullMQ queues, and Socket.IO Redis adapter |
| **bullmq (`^5.78.0`)** | Redis-backed distributed job queue | Delayed payment timeouts, hourly overtime billing, retryable email jobs |
| **node-cron (`^4.2.1`)** | Cron-style task scheduler | Runs periodic checks every 1 min, 5 min, 10 min, and 3 hours |
| **razorpay (`^2.9.6`)** | Official Razorpay Node.js SDK | Creates payment orders and processes refunds (`stripe` is listed in `package.json`, though Razorpay is the active payment provider) |
| **nodemailer (`^7.0.12`)** | Email transport library | Sends booking confirmation emails via Gmail SMTP |
| **pdfkit (`^0.19.0`)** | Programmatic PDF generator | Generates itemized rental tax invoices attached to confirmation emails |
| **multer (`^2.0.2`)** | `multipart/form-data` file upload middleware | Uploads vehicle images in Super Admin fleet management |
| **express-rate-limit (`^8.2.1`)** | Request rate limiter middleware | Protects auth, booking, payment, and OTP routes from brute force and spam |
| **dotenv (`^17.2.2`)** | Loads `.env` variables into `process.env` | Keeps secrets (JWT, MongoDB, Razorpay, email passwords) out of source code |

### 2.2 Frontend Stack (`frontend/package.json`)

| Package | What It Is | Why It Is Used in This Project |
|---|---|---|
| **React (`^19.1.1`)** | Component-based UI library | Builds interactive pages, modals, dashboards, and state contexts |
| **Vite (`^7.1.6`)** | Modern frontend dev server & bundler | Fast Hot Module Replacement (HMR) in dev and optimized static build for Nginx |
| **React Router (`react-router-dom ^7.9.1`)** | Client-side SPA router | Handles routes (`/vehicles`, `/profile`, `/dashboard`, `/super-admin`) without page reloads |
| **Tailwind CSS (`^3.4.17`)** | Utility-first CSS framework | Rapid responsive styling and class-based dark mode (`dark:`) |
| **Axios (`^1.12.2`)** | Promise-based HTTP client | Sends REST requests with `withCredentials: true` and JWT `Authorization` header interceptor |
| **socket.io-client (`^4.8.3`)** | Browser client for Socket.IO | Connects to backend WebSocket server and listens for real-time events |
| **react-datepicker (`^8.10.0`) + date-fns (`^4.1.0`)** | Date/time picker UI and date utilities | Lets users pick pickup and return timestamps on `VehiclesPage` |

### 2.3 Infrastructure Stack

| Technology | What It Is | Why It Is Used |
|---|---|---|
| **Docker & Docker Compose** | Container packaging & multi-service orchestration | Runs MongoDB 6, Redis 7, Node.js Backend, and Nginx Frontend together cleanly |
| **Nginx (`nginx:alpine`)** | High-performance web server & reverse proxy | Serves React static files (`dist/`), handles SPA fallback, and proxies `/api/` and `/socket.io/` to backend |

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
        Controllers["15 Domain Controllers<br/>auth, booking, payment, refund, support, loyalty, etc."]
        SocketSrv["Socket.IO Server + socketAuthMiddleware<br/>Rooms: userId, station_id, super_admin_room"]
        Workers["Background Workers & Crons<br/>emailWorker | paymentTimeoutWorker | overtimeWorker | cronJobs | paymentTimeout"]
    end

    subgraph DataLayer["Data & External Services"]
        Mongo[("MongoDB 6.0<br/>10 Collections + Indexes + Transactions")]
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

Beginners often ask: *"Why doesn't the server just call `app.listen(5000)`?"*
- Express (`app`) handles normal HTTP requests (`GET`, `POST`, `PUT`, `DELETE`).
- Socket.IO needs access to the **raw Node.js `http.Server`** so it can intercept HTTP `Upgrade` requests and turn them into persistent **WebSocket** connections on the **exact same port (5000)**.
- Therefore, `backend/server.js` creates `const server = http.createServer(app)`, passes `server` to `new Server(server, ...)`, and calls `server.listen(PORT)`.
- `server.js` also attaches `io` to every request (`req.io = io`) AND sets `global.io = io` so background workers and cron jobs (which have no `req` object) can still emit Socket.IO events!

---

## 4. Complete Project Folder Structure

```text
EV-Rental-System/
├── docker-compose.yml              # Orchestrates mongo, redis, backend, frontend
├── cleanup-db.js                   # Standalone script to clean vehicles from unmanaged stations
├── README.md                       # Project overview
├── PROJECT_EXPLAINED.md            # This complete study & interview guide
│
├── backend/
│   ├── Dockerfile                  # Node 18 Alpine production image
│   ├── package.json                # Backend dependencies ("type": "module")
│   ├── server.js                   # Entry point: MongoDB connect, Express, CORS, Socket.IO, routes, workers
│   ├── seeder.js                   # Seeds stations, users (hashed via User.create), and vehicles
│   ├── cleanup.js                  # Backend-local copy of unmanaged-station vehicle cleanup
│   ├── data/
│   │   ├── stations.js             # 4 sample stations (Downtown Central, Airport West, etc.)
│   │   ├── users.js                # 10 sample users (1 super-admin, 2 station-masters, 7 regular users)
│   │   └── vehicles.js             # 8 sample EV models with hourly pricing
│   ├── models/                     # 10 Mongoose schemas
│   │   ├── User.js
│   │   ├── Vehicle.js
│   │   ├── Station.js
│   │   ├── Booking.js
│   │   ├── Notification.js
│   │   ├── LoyaltyTransaction.js
│   │   ├── SupportTicket.js
│   │   ├── Message.js
│   │   ├── Review.js
│   │   └── Favorite.js
│   ├── middleware/
│   │   ├── protectRoute.js         # JWT verification + stationMaster & superAdmin role guards
│   │   ├── rateLimiter.js          # 5 express-rate-limit configurations
│   │   └── socketAuth.js           # Socket.IO JWT verification + validateRoomAccess ACL
│   ├── routes/                     # 16 Express router files (15 mounted in server.js + legacy userRoutes)
│   ├── controllers/                # 15 controller files containing business logic
│   ├── services/
│   │   ├── cacheService.js         # Redis cache + JavaScript Map TTL fallback
│   │   ├── queueService.js         # BullMQ queues (emails, paymentTimeout, overtime) + inline fallback
│   │   └── invoiceService.js       # PDFKit invoice builder -> backend/uploads/invoices/
│   ├── jobs/
│   │   ├── emailWorker.js          # BullMQ Worker (concurrency: 2) for emails queue
│   │   ├── paymentTimeoutWorker.js # BullMQ Worker (concurrency: 5) for paymentTimeout queue
│   │   ├── overtimeWorker.js       # BullMQ Worker (concurrency: 5) for overtime queue
│   │   ├── paymentTimeout.js       # 1-minute cron fallback + 10-minute payment reminders
│   │   └── cronJobs.js             # Stuck payments (5m), unlinked payments (10m), analytics cache warm (3h + startup)
│   ├── images/                     # Static vehicle photos served at /images/*
│   └── uploads/                    # Generated PDF invoices (uploads/invoices/) and legacy KYC uploads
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
        ├── pages/                  # 13 full-page components
        └── components/             # 19 shared components + 9 super-admin sub-components
```

---

## 5. User Roles & Access Control Matrix

The system enforces **3 distinct roles** stored in `User.role`:

| Capability / Area | `user` (Customer) | `station-master` | `super-admin` |
|---|---|---|---|
| Browse public stations & available vehicles | Yes | Yes | Yes |
| Create, modify, extend, or pay for bookings | Yes | Yes (via user routes) | Yes (via user routes) |
| View personal booking analytics & favorites | Yes | Yes | Yes |
| Loyalty points, referrals, refunds, support tickets | Yes | Yes | Yes |
| Station Dashboard (start/complete/cancel rides at own station) | No | Yes | Yes (`stationMaster` middleware allows both) |
| Add vehicle to own station (`POST /api/station-master/vehicles`) | No | Yes (locked to `req.user.station`) | Yes (can specify `stationId`) |
| Approve/reject refund requests (`POST /api/refund/process/:bookingId`) | No | Yes | Yes |
| View & manage all Support Tickets (`GET /api/support/all/tickets`, update status, escalate) | No | Yes | Yes |
| CRUD Stations, assign/edit/demote Station Masters (max 3 per station) | No | No | Yes |
| Full Fleet CRUD (with Multer image upload), System Analytics, Cancel any active ride, Delete regular users | No | No | Yes |

> **Important Code Detail:** In `backend/middleware/protectRoute.js`, the `stationMaster` guard checks `req.user.role === 'station-master' || req.user.role === 'super-admin'`. That means a `super-admin` automatically inherits all `station-master` permissions too!

---

## 6. Database Design — MongoDB, Mongoose & All 10 Models

### Why MongoDB & Mongoose?
- **MongoDB** is a **document database** storing BSON/JSON documents. Nested structures like `booking.overtimeCharges`, `booking.refund`, `booking.modifications[]`, or `supportTicket.messages[]` live cleanly inside a single document without complex SQL JOINs.
- **Mongoose** adds structure on top of MongoDB: **Schemas** (field types, `required`, `enum`, `min`/`max`, `default`), **References** (`ObjectId` + `ref` + `.populate()`), **Middleware Hooks** (`userSchema.pre('save')`), **Instance Methods** (`matchPassword`), and **Indexes** (fast queries, uniqueness, and automatic TTL expiration).

### 6.1 Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    STATION ||--o{ USER : "assigned station-masters"
    STATION ||--o{ VEHICLE : "home station"
    STATION ||--o{ BOOKING : "pickup & returnStation"
    USER ||--o{ BOOKING : "places"
    VEHICLE ||--o{ BOOKING : "reserved by"
    USER ||--o{ LOYALTY_TRANSACTION : "earns/redeems"
    BOOKING ||--o{ LOYALTY_TRANSACTION : "linked to"
    USER ||--o{ NOTIFICATION : "receives"
    BOOKING ||--o{ REVIEW : "reviewed in"
    USER ||--o{ REVIEW : "writes"
    VEHICLE ||--o{ REVIEW : "rated by"
    USER ||--o{ FAVORITE : "saves"
    VEHICLE ||--o{ FAVORITE : "favorited in"
    BOOKING ||--o{ MESSAGE : "chat thread"
    USER ||--o{ MESSAGE : "sends/receives"
    USER ||--o{ SUPPORT_TICKET : "opens/assigned"
    BOOKING ||--o{ SUPPORT_TICKET : "optional ref"
```

### 6.2 Detailed Breakdown of All 10 Models

#### 1. `User` (`backend/models/User.js`)
| Field Group | Key Fields & Rules | Purpose |
|---|---|---|
| **Identity** | `name` (req), `email` (req, unique), `phone` (req, unique), `password` (req) | Core credentials |
| **Authorization** | `role`: `['user', 'station-master', 'super-admin']` (default `'user'`), `station` (ref `Station`) | Role & assigned station |
| **Phone OTP** | `isPhoneVerified` (bool), `phoneOTP`, `phoneOTPExpires` | SMS/OTP verification state |
| **Driver's License (KYC)** | `driverLicense`: `{ number (sparse), expiryDate, issuingCountry, issuingState, isVerified, verifiedAt, frontImageUrl, backImageUrl }`, `dateOfBirth` | Schema-level KYC & license verification fields |
| **Security Deposit** | `securityDeposit`: `{ amount, isHeld, heldAt, releaseScheduledAt, transactionId }` | User-level deposit summary |
| **Loyalty & Referral** | `loyaltyPoints` (0), `loyaltyTier`: `['bronze', 'silver', 'gold', 'platinum']`, `totalRides`, `totalSpent`, `referralCode` (unique, sparse), `referredBy` (ref `User`) | Rewards, tiers & referrals |

- **Hooks & Methods:**
  - `pre('save')`: Checks `if (!this.isModified('password')) return next()`, generates salt (`bcrypt.genSalt(10)`), hashes password.
  - `matchPassword(enteredPassword)`: Runs `bcrypt.compare(enteredPassword, this.password)`.
- **Indexes:** `{ role: 1, station: 1 }`, `{ loyaltyTier: 1 }`, plus unique indexes on `email`, `phone`, and sparse unique on `referralCode`.
  - *Beginner tip:* **`sparse: true`** means MongoDB ignores documents where that field is missing/`null` when enforcing uniqueness, so multiple users without a `referralCode` yet don't cause duplicate-key errors!

#### 2. `Vehicle` (`backend/models/Vehicle.js`)
| Field Group | Key Fields & Rules | Purpose |
|---|---|---|
| **Basic Info** | `modelName` (req), `imageUrl` (req), `station` (ref `Station`, req), `pricePerHour` (req) | Listing & pricing |
| **Availability** | `status`: `['available', 'reserved', 'in-use', 'maintenance']` (default `'available'`), `availableAfter` | Fleet state |
| **One-Way Support** | `allowOneWayTrip` (bool, default `false`), `oneWayDropOffFee` (default `0`), `currentLocation` (ref `Station`) | Inter-station drop-offs |
| **Fleet Maintenance** | `licensePlate` (unique, sparse), `vin` (unique, sparse), `batteryLevel` (0–100), `mileage` (0), `lastServiceDate`, `nextServiceDue`, `insuranceExpiry` | Real-world fleet tracking |

- **Indexes:** `{ station: 1, status: 1 }`, `{ status: 1 }`.

#### 3. `Station` (`backend/models/Station.js`)
- Fields: `name` (String, required, unique), `location` (String, required).

#### 4. `Booking` (`backend/models/Booking.js`)
| Field Group | Key Fields & Rules | Purpose |
|---|---|---|
| **Core** | `user`, `vehicle`, `station` (all required refs), `startTime`, `endTime`, `originalEndTime`, `totalCost` | Rental record |
| **Statuses** | `status`: `['confirmed', 'active', 'completed', 'cancelled', 'pending-confirmation']` (default `'pending-confirmation'`); `paymentStatus`: `['pending', 'processing', 'completed', 'failed', 'unlinked']` (default `'pending'`) | Lifecycle tracking |
| **Payment Metadata** | `paymentId`, `paymentDeadline`, `confirmationDeadline`, `paymentReminderSent`, `failureReason`, `failedAt` | Razorpay & timeout tracking |
| **Security Deposit** | `securityDeposit`: `{ amount, status: ['pending', 'held', 'released', 'deducted'], heldAt, releasedAt, deductedAmount, deductionReason, transactionId }` | Per-booking refundable deposit |
| **Overtime** | `overtimeCharges`: `{ isOvertime, overtimeHours, overtimeCost, overtimeRate, gracePeriodMinutes (15), lastCalculatedAt }` | Late return billing at `1.5x` hourly rate |
| **Refund** | `refund`: `{ status: ['none', 'pending', 'processing', 'completed', 'failed'], amount, reason, requestedAt, processedAt, refundId, refundMethod: ['original', 'wallet', 'bank'], initiatedAt }` | Cancellation/deposit refunds |
| **Extras** | `returnStation` (ref `Station`), `oneWayFee`, `modifications: [{ type: 'extend'|'shorten', oldEndTime, newEndTime, additionalCost, timestamp }]`, `emergencyContacts: [{ name, phone, relation }]` | One-way trips, extensions, safety |

- **6 Compound Indexes:** `{ user: 1, status: 1 }`, `{ vehicle: 1, status: 1, startTime: 1, endTime: 1 }`, `{ station: 1, status: 1 }`, `{ status: 1, paymentDeadline: 1 }`, `{ status: 1, confirmationDeadline: 1 }`, `{ status: 1, endTime: 1 }`.

#### 5. `Notification` (`backend/models/Notification.js`)
- Fields: `user` (ref `User`), `title`, `message`, `type` (`booking`, `payment`, `emergency`, `system`, `reminder`), `data` (`Mixed`), `channels: { push, email, sms }` (each `{ sent, sentAt, error }`), `isRead`, `priority` (`low`, `medium`, `high`, `urgent`).
- **TTL Index:** `notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 })` — MongoDB automatically purges notifications after **30 days** (2,592,000 seconds) with zero cron code!

#### 6. `LoyaltyTransaction` (`backend/models/LoyaltyTransaction.js`)
- Fields: `user`, `type` (`earned`, `redeemed`, `expired`, `bonus`, `referral`), `points`, `booking` (optional ref), `description`, `expiresAt`, `isExpired`.
- Indexes: `{ user: 1, createdAt: -1 }`, `{ expiresAt: 1, isExpired: 1 }`.

#### 7. `SupportTicket` (`backend/models/SupportTicket.js`)
- Fields: `user`, `booking`, `subject`, `description`, `category` (`booking`, `payment`, `vehicle`, `account`, `technical`, `other`), `priority` (`low`, `medium`, `high`, `urgent`), `status` (`open`, `in-progress`, `waiting-customer`, `resolved`, `closed`), `assignedTo`, `assignedAt`, `sla` (`responseDeadline`, `resolutionDeadline`, `firstResponseAt`, `resolvedAt`, `isBreached`), `messages[]` (with `isInternal` flag for staff-only notes), `escalation` (`isEscalated`, `escalatedAt`, `escalatedTo`, `reason`), `tags[]`, `rating: { score (1-5), feedback }`.

#### 8. `Message` (`backend/models/Message.js`)
- Fields: `booking` (ref `Booking`), `sender` (ref `User`), `receiver` (ref `User`), `message`, `type` (`text`, `emergency`, `system`), `isRead`, `attachments[]`.

#### 9. `Review` (`backend/models/Review.js`)
- Fields: `user`, `booking`, `vehicle`, `station`, `rating` (1–5), `comment` (max 500 chars), `type` (`vehicle` or `station`).

#### 10. `Favorite` (`backend/models/Favorite.js`)
- Fields: `user`, `vehicle`.
- **Compound Unique Index:** `favoriteSchema.index({ user: 1, vehicle: 1 }, { unique: true })` prevents the same user from favoriting the same vehicle twice at the database level.

---

## 7. Authentication & Security Architecture

### 7.1 Dual-Channel JWT Auth (HttpOnly Cookie + Bearer Header)

```mermaid
sequenceDiagram
    participant U as React Frontend
    participant API as Express Auth Controller
    participant DB as MongoDB (User)

    U->>API: POST /api/auth/login (email, password)
    API->>DB: User.findOne({ email })
    DB-->>API: user doc (hashed password)
    API->>API: user.matchPassword(password) via bcrypt.compare
    API->>API: jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: "30d" })
    API-->>U: Set-Cookie: jwt=... (httpOnly, sameSite, secure) + JSON { ..., token }
    U->>U: localStorage.setItem("token", data.token)

    Note over U,API: Subsequent Protected Request
    U->>API: GET /api/bookings/mybookings<br/>Authorization: Bearer token + Cookie: jwt
    API->>API: protectRoute checks Bearer header first, then req.cookies.jwt
    API->>API: jwt.verify(token, JWT_SECRET)
    API->>DB: User.findById(decoded.userId).select("-password")
    DB-->>API: req.user attached
    API-->>U: 200 OK (Protected Data)
```

### 7.2 Why Both Cookies AND `localStorage`?
In `backend/controllers/authController.js`:
1. **`generateTokenAndSetCookie` sets an `HttpOnly` cookie (`jwt`)**:
   - `httpOnly: true` prevents JavaScript (`document.cookie`) from reading it, protecting against **XSS** token theft.
   - `secure` & `sameSite`: In cross-site production (`FRONTEND_URL` is non-localhost), `secure: true` and `sameSite: 'none'`. Locally on `localhost`/`127.0.0.1`, `secure: false` and `sameSite: 'lax'`.
2. **Response JSON also returns `token`**:
   - The React SPA saves it in `localStorage` (`LoginPage.jsx` / `RegisterPage.jsx`), and `frontend/src/services/api.js` injects `Authorization: Bearer <token>` on every Axios call.
   - `SocketContext.jsx` also sends `auth: { token: localStorage.getItem('token') }` during WebSocket handshakes, because cross-origin browser cookies are not always available on WebSocket upgrades.
3. **`protectRoute` (`backend/middleware/protectRoute.js`)** checks `Authorization: Bearer ...` first and falls back to `req.cookies.jwt`.

### 7.3 Rate Limiting (`backend/middleware/rateLimiter.js`)

| Limiter | Window | Max Requests | Applied To |
|---|---|---|---|
| `authLimiter` | 15 minutes | 5 | `POST /api/auth/register`, `POST /api/auth/login` |
| `paymentLimiter` | 1 minute | 10 | `POST /api/payments/create-order`, `POST /api/payments/verify` |
| `bookingLimiter` | 10 minutes | 20 | `POST /api/bookings` |
| `otpLimiter` | 1 hour | 3 | `POST /api/otp/send` |
| `generalLimiter` | 15 minutes | 100 | Defined & exported in `rateLimiter.js` (available for global mounting; selective limiters are mounted on routes) |

### 7.4 CORS Configuration (`backend/server.js`)
- Reads `FRONTEND_URL` (or `CLIENT_URL`), strips trailing slashes, and allows:
  - In production: comma-separated `FRONTEND_URL` origins + `localhostOrigins` (`5173`, `5174`, `5175` on `localhost` and `127.0.0.1`).
  - In development: `localhostOrigins` + `https://ev-rental-system.onrender.com`.
- Allows `!origin` so API testing tools (Postman/Thunder Client) and server-to-server webhooks work cleanly.
- Sets `credentials: true` so cookies and `Authorization` headers are permitted cross-origin.

---

## 8. Complete Booking Lifecycle, Concurrency & One-Way Trips

### 8.1 Booking State Machine

```mermaid
stateDiagram-v2
    [*] --> confirmed: createBooking() sets status="confirmed", paymentStatus="pending", vehicle="reserved"
    confirmed --> confirmed: Payment verified -> paymentStatus="completed", cancel timeout job
    confirmed --> cancelled: Payment timeout (BullMQ / 1m Cron) OR payment.failed OR Master cancels -> vehicle="available"
    confirmed --> active: Station Master starts ride (requires paymentStatus=="completed") -> vehicle="in-use", schedule overtime job
    active --> completed: Station Master ends ride -> vehicle="available", cancel overtime job
    active --> cancelled: Station Master / Super Admin emergency cancel -> vehicle="available", cancel overtime job
```

> **Note on `pending-confirmation`:** The `Booking` schema enum includes `'pending-confirmation'`, and `getVehicleAvailability` checks `['pending-confirmation', 'confirmed', 'active']`. However, in the current `createBooking` controller (`backend/controllers/bookingController.js:133`), new bookings skip manual approval and are immediately created with `status: 'confirmed'` and a `paymentDeadline`.

### 8.2 Step-by-Step Booking Creation (`POST /api/bookings`)

Inside `bookingController.js -> createBooking()`:
1. **Start MongoDB ACID Transaction:** `const session = await mongoose.startSession(); session.startTransaction();`.
2. **Validations (all fail with `400` + `abortTransaction()`):**
   - Required fields: `vehicleId`, `stationId`, `startTime`, `endTime`.
   - Cannot book in the past (`requestedStartTime < now`).
   - **Minimum 30-minute lead time** (`requestedStartTime < now + 30 min`).
   - **Duration bounds:** minimum **1 hour**, maximum **7 days (168 hours)**.
   - **Operating hours:** Station operates **6:00 AM to 11:00 PM** (`startHour < 6 || startHour > 23 || endHour < 6 || (endHour > 23 && minutes > 0)`).
   - **Managed station check:** `User.countDocuments({ station: stationId, role: 'station-master' })` must be `> 0`.
3. **Server-Side Pricing (Never Trust Client!):**
   - Fetches `Vehicle` inside `.session(session)`.
   - `totalCost = durationHours * vehicle.pricePerHour`.
4. **Security Deposit Formula:**
   - `securityDepositAmount = Math.min(Math.max(totalCost * 0.1, 500), 5000)` -> **10% of rental cost, clamped between ₹500 minimum and ₹5,000 maximum**.
5. **One-Way Trip Handling:**
   - If `returnStationId && returnStationId !== stationId`:
     - Checks `vehicle.allowOneWayTrip === true` (else `400`).
     - Adds `oneWayFee = vehicle.oneWayDropOffFee || 500`.
     - Final `totalCost = totalCost + oneWayFee`.
6. **Atomic Overlap / Conflict Check (Double-Booking Prevention):**
   ```javascript
   const conflictingBooking = await Booking.findOne({
       vehicle: vehicleId,
       status: { $ne: 'cancelled' },
       startTime: { $lt: requestedEndTime },
       endTime: { $gt: requestedStartTime }
   }).session(session);
   ```
   - Why `startA < endB && endA > startB`? Two intervals `[startA, endA]` and `[startB, endB]` overlap if and only if each starts before the other ends!
   - If a conflict exists -> aborts transaction and returns `409 Conflict`.
7. **Smart Payment Window:**
   - Advance booking (`startTime > now + 12 hours`) -> **2-hour payment window**.
   - Immediate booking (`startTime <= now + 12 hours`) -> **30-minute payment window**.
8. **Create Booking & Update Vehicle inside Transaction:**
   - Creates `Booking` with `overtimeCharges: { overtimeRate: vehicle.pricePerHour * 1.5, gracePeriodMinutes: 15 }`.
   - Sets `Vehicle.status = 'reserved'`.
   - Commits transaction (`session.commitTransaction()`).
9. **Post-Commit Side Effects:**
   - Schedules exact BullMQ job: `queueService.schedulePaymentTimeoutJob(booking[0]._id, paymentDeadline)`.
   - Emits `dashboard_refresh` to `station_${stationId}`.
   - Schedules a 1-hour-prior `booking_reminder` socket emit via `setTimeout` if `reminderTime > now`.

### 8.3 Booking Modification & Active Ride Extension (`PUT /api/bookings/:bookingId/modify`)
- Allowed when `booking.status` is in `['pending-confirmation', 'confirmed', 'active']`.
- Can `'extend'` or `'shorten'` `endTime`.
- For active rides, `newEndTime` must be in the future.
- Re-checks overlapping conflicts for that vehicle (excluding `_id: { $ne: bookingId }`).
- Re-calculates `additionalCost = (newDuration - oldDuration) * booking.vehicle.pricePerHour` server-side and appends to `booking.modifications[]`.
- **Active Ride Extension Payment:** If `booking.status === 'active' && type === 'extend'`, sets `paymentStatus = 'pending'` with a **10-minute `paymentDeadline`** and signals `requiresPayment: true` so the frontend immediately opens `PaymentModal` for only `lastMod.additionalCost`!

---

## 9. Payment System — Razorpay, HMAC Verification, Webhooks & Unlinked Recovery

### 9.1 End-to-End Payment Sequence Diagram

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
        API->>DB: finalizeSuccessfulPayment() -> paymentStatus="completed", securityDeposit="held"
        API->>Q: cancelPaymentTimeoutJob(bookingId)
        API->>DB: Award loyalty points + check tier upgrade + create LoyaltyTransaction
        API->>Q: addEmailJob(booking, user)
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

### 9.2 Key Payment Engineering Details (`backend/controllers/paymentController.js`)

1. **Paise Conversion:** Razorpay accepts amounts in the smallest currency unit (paise), so `Math.round(totalAmount * 100)`.
2. **Idempotent Verification:**
   - Both `/api/payments/verify` and the `payment.captured` webhook call `finalizeSuccessfulPayment()`.
   - If `booking.paymentId === razorpay_payment_id && booking.paymentStatus === 'completed'`, `/verify` immediately returns success without duplicating loyalty points or emails.
   - Inside `finalizeSuccessfulPayment()`, `LoyaltyTransaction.findOne({ user, booking, type: 'earned' })` prevents double-awarding points even if both `/verify` and webhook race!
3. **Raw Body for Webhook:**
   - Line 122 of `server.js`: `app.use('/api/payments/webhook', express.raw({ type: 'application/json' }))` is registered **before** `app.use(express.json())`.
   - Why? HMAC verification compares against the exact raw bytes sent by Razorpay. Re-parsing and re-stringifying JSON could alter whitespace or key ordering and break signature verification.
4. **Unlinked Payment Recovery (`handleUnlinkedPayment` & `initiateRefund`):**
   - What if Razorpay charges the customer's card, and then our MongoDB save fails?
   - `/verify` catches `bookingError`, marks `booking.paymentStatus = 'unlinked'` with `failureReason` & `failedAt`, **retries once** to mark the booking confirmed, and if that retry fails, calls `razorpay.payments.refund(paymentId)` automatically and cancels the booking!
   - A cron job also scans `paymentStatus: 'unlinked'` every 10 minutes for monitoring.

---

## 10. Refund System & Tiered Cancellation Policy

Implemented in `backend/controllers/refundController.js` & `backend/routes/refundRoutes.js`:

### 10.1 Cancellation & Completion Refund Rules

| Booking Status | Timing Before `startTime` | Rental Cost Refunded | Security Deposit |
|---|---|---|---|
| `cancelled` | **> 24 hours** | **100%** of `totalCost` | **100%** refunded (if `held`) |
| `cancelled` | **12 to 24 hours** | **75%** of `totalCost` | **100%** refunded (if `held`) |
| `cancelled` | **6 to 12 hours** | **50%** of `totalCost` | **100%** refunded (if `held`) |
| `cancelled` | **< 6 hours** | **25%** of `totalCost` | **100%** refunded (if `held`) |
| `completed` | After ride ends | 0% (ride was taken) | **100%** refunded if `held` and `deductedAmount` is 0/falsy |

### 10.2 Refund Workflow

```mermaid
flowchart LR
    A["User clicks Request Refund<br/>POST /api/refund/request"] --> B["booking.refund.status = 'pending'<br/>Policy calculates amount"]
    B --> C{"Station Master or Super Admin<br/>POST /api/refund/process/:bookingId"}
    C -->|approve: true| D["razorpay.payments.refund(paymentId, amount*100)<br/>refund.status = 'processing'<br/>securityDeposit.status = 'released'"]
    C -->|approve: false| E["Reject: refund.status = 'none', amount = 0"]
    D --> F["Razorpay Webhook: refund.processed<br/>refund.status = 'completed'"]
```

- Users track their refund status on `RefundPage.jsx` or via `GET /api/refund/status/:bookingId`.

---

## 11. Real-Time Engine — Socket.IO, Rooms & Redis Adapter

### 11.1 Socket Authentication & Room Access Control (`backend/middleware/socketAuth.js`)

1. **Handshake Authentication (`socketAuthMiddleware`):**
   - Checks `socket.handshake.auth?.token`, then `socket.handshake.query?.token`, then parses `jwt=` from `socket.handshake.headers?.cookie`.
   - Verifies JWT via `jwt.verify(token, process.env.JWT_SECRET)` and attaches `socket.userId` and `socket.userRole`. Rejects unauthenticated sockets with `Authentication error`.
2. **Room Access Control (`validateRoomAccess`):**
   - `station_*`: Allowed only for `station-master` or `super-admin`.
   - `super_admin_room`: Allowed only for `super-admin`.
   - `support_staff`: Allowed only for `station-master` or `super-admin`.
   - `<userId>`: Allowed only if `roomName === socket.userId` (personal room).
   - Anything else: Denied by default.

### 11.2 Rooms & Events Reference Table

| Room Name | Who Joins & How | Events Emitted Into Room |
|---|---|---|
| `{userId}` | Auto-joined on `connection` in `server.js` | `notification`, `booking_confirmed`, `booking_reminder`, `booking_update`, `new_message`, `ticket_update`, `role_changed`, `force_logout` |
| `station_{stationId}` | Joined via `joinAdminRooms` when `station-master` connects | `dashboard_refresh` (triggers live reload on `StationMasterDashboard`) |
| `super_admin_room` | Joined via `joinAdminRooms` when `super-admin` connects | `dashboard_refresh` |
| `support_staff` | Validated via `join_room` for staff | `ticket_update` (internal staff notes on support tickets) |

### 11.3 Horizontal Scaling with `@socket.io/redis-adapter`

If you run 2+ Node.js backend servers behind a load balancer, User A might connect to Server 1 while Station Master B connects to Server 2. Without Redis, `io.to('station_123').emit(...)` on Server 1 would never reach Server 2.
- `server.js` creates `pubClient` and `subClient` using `ioredis` and attaches `createAdapter(pubClient, subClient)`.
- If Redis is offline (2.2s timeout), it logs a warning and gracefully runs on Socket.IO's local in-memory adapter.

---

## 12. Background Jobs — BullMQ Workers & Node-Cron Schedulers

This project uses a **hybrid background processing architecture**:
1. **BullMQ (Redis-backed delayed & retryable queues)** for exact-timestamp events and decoupled async emails.
2. **`node-cron` watchdogs** for periodic polling, fallbacks when Redis is disabled, stuck-state alerts, and analytics cache warming.

### 12.1 Architecture Diagram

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
        W1["emailWorker.js<br/>(concurrency: 2)<br/>Generates PDFKit + Nodemailer"]
        W2["paymentTimeoutWorker.js<br/>(concurrency: 5)<br/>Cancels unpaid booking at exact deadline"]
        W3["overtimeWorker.js<br/>(concurrency: 5)<br/>1.5x billing + self-reschedules every 1h"]
    end

    subgraph Crons["Node-Cron Watchdogs"]
        CR1["paymentTimeout.js (* * * * *)<br/>Every 1m: 10m reminders + fallback timeouts"]
        CR2["cronJobs.js (*/5 * * * *)<br/>Every 5m: stuck 'processing' payment alert"]
        CR3["cronJobs.js (*/10 * * * *)<br/>Every 10m: unlinked payment monitor"]
        CR4["cronJobs.js (0 */3 * * * + 5s startup)<br/>Every 3h: warm super_admin_analytics cache"]
    end

    C1 -->|addEmailJob| Q1 --> W1
    C2 -->|schedulePaymentTimeoutJob| Q2 --> W2
    C1 -.->|cancelPaymentTimeoutJob| Q2
    C3 -->|scheduleOvertimeJob| Q3 --> W3
    W3 -.->|scheduleOvertimeRecheckJob 1h| Q3
```

### 12.2 How Each Worker & Cron Works in Detail

1. **Email Worker (`jobs/emailWorker.js` + `services/queueService.js`):**
   - Triggered after payment succeeds.
   - Calls `sendBookingConfirmationEmail(booking, user)`, which generates the PDFKit invoice and sends an HTML email via Nodemailer.
   - Retries up to 3 times with exponential backoff (`5s -> 10s -> 20s`).
   - **Fallback:** If Redis is down, `queueService.addEmailJob` executes `sendBookingConfirmationEmail()` inline synchronously so emails are still sent!
2. **Payment Timeout Worker (`jobs/paymentTimeoutWorker.js`) + 1-Min Cron (`jobs/paymentTimeout.js`):**
   - Scheduled with exact delay `paymentDeadline - Date.now()` using deterministic `jobId = payment-timeout-${bookingId}` so `cancelPaymentTimeoutJob()` can delete it instantly if the user pays.
   - If the user doesn't pay in time: sets `status = 'cancelled'`, `paymentStatus = 'failed'`, `failureReason`, frees `Vehicle.status = 'available'`, and notifies user + station dashboard.
   - `paymentTimeout.js` runs every minute (`* * * * *`) to:
     - Send an urgent Socket.IO `"Payment Reminder"` **10 minutes before `paymentDeadline`** (tracked via `paymentReminderSent`).
     - Serve as a fallback watchdog if Redis/BullMQ is disabled.
3. **Overtime Worker (`jobs/overtimeWorker.js`):**
   - Scheduled when a ride moves to `active` (`stationMasterController.js`), set to fire at `endTime + gracePeriodMinutes` (default **15 minutes**).
   - Once triggered:
     - Checks `booking.status === 'active'` (if completed/cancelled, stops immediately).
     - Computes `overtimeHours = Math.ceil((now - endTimeWithGrace) / 3600000)`.
     - Computes `overtimeCost = overtimeHours * overtimeRate` (where `overtimeRate = vehicle.pricePerHour * 1.5`).
     - Updates `booking.totalCost = plannedBaseCost + overtimeCost` idempotently.
     - Sends urgent notifications to both the customer and the station master.
     - Re-schedules a new check job (`overtime-${bookingId}-rechk-${Date.now()}`) **1 hour later** so charges keep accumulating hourly until the ride completes.

---

## 13. Caching Strategy — Redis + In-Memory Fallback & Cache Warming

Implemented in `backend/services/cacheService.js`:

### 13.1 Graceful Two-Tier Cache Design
- Connects to Redis via `ioredis` with a **2-second `connectTimeout`** and max 2 retries.
- If Redis is offline or errors out, `useRedis` flips to `false` and `cacheService` seamlessly uses a local JavaScript `Map` storing `{ value: JSON.stringify(val), expiry: Date.now() + ttlSeconds * 1000 }` with lazy TTL eviction on `.get()`.

### 13.2 What Is Cached, For How Long & How It Is Invalidated

| Cache Key | Where Used | TTL | Invalidation / Refresh Strategy |
|---|---|---|---|
| `public:stations` | `GET /api/public/stations` (`routes/publicRoutes.js`) | **3600s (1 hour)** | Explicitly evicted via `cacheService.del('public:stations')` in `createStation` & `updateStation` (`superAdminController.js`) |
| `super_admin_analytics` | `GET /api/super-admin/analytics` (`superAdminController.js`) | **43200s (12 hours)** | **Cache Warming:** Pre-computed 5 seconds after server startup AND refreshed every **3 hours** (`0 */3 * * *`) by `cronJobs.js` |

---

## 14. Notifications, PDF Invoices & Email Pipeline

### 14.1 Multi-Channel Notifications (`controllers/notificationController.js`)
- `createNotificationUtil(userId, title, message, type, priority, channels, io)`:
  1. Persists a `Notification` document in MongoDB (which auto-expires in 30 days via TTL index).
  2. Immediately pushes the notification via `io.to(userId.toString()).emit('notification', ...)` and records `channels.push = { sent: true, sentAt }`.
- Users can view paginated notifications (`GET /api/notifications`) and mark them read (`PUT /api/notifications/:notificationId/read`) from `NotificationBell.jsx`, while `PushNotifications.jsx` displays auto-dismissing 5-second toast popups + Browser `window.Notification` desktop alerts.

### 14.2 Backend PDFKit Tax Invoice (`services/invoiceService.js`)
- Triggered automatically by `sendBookingConfirmationEmail()` after payment succeeds (via `emailWorker`).
- Uses `PDFDocument` (`pdfkit`) to draw an emerald-green branded invoice (`INV-<last6chars>`), customer details, pickup & return stations, itemized base fare, one-way fee, refundable security deposit, and grand total.
- Saved to `backend/uploads/invoices/invoice_<bookingId>.pdf` and attached to the Gmail confirmation email.
- *(Frontend also offers a separate "Export PDF" button on `ProfilePage.jsx` that generates a printable HTML summary of all bookings via `window.print()`).*

---

## 15. Loyalty, Tiers & Referral Program

Implemented in `backend/controllers/loyaltyController.js` and `backend/controllers/paymentController.js`:

### 15.1 Earning, Redeeming & Expiring Points
- **Earning (`finalizeSuccessfulPayment`):** On every verified payment, awards `Math.floor(booking.totalCost / 100)` points (1 point per ₹100 spent), increments `user.totalSpent`, upgrades `user.loyaltyTier`, and logs an audit entry in `LoyaltyTransaction`.
- **Expiring Points Check (`getLoyaltyProfile`):** Uses a MongoDB aggregation pipeline (`$match` + `$group`) to sum non-expired earned points expiring within the next 90 days.
- **Redeeming (`POST /api/loyalty/redeem`):** Minimum **100 points**. Conversion rate: **100 points = ₹100 discount**. Deducts from `user.loyaltyPoints` and logs a negative `redeemed` transaction.

### 15.2 Loyalty Tier Progression Table

| Tier | `totalSpent` Threshold | Multiplier (`getTierBenefits`) | Discount | Priority Support | Free Extensions |
|---|---|---|---|---|---|
| **Bronze** | ₹0 (default) | `1x` | `0%` | No | `0` |
| **Silver** | ₹10,000+ | `1.25x` | `5%` | No | `1` |
| **Gold** | ₹25,000+ | `1.5x` | `10%` | Yes | `2` |
| **Platinum** | ₹50,000+ | `2x` | `15%` | Yes | `5` |

### 15.3 Referral System
- `GET /api/loyalty/referral-code` lazily generates a deterministic-random code: `` `EV${user._id.toString().slice(-6).toUpperCase()}${random3chars}` ``.
- `POST /api/loyalty/apply-referral`:
  - Prevents self-referrals (`referrer._id === user._id`) and repeat usage (`if (user.referredBy)`).
  - Awards **+200 points** to the new user and **+500 points** to the referrer, recording both in `LoyaltyTransaction`.

---

## 16. Support Ticket System & SLA Tracking

Implemented in `backend/controllers/supportController.js` & `backend/models/SupportTicket.js`:

### 16.1 Priority-Based SLA Deadlines

| Priority | First Response SLA (`responseDeadline`) | Resolution SLA (`resolutionDeadline`) |
|---|---|---|
| `urgent` | **1 hour** | **4 hours** |
| `high` | **4 hours** | **24 hours** |
| `medium` (default) | **8 hours** | **48 hours** |
| `low` | **24 hours** | **72 hours** |

### 16.2 Ticket Features
- **SLA Breach Detection:** When staff sends the first reply, `sla.firstResponseAt` is recorded and `sla.isBreached` becomes `true` if past `responseDeadline`. Same check runs against `resolutionDeadline` when `status` changes to `'resolved'`.
- **Internal Staff Notes:** Staff can pass `isInternal: true` when posting a message; Socket.IO emits `ticket_update` only to the `'support_staff'` room instead of the customer!
- **Escalation (`POST /api/support/:ticketId/escalate`):** Sets `escalation.isEscalated = true` and automatically upgrades `ticket.priority = 'urgent'`.
- **Rating (`POST /api/support/:ticketId/rate`):** Once resolved, customer submits a 1–5 score + feedback, transitioning the ticket to `'closed'`.

---

## 17. Messaging, Emergency SOS, Phone OTP, Reviews & Favorites

| Feature | Backend Files | Frontend Files | Key Mechanics |
|---|---|---|---|
| **Booking Live Chat** | `messageController.js`, `messageRoutes.js`, `Message.js` | `ChatModal.jsx` | Customer ↔ Station Master messages scoped to a `bookingId`; checks booking ownership/station role; auto-marks unread messages as `isRead: true` on fetch; emits `new_message` via Socket.IO to receiver's personal room |
| **Emergency SOS** | `POST /api/messages` (`type: 'emergency'`) | `EmergencyButton.jsx` | Visible only on `active` rides in `MyBookings.jsx`. Lets user pick emergency type (breakdown, accident, medical, security) and sends an urgent `🚨 EMERGENCY:` message directly to the station master |
| **Phone OTP Verification** | `otpController.js`, `otpRoutes.js` | `PhoneVerification.jsx` | Uses cryptographically secure `crypto.randomInt(100000, 999999)` with **10-minute expiry**, protected by `otpLimiter` (3/hr). Logs SMS in placeholder `sendSMS()` (ready for Twilio in prod) |
| **Reviews & Ratings** | `reviewController.js`, `reviewRoutes.js`, `Review.js` | `ReviewModal.jsx`, `StarRating.jsx` | Only allowed on `'completed'` bookings; prevents duplicate review per `(bookingId, type)` for `'vehicle'` and `'station'`; computes rounded average rating (`Math.round(avg * 10) / 10`) |
| **Favorites** | `favoriteController.js`, `favoriteRoutes.js`, `Favorite.js` | `VehicleCard.jsx`, `FavoritesPage.jsx` | `POST /api/favorites/toggle/:vehicleId` toggles favorite status; enforced by unique compound index `{ user: 1, vehicle: 1 }` |

---

## 18. Station Master & Super Admin Operations + Analytics

### 18.1 Station Master Operations (`stationMasterController.js`)
- `GET /api/station-master/dashboard-data`: Runs **4 parallel DB queries** via `Promise.all` (`Station`, `Vehicle`, `confirmed` bookings, `active` bookings) using `.lean()` for plain JS objects (faster & lower memory than full Mongoose documents). Flags active rides with `isOverdue: new Date(ride.endTime) < now`.
- `PUT /api/station-master/bookings/:id`: Enforces valid state transitions (`confirmed -> active`, `active -> completed`, or `-> cancelled`), requires `paymentStatus === 'completed'` before starting a ride, updates `Vehicle.status` (`in-use` / `available`), schedules/cancels BullMQ jobs, and emits `notification` + `dashboard_refresh` to both station and super-admin rooms.

### 18.2 Super Admin Operations (`superAdminController.js`)
- **Station Master Rules:** Maximum **3 station masters per station** (`409` if full). If the **last station master** of a station is demoted (`removeStationMaster`), all vehicles at that station are automatically deleted and the demoted master is notified! Also emits `role_changed` via Socket.IO so the demoted user is immediately logged out on the frontend.
- **Email Update Force-Logout:** Updating a station master's email emits `force_logout` to their personal socket room.
- **Safe User Deletion (`deleteRegularUser`):** Refuses deletion (`409 Conflict`) if `Booking.countDocuments({ user: userId }) > 0`. If 0 bookings, executes a parallel cascade cleanup across `Favorite`, `LoyaltyTransaction`, `Message`, `Notification`, `Review`, `SupportTicket`, and `User.referredBy` before deleting the user.
- **Vehicle Image Upload:** Uses `multer.diskStorage` saving to `backend/images/` (5 MB limit, image MIME types only), served at `/images/*`.
- **System Analytics (`calculateAndCacheSystemAnalytics`):** Executes **7 parallel queries/aggregations** via `Promise.all`:
  1. Completed booking financials (`$sum: '$totalCost'`, `$avg: '$totalCost'`, count)
  2. Total vehicles (`countDocuments`)
  3. Active rentals (`countDocuments`)
  4. Loyalty tier distribution (`$group` by `$loyaltyTier`)
  5. Top 5 stations by revenue (`$group`, `$sort`, `$limit: 5`, then `Station.populate`)
  6. Monthly revenue for up to 12 months (`$year`, `$month`)
  7. Ticket stats (total vs resolved/closed resolution rate)

---

## 19. Frontend Architecture — React 19, Context API, Routing & Components

### 19.1 Provider Hierarchy (`frontend/src/main.jsx`)

```mermaid
flowchart TD
    BR["BrowserRouter (React Router v7)"] --> TP["ThemeProvider (dark/light class on html)"]
    TP --> AP["AuthProvider (checks GET /api/auth/me on load)"]
    AP --> SP["SocketProvider (connects Socket.IO when authUser exists)"]
    SP --> APP["App.jsx (Navbar + PushNotifications + Routes)"]
```

### 19.2 Route Guards (`App.jsx`)

| Wrapper Component | Condition | Redirect If Fails | Protected Routes |
|---|---|---|---|
| *(Public)* | Anyone | — | `/`, `/login`, `/register`, `/vehicles` |
| `UserRoute.jsx` | `Boolean(authUser)` | `/login` | `/profile`, `/favorites`, `/analytics`, `/loyalty`, `/support`, `/refunds` |
| `StationMasterRoute.jsx` | `role === 'station-master' \|\| 'super-admin'` | `/` | `/dashboard` |
| `AdminRoute.jsx` | `role === 'super-admin'` | `/` | `/super-admin`, `/super-admin/station/:id`, `/super-admin/user/:id` |

### 19.3 All Pages & Key Components

| Page / Component | Purpose |
|---|---|
| `HomePage.jsx` | Marketing hero + stats + features for guests; auto-redirects logged-in users by role (`/super-admin`, `/dashboard`, `/profile`) |
| `LoginPage.jsx` / `RegisterPage.jsx` | Auth forms storing JWT in `localStorage` + updating `AuthContext` |
| `VehiclesPage.jsx` | Station dropdown + `DatePicker` start/end times calling `GET /api/public/vehicles` + client-side search, price range, and sort |
| `BookingModal.jsx` | Fetches `/bookings/vehicle/:id/availability`, generates 3 days of 6 AM–10 PM hourly slots, disables overlapping slots, handles one-way drop-off station & emergency contact, opens `PaymentModal` |
| `PaymentModal.jsx` | Calls `/payments/create-order`, opens `window.Razorpay`, sends signature to `/payments/verify` |
| `ProfilePage.jsx` & `MyBookings.jsx` | Live booking cards with `CountdownTimer`, Pay Now, Modify/Extend (`ModifyBookingModal`), `EmergencyButton`, `ChatModal`, `ReviewModal`, and client-side Print-to-PDF export |
| `LoyaltyPage.jsx` | Tier card, progress bar toward next tier, referral code copy/apply, transaction ledger |
| `SupportPage.jsx` | Two-pane ticket list + live ticket message thread + 1–5 star ticket rating when resolved |
| `RefundPage.jsx` | Lists eligible completed/cancelled paid bookings and submits refund requests |
| `AnalyticsDashboard.jsx` | Personal user stats (`GET /api/bookings/analytics`) |
| `FavoritesPage.jsx` | Displays user's favorited vehicles with quick remove |
| `StationMasterDashboard.jsx` | Real-time station ops (listens to `dashboard_refresh`), Start/Complete/Cancel rides, overdue highlights, chat |
| `SuperAdminDashboard.jsx` + `super-admin/*` | 5 tabs: `StationManager`, `VehicleManager`, `UserManager`, `CustomerManager`, `ActiveRidesManager`, plus `StationDetailPage` & `UserDetailPage` |
| `Navbar.jsx`, `NotificationBell.jsx`, `PushNotifications.jsx` | Glassmorphic navigation bar, theme toggle, unread notification dropdown, 5s toast popups & Desktop Notifications API |

---

## 20. Docker, Nginx Reverse Proxy & Deployment

### 20.1 `docker-compose.yml` Architecture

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

### 20.2 Key Deployment Concepts (`frontend/nginx.conf`, `frontend/Dockerfile`, `backend/Dockerfile`)
1. **Multi-Stage Frontend Build (`frontend/Dockerfile`):**
   - Stage 1 (`node:18-alpine`) runs `npm ci` and `npm run build` with `VITE_API_URL=/` to produce static HTML/JS/CSS in `/app/dist`.
   - Stage 2 (`nginx:alpine`) copies ONLY `/app/dist` and `nginx.conf` — leaving Node.js and `node_modules` out of the final image for a tiny, secure container.
2. **Backend Port Shielding (`docker-compose.yml`):**
   - Host port `5000:5000` is commented out on `backend` so external traffic cannot bypass Nginx; only containers inside `ev-network` can reach `http://backend:5000`.
3. **SPA Routing (`try_files $uri $uri/ /index.html;`):**
   - If a user refreshes `/profile` in the browser, Nginx won't find a `/profile` file on disk. `try_files` falls back to `/index.html` so React Router loads the page cleanly instead of returning a 404.
4. **WebSocket Proxying (`/socket.io/`):**
   - Passes `Upgrade` and `Connection "upgrade"` headers using HTTP/1.1 so Socket.IO WebSocket connections succeed through Nginx.
5. **Vercel Alternative (`frontend/vercel.json`):** Configures SPA rewrites (`/(.*) -> /index.html`) when deploying the frontend separately on Vercel.

---

## 21. Complete REST API Reference Table

All routes mounted in `backend/server.js`:

| Domain | Mount Prefix | Exact Endpoints | Protection |
|---|---|---|---|
| **Auth** | `/api/auth` | `POST /register`, `POST /login`, `POST /logout`, `GET /me` | `authLimiter` on register/login; `protectRoute` on `/me` |
| **Public** | `/api/public` | `GET /stations` (cached 1h), `GET /vehicles?stationId&startTime&endTime` | Public |
| **Bookings** | `/api/bookings` | `POST /`, `GET /mybookings`, `GET /analytics`, `GET /vehicle/:vehicleId/availability`, `PUT /:bookingId/modify` | `protectRoute` (+ `bookingLimiter` on `POST /`) |
| **Payments** | `/api/payments` | `POST /create-order`, `POST /verify`, `POST /webhook` | `protectRoute` + `paymentLimiter` (webhook uses raw HMAC signature instead) |
| **Refunds** | `/api/refund` | `POST /request`, `GET /status/:bookingId`, `POST /process/:bookingId` | `protectRoute` (`stationMaster` on `/process`) |
| **Loyalty** | `/api/loyalty` | `GET /profile`, `GET /transactions`, `POST /redeem`, `GET /referral-code`, `POST /apply-referral` | `protectRoute` |
| **Support** | `/api/support` | `POST /create`, `GET /my-tickets`, `GET /:ticketId`, `POST /:ticketId/message`, `POST /:ticketId/rate`, `GET /all/tickets`, `PATCH /:ticketId/status`, `POST /:ticketId/escalate` | `protectRoute` (`stationMaster` on `/all/tickets`, `/status`, `/escalate`) |
| **OTP** | `/api/otp` | `POST /send` (`otpLimiter`), `POST /verify`, `GET /status` | `protectRoute` |
| **Notifications** | `/api/notifications` | `POST /`, `GET /`, `PUT /:notificationId/read`, `POST /test` | `protectRoute` |
| **Messages** | `/api/messages` | `POST /`, `GET /booking/:bookingId`, `GET /unread-count` | `protectRoute` |
| **Reviews** | `/api/reviews` | `POST /` (`protectRoute`), `GET /vehicle/:vehicleId`, `GET /vehicle/:vehicleId/rating` | Mixed |
| **Favorites** | `/api/favorites` | `POST /toggle/:vehicleId`, `GET /`, `GET /check/:vehicleId` | `protectRoute` |
| **Station Master** | `/api/station-master` | `POST /vehicles`, `GET /bookings/pending`, `PUT /bookings/:id`, `GET /dashboard-data` | `protectRoute` + `stationMaster` |
| **Super Admin** | `/api/super-admin` | `GET /analytics`, `POST /stations`, `GET /stations`, `GET /stations/overview`, `GET /stations/:id`, `PUT /stations/:id`, `GET /staff-data`, `POST /cleanup-unmanaged`, `GET /users/regular`, `DELETE /users/regular/:userId`, `GET /users/:id/details`, `GET /users/masters`, `POST /users/masters`, `PUT /users/masters/:id`, `DELETE /users/masters/:userId`, `POST /vehicles` (`upload.single('image')`), `GET /vehicles`, `PUT /vehicles/:vehicleId` (`upload.single('image')`), `DELETE /vehicles/:vehicleId`, `GET /rides/active`, `PUT /rides/:bookingId/cancel` | `protectRoute` + `superAdmin` |
| **Legacy / Unused** | `/api/users` | `userRoutes.js` (KYC upload route commented out; returns empty router) | — |

---

## 22. Codebase Evolution & Honest Caveats (Know Before Your Interview!)

Being aware of work-in-progress or evolved features shows deep ownership of your codebase:

1. **Legacy KYC vs. Active Driver's License Schema:**
   - Earlier versions used Multer file uploads for KYC (`userRoutes.js`, `userController.js`, `KycStatus.jsx` calling `/api/kyc/*`, and `getKycRequests`/`updateKycStatus` in `stationMasterController.js`). Those endpoints are currently **commented out**, and `ProfilePage.jsx` shows an "Account Ready" card instead of `KycStatus.jsx`. Meanwhile, `User.js` has an updated structured `driverLicense` subdocument and `Multer` is actively used for **vehicle image uploads** in `superAdminController.js`.
2. **Instant Confirmation vs. Pending Approval:**
   - `Booking.js` has `pending-confirmation` in its `status` enum, and `StationMasterDashboard.jsx` renders a "Pending Booking Requests" table, but `createBooking` sets `status: 'confirmed'` immediately and `getDashboardData` passes `pendingBookings: []`. The payment deadline & BullMQ timeout flow replaced the manual approval step.
3. **`User.phone` Schema Requirement vs. Registration Form:**
   - `User.js` defines `phone: { type: String, required: true, unique: true }`, yet `RegisterPage.jsx` and `authController.registerUser` currently only submit `{ name, email, password }`. In Mongoose validation, if `phone` isn't provided at signup, `User.create` will fail unless `phone` is passed or made optional (and `PhoneVerification.jsx` handles phone verification later via `/api/otp/*`). Great bug-spotting point if asked *"What would you improve next?"*
4. **SupportPage Field Name Mismatch (`title` vs `subject`, `rating` vs `score`):**
   - `SupportPage.jsx` sends `title` and `{ rating }`, whereas `supportController.js` expects `subject` and `{ score, feedback }`. Noticing and explaining how frontend/backend contracts must stay aligned is a great interview talking point.
5. **Loyalty Points Earning vs. Multiplier Display:**
   - `getTierBenefits` returns multipliers (`1x`, `1.25x`, `1.5x`, `2x`), while `finalizeSuccessfulPayment` currently awards `Math.floor(booking.totalCost / 100)` flat points. Also, `LoyaltyPage` displays `profile.referralCode` while `referralCode` is actually generated on `GET /api/loyalty/referral-code` rather than returned in `GET /api/loyalty/profile`.

---

## 23. Top 15 Interview Questions & Model Answers

1. **Walk me through your project architecture.**
   - *Answer:* It's a MERN stack EV rental platform (`React 19 + Vite`, `Express 5`, `MongoDB`, `Redis`). Express and Socket.IO share a single Node.js HTTP server (`http.createServer(app)`). Redis powers three subsystems: response caching (`cacheService`), BullMQ job queues (`emails`, `paymentTimeout`, `overtime`), and Socket.IO horizontal pub/sub scaling. In production, Nginx serves the compiled React SPA and reverse-proxies `/api/` and `/socket.io/` to the shielded backend container.

2. **How do you prevent double-booking if two users click "Book" at the exact same millisecond?**
   - *Answer:* `createBooking()` wraps the overlap query (`startTime < requestedEndTime && endTime > requestedStartTime` excluding `cancelled` bookings) and the `Booking.create` + `Vehicle.findByIdAndUpdate` inside a **MongoDB ACID Transaction** (`mongoose.startSession()` + `session.startTransaction()`). If a conflict exists, it aborts the transaction and returns `409 Conflict`.

3. **Why calculate `totalCost`, `securityDeposit`, and `oneWayFee` on the backend?**
   - *Answer:* Never trust client-supplied financial numbers because anyone can intercept/modify a JSON payload in DevTools or Postman. The backend fetches `vehicle.pricePerHour` from MongoDB, validates duration (1h–7d) and station hours (6 AM–11 PM), computes `totalCost` + `oneWayFee`, and clamps the 10% security deposit between ₹500 and ₹5,000.

4. **Explain how Razorpay payments are verified securely.**
   - *Answer:* Three steps: (1) Backend creates an order via `razorpay.orders.create` in paise (`amount * 100`) and returns `orderId`. (2) User pays in Razorpay's modal, receiving `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`. (3) Backend recomputes `HMAC-SHA256(orderId + "|" + paymentId, RAZORPAY_KEY_SECRET)` and compares signatures before calling `finalizeSuccessfulPayment()`.

5. **What if the user's browser crashes right after paying, before `/verify` is called?**
   - *Answer:* We implemented a server-to-server Razorpay **webhook** at `POST /api/payments/webhook` using `express.raw({ type: 'application/json' })` (mounted before `express.json()` so raw bytes match the `x-razorpay-signature` HMAC). On `payment.captured`, it runs the same idempotent `finalizeSuccessfulPayment()` helper.

6. **What happens if Razorpay captures money, but our database save fails?**
   - *Answer:* `verifyPayment` and `handlePaymentCaptured` catch the DB error and invoke `handleUnlinkedPayment()`. It marks `paymentStatus: 'unlinked'`, logs `failureReason`, attempts one immediate retry, and if that fails, automatically calls `razorpay.payments.refund(paymentId)` and cancels the booking. A 10-minute cron job also monitors unlinked records.

7. **Why use BullMQ instead of `setTimeout` or `setInterval` for payment timeouts and overtime?**
   - *Answer:* `setTimeout` disappears if Node restarts, cannot coordinate across multiple server instances, and has no retry/backoff support. BullMQ persists delayed jobs in Redis (`payment-timeout-{id}`, `overtime-{id}`), supports exact millisecond delays, deterministic cancellation when a user pays or ends a ride early, and automatic retries with exponential/fixed backoff.

8. **How does the overtime billing system work?**
   - *Answer:* When a station master transitions a booking to `active`, `scheduleOvertimeJob` schedules a BullMQ job for `endTime + 15 minutes` (grace period). When it fires, `overtimeWorker` checks if the ride is still `active`, calculates `Math.ceil(overdueMs / 1hr) * (pricePerHour * 1.5)`, updates `totalCost`, alerts the user and station master via Socket.IO + DB Notification, and re-schedules itself 1 hour later until the ride completes.

9. **What happens if Redis goes down?**
   - *Answer:* Every Redis integration degrades gracefully: `cacheService` falls back to a local JavaScript `Map` with TTL expiry; `queueService` executes confirmation emails synchronously inline while `paymentTimeout.js` (1-min cron) handles timeouts; Socket.IO falls back to its local memory adapter. The server never crashes.

10. **How does Socket.IO authentication and room authorization work?**
    - *Answer:* `socketAuthMiddleware` extracts the JWT from `handshake.auth.token`, query, or cookie header and verifies it before allowing the connection. On connect, users auto-join their personal `{userId}` room; `validateRoomAccess` ensures only `station-master`/`super-admin` can join `station_*` or `support_staff`, and only `super-admin` can join `super_admin_room`.

11. **Why use both HttpOnly cookies and `localStorage` Bearer tokens?**
    - *Answer:* `HttpOnly` cookies protect browser sessions from XSS JavaScript access, while returning the token for Axios's `Authorization: Bearer` header and Socket.IO's `handshake.auth.token` avoids cross-origin/third-party cookie blocking issues across separate frontend/backend domains and WebSocket upgrades.

12. **How do you speed up Super Admin analytics and public station queries?**
    - *Answer:* Two strategies: (1) **MongoDB Aggregation Pipelines + `.lean()` + `Promise.all`**: 7 aggregations run concurrently instead of sequential loops. (2) **Redis Caching + Cache Warming**: `public:stations` is cached for 1 hour (evicted on station create/update), and `super_admin_analytics` is cached for 12 hours and pre-warmed 5 seconds after startup + every 3 hours via cron.

13. **Explain the refund policy logic.**
    - *Answer:* In `refundController.js`, cancelling >24h before start refunds 100% of rental cost, 12–24h refunds 75%, 6–12h refunds 50%, and <6h refunds 25%, always adding 100% of any held security deposit. Completed bookings can also request a refund of the un-deducted security deposit. Admins approve via `POST /api/refund/process/:bookingId`, triggering Razorpay's refund API.

14. **How does MongoDB automatically clean up old notifications?**
    - *Answer:* `Notification.js` defines a TTL index: `notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 })`. MongoDB's background TTL thread automatically removes documents 30 days after `createdAt`.

15. **How does Nginx solve SPA routing and WebSocket issues in Docker?**
    - *Answer:* Nginx uses `try_files $uri $uri/ /index.html;` so deep links like `/profile` load React instead of 404ing, proxies `/api/` to `http://backend:5000`, and forwards HTTP/1.1 `Upgrade` + `Connection "upgrade"` headers on `/socket.io/` so WebSockets pass through cleanly while keeping backend port 5000 hidden from the host.

---

## 24. Appendices: Environment Variables & HTTP Status Codes

### Appendix A: Environment Variables

| Variable | Side | Purpose |
|---|---|---|
| `PORT` | Backend | Express & Socket.IO listening port (default `5000`) |
| `MONGO_URI` | Backend | MongoDB connection URI (`mongodb://mongo:27017/ev-rental` in Docker) |
| `REDIS_URL` | Backend | Redis connection URI (`redis://redis:6379` in Docker) |
| `JWT_SECRET` | Backend | Secret key for signing/verifying JWTs |
| `NODE_ENV` | Backend | `development` or `production` (controls CORS & cookie flags) |
| `FRONTEND_URL` / `CLIENT_URL` | Backend | Allowed frontend origin(s) for CORS & cross-site cookies |
| `RAZORPAY_KEY_ID` | Backend | Razorpay public key ID sent to Checkout modal |
| `RAZORPAY_KEY_SECRET` | Backend | Secret used to create orders, verify HMAC signatures, and refund |
| `RAZORPAY_WEBHOOK_SECRET` | Backend | Secret used to verify `x-razorpay-signature` on `/api/payments/webhook` |
| `EMAIL_USER` / `EMAIL_PASS` | Backend | Gmail credentials for Nodemailer |
| `VITE_API_URL` | Frontend | Base URL for Axios & Socket.IO (`/` behind Nginx, `http://localhost:5000` locally) |

### Appendix B: HTTP Status Codes Used Across Controllers

| Code | Meaning | Real Examples in This Project |
|---|---|---|
| `200` | OK | Login, fetch bookings, payment verified, refund requested |
| `201` | Created | User registered, booking created, vehicle/station/ticket/review created |
| `400` | Bad Request | Past start time, <30 min lead time, <1h or >7d duration, outside 6 AM–11 PM, invalid Razorpay signature |
| `401` | Unauthorized | Missing/invalid/expired JWT, wrong email or password |
| `403` | Forbidden | Customer trying to access `/api/super-admin/*` or `/api/station-master/*` |
| `404` | Not Found | Booking, vehicle, station, user, or ticket not found |
| `409` | Conflict | Overlapping booking time slot, station already has 3 masters, deleting user with booking history |
| `429` | Too Many Requests | Rate limiter triggered (e.g., >5 auth tries in 15 min, >3 OTPs in 1 hr) |
| `500` | Internal Server Error | Unexpected DB/Razorpay failure |
