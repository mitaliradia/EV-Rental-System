# EVGo — Electric Vehicle Rental Management System

A full-stack web application for booking and managing hourly electric vehicle (EV) rentals across physical stations, built with **Node.js, Express, MongoDB, React, and Docker Compose**.

---

## Quick Start (One Command with Docker)

> **Prerequisites:** Docker & Docker Compose installed.

1. *(Optional)* For Razorpay payments and Gmail confirmation emails, create a `.env` file in the project root with:
   ```env
   JWT_SECRET=your_jwt_secret
   RAZORPAY_KEY_ID=your_razorpay_key_id
   RAZORPAY_KEY_SECRET=your_razorpay_key_secret
   RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
   EMAIL_USER=your_gmail_address
   EMAIL_PASS=your_gmail_app_password
   ```
2. Start all services (**MongoDB replica set**, **Redis**, **Backend API**, and **Nginx Frontend**) in one command:
   ```bash
   docker compose up --build
   ```
   > On first startup, the backend **automatically seeds** 4 stations, 8 EVs, sample bookings/reviews, and demo accounts when the database is empty (set `AUTO_SEED=false` to disable, or run `docker compose exec backend npm run data:import` to reset seed data).
3. Open the app at **http://localhost:5173** (Nginx serves the React frontend and reverse-proxies `/api/*`, `/socket.io/*`, and `/images/*` to the Express backend on port `5000`).

### Demo Accounts (Pre-Seeded)

You can use the **Demo Accounts (Quick Fill)** buttons on the login page or enter these credentials directly:

| Role | Email | Password | Notes |
|---|---|---|---|
| **Customer** | `user1@gmail.com` | `123456` | Includes sample completed & upcoming bookings |
| **Station Master** | `master1@gmail.com` | `123456` | Assigned to **Downtown Central** (`master2@gmail.com` → **Airport West**) |
| **Super Admin** | `sadmin@gmail.com` | `123456` | Full fleet, station, staff & analytics access |

### Local Development (Without Docker)

```bash
# 1. Start Backend (in backend/)
cd backend
npm install
# Create backend/.env with MONGO_URI, JWT_SECRET, FRONTEND_URL=http://localhost:5173
npm run data:import   # Optional: reset/seed sample stations, users, and vehicles (auto-seeds on empty DB by default)
npm run dev

# 2. Start Frontend (in frontend/)
cd frontend
npm install
npm run dev
```

> **Note on MongoDB Transactions:** `createBooking` uses Mongoose multi-document transactions to prevent double bookings. Docker Compose already configures MongoDB as a single-node replica set (`rs0`); for local runs outside Docker, point `MONGO_URI` to MongoDB Atlas or a local replica set.

---

## Core Features

- **Role-Based Access Control (3 Roles):**
  - **Customer (`user`):** Browse stations & available EVs by time slot, create/modify/extend bookings, pay via Razorpay, download PDF invoices, verify phone via OTP, request refunds, leave reviews, manage favorites, and chat with station staff.
  - **Station Master (`station-master`):** Manage assigned station operations on a live dashboard (start/complete/cancel rides, approve/reject station refunds, chat with active riders).
  - **Super Admin (`super-admin`):** Manage stations, vehicle fleet (with image uploads), station masters (max 3 per station), customers, active rides, refunds, and system analytics.
- **Booking & Conflict Prevention:** Server-side cost and security deposit calculation, operating hours & duration validation, one-way drop-off support, and overlap checks inside a database transaction.
- **Payments & Refunds:** Razorpay order creation, HMAC-SHA256 signature verification, webhook backup (`payment.captured`, `payment.failed`, `refund.processed`), and tiered cancellation refunds.
- **Background Tasks & Caching:** Timed payment expiry and overtime billing via BullMQ / `node-cron`, PDF invoice generation with `pdfkit`, and Redis caching with an automatic in-memory fallback.
- **Real-Time Updates:** Socket.IO notifications, booking updates, and booking-scoped chat.

---

## Tech Stack

- **Backend:** Node.js, Express 5, MongoDB (Mongoose), JWT + `bcryptjs`, Socket.IO, Redis (`ioredis`) + BullMQ, Razorpay, Nodemailer, PDFKit, Multer, `express-rate-limit`
- **Frontend:** React 19, Vite, Tailwind CSS, React Router, Axios, Socket.IO Client
- **Infrastructure:** Docker, Docker Compose, Nginx

---

## Database Schema Overview

The backend uses **8 Mongoose collections**:

| Collection | Key Fields & Relationships | Key Indexes / Constraints |
|---|---|---|
| `User` | `name`, `email`, `phone`, `password` (bcrypt hashed), `role` (`user`, `station-master`, `super-admin`), `station` (ref `Station`), `isPhoneVerified`, `totalRides`, `totalSpent` | Unique on `email` & `phone`; compound `{ role, station }` |
| `Station` | `name`, `location` | Unique on `name` |
| `Vehicle` | `modelName`, `imageUrl`, `station` (ref `Station`), `status` (`available`, `reserved`, `in-use`, `maintenance`), `pricePerHour`, `allowOneWayTrip`, `oneWayDropOffFee`, `currentLocation` | Compound `{ station, status }`, unique sparse `licensePlate` & `vin` |
| `Booking` | `user`, `vehicle`, `station`, `returnStation`, `startTime`, `endTime`, `totalCost`, `status`, `paymentStatus`, `paymentId`, `paymentDeadline`, `securityDeposit`, `overtimeCharges`, `refund`, `modifications[]` | Compound indexes on `{ user, status }`, `{ vehicle, status, startTime, endTime }`, `{ status, paymentDeadline }`, `{ status, endTime }` |
| `Message` | `booking` (ref `Booking`), `sender`, `receiver`, `message`, `type` (`text`, `emergency`, `system`), `isRead` | — |
| `Review` | `user`, `booking`, `vehicle`, `station`, `rating` (1–5), `comment`, `type` (`vehicle` \| `station`) | — |
| `Favorite` | `user` (ref `User`), `vehicle` (ref `Vehicle`) | Unique compound `{ user, vehicle }` |
| `Notification` | `user`, `title`, `message`, `type`, `priority`, `isRead`, `channels` | TTL index on `createdAt` (auto-deletes after 30 days) |

---

## Data Model Decision & What I Would Change Now

**Decision:** I modeled `Booking` as a single document containing embedded subdocuments for `securityDeposit`, `overtimeCharges`, `refund`, and `modifications[]`, while referencing `User`, `Vehicle`, and `Station` via `ObjectId`. This kept reads fast for dashboards and booking cards without needing multi-table joins.

**What I would change now:** For a rental platform with financial transactions, overlapping time-window constraints, and strict foreign-key integrity, I would use a **relational database (PostgreSQL)** instead of MongoDB. In PostgreSQL, I could enforce double-booking prevention natively at the database level using a `tstzrange` **exclusion constraint**, separate payment/refund/modification ledgers into normalized tables with foreign keys, and avoid application-level cascade deletes (like manually cleaning up orphaned `Favorite`, `Review`, and `Message` records when a user is deleted).

---

## Security & Authentication Design

- **JWT Auth:** Issued on login/register (`30d` expiry) as both an `HttpOnly` cookie and a response token for the SPA. `protectRoute` verifies the JWT and attaches `req.user` (excluding `password`), followed by `stationMaster` / `superAdmin` role guards.
- **Server-Side Integrity:** Rental cost, one-way fees, security deposits, and refund percentages are always computed on the server from database records.
- **Payment Security:** Razorpay signatures and webhooks (`express.raw` body) are verified using `HMAC-SHA256` before confirming any booking.
- **Abuse Protection:** `express-rate-limit` restricts login/register (5 per 15 min), bookings (20 per 10 min), payments (10 per min), and OTP requests (3 per hour).

---

## API Endpoints Summary

| Group | Endpoints | Access |
|---|---|---|
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Public / Authenticated (`/me`) |
| **Public** | `GET /api/public/stations`, `GET /api/public/vehicles?stationId=...&startTime=...&endTime=...` | Public |
| **Bookings** | `POST /api/bookings`, `GET /api/bookings/mybookings`, `GET /api/bookings/analytics`, `GET /api/bookings/vehicle/:vehicleId/availability`, `PUT /api/bookings/:bookingId/modify`, `GET /api/bookings/:bookingId/invoice` | Authenticated (`user`) |
| **Payments** | `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/webhook` | Authenticated / Razorpay Webhook |
| **Refunds** | `POST /api/refund/request`, `GET /api/refund/status/:bookingId`, `GET /api/refund/requests`, `POST /api/refund/process/:bookingId` | User / Station Master & Admin |
| **OTP / Chat / Reviews / Favorites / Notifications** | `/api/otp/*`, `/api/messages/*`, `/api/reviews/*`, `/api/favorites/*`, `/api/notifications/*` | Authenticated |
| **Station Master** | `GET /api/station-master/dashboard-data`, `PUT /api/station-master/bookings/:id`, `POST /api/station-master/vehicles` | `station-master` / `super-admin` |
| **Super Admin** | `/api/super-admin/analytics`, `/api/super-admin/stations/*`, `/api/super-admin/vehicles/*`, `/api/super-admin/users/*`, `/api/super-admin/rides/*` | `super-admin` |
