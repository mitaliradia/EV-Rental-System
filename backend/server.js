import express from 'express';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

import http from 'http';
import {Server} from 'socket.io';
import Redis from 'ioredis';
import { createAdapter } from '@socket.io/redis-adapter';
import { startEmailWorker } from './jobs/emailWorker.js';
import { startPaymentTimeoutWorker } from './jobs/paymentTimeoutWorker.js';
import { startOvertimeWorker } from './jobs/overtimeWorker.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import authRoutes from './routes/authRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import superAdminRoutes from './routes/superAdminRoutes.js';
import stationMasterRoutes from './routes/stationMasterRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import otpRoutes from './routes/otpRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import favoriteRoutes from './routes/favoriteRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import refundRoutes from './routes/refundRoutes.js';
import { startCronJobs } from './jobs/cronJobs.js';
import { startPaymentTimeoutJob } from './jobs/paymentTimeout.js';
import { socketAuthMiddleware, validateRoomAccess } from './middleware/socketAuth.js';
import { seedDatabase } from './utils/seedDatabase.js';

dotenv.config();

// MongoDB connection with retry logic and better timeout settings
const connectDB = async () => {
    const options = {
        serverSelectionTimeoutMS: 10000, // 10 seconds
        socketTimeoutMS: 45000, // 45 seconds
        maxPoolSize: 10,
        minPoolSize: 2,
        maxIdleTimeMS: 30000,
        retryWrites: true,
        retryReads: true,
    };
    
    try {
        await mongoose.connect(process.env.MONGO_URI, options);
        console.log('MongoDB Connected successfully');

        if (process.env.AUTO_SEED !== 'false') {
            try {
                const seedResult = await seedDatabase({ force: false });
                if (seedResult.seeded) {
                    console.log(
                        `Auto-seeded sample data: ${seedResult.stations} stations, ${seedResult.users} users, ${seedResult.vehicles} vehicles`
                    );
                }
            } catch (seedErr) {
                console.warn('Auto-seed skipped due to error:', seedErr.message);
            }
        }
    } catch (err) {
        console.error('MongoDB Connection Error:', err.message);
        console.log('Retrying connection in 5 seconds...');
        setTimeout(connectDB, 5000);
    }
};

// Handle connection events
mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected. Attempting to reconnect...');
});

mongoose.connection.on('error', (err) => {
    console.error('MongoDB error:', err.message);
});

mongoose.connection.on('reconnected', () => {
    console.log('MongoDB reconnected');
});

connectDB();

const app = express();
app.set('trust proxy', 1);

//Create an HTTP server from the Express app
const server = http.createServer(app);

const clientURL = process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173';
const normalizeOrigin = (url) => url.replace(/\/+$/, '');
const localhostOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://127.0.0.1:5175',
];

// In local development, we still want to allow multiple ports for testing.
// In production, we'll only have one client URL.
const allowedOrigins = process.env.NODE_ENV === 'production'
    ? [
        ...clientURL.split(',').map((origin) => normalizeOrigin(origin.trim())).filter(Boolean),
        ...localhostOrigins,
    ]
    : [...localhostOrigins, 'https://ev-rental-system.onrender.com'];

const corsOptions = {
    origin: function (origin, callback) {
        // The `origin` variable is the URL of the frontend making the request.
        // `!origin` allows requests from tools like Postman (which have no origin).
        if (!origin || allowedOrigins.indexOf(normalizeOrigin(origin)) !== -1) {
            callback(null, true); // Allow the request
        } else {
            console.warn(`CORS blocked request from: ${origin}`);
            console.log(`Allowed origins: ${allowedOrigins.join(', ')}`);
            callback(new Error(`Not allowed by CORS. Origin: ${origin}`)); // Block the request
        }
    },
    credentials: true,
    optionsSuccessStatus: 200
};

app.use(cors(corsOptions));

// Razorpay webhook needs raw body for signature verification.
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Serve static images
app.use('/images', express.static(path.join(__dirname, 'images')));


const io = new Server(server, {
    cors: {
        origin: allowedOrigins, // We can directly use the array here
        methods: ["GET", "POST"],
        credentials: true
    }
});

// Setup Socket.IO Redis Adapter for horizontal scalability
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const setupSocketRedisAdapter = async (ioInstance) => {
    try {
        const pubClient = new Redis(REDIS_URL, {
            maxRetriesPerRequest: null,
            connectTimeout: 2000,
            retryStrategy: (times) => {
                if (times > 2) {
                    console.warn('⚠️ Socket.IO Redis Adapter connection failed. Running on local memory adapter.');
                    return null; // Stop retrying
                }
                return 1000;
            }
        });

        pubClient.on('error', (err) => {
            // Silence connection errors once we know it failed
        });

        const subClient = pubClient.duplicate();
        subClient.on('error', (err) => {
            // Silence connection errors once we know it failed
        });

        let connected = false;
        await Promise.race([
            new Promise((resolve) => {
                pubClient.once('connect', () => {
                    connected = true;
                    resolve();
                });
            }),
            new Promise((resolve) => {
                pubClient.once('error', () => {
                    resolve();
                });
                setTimeout(resolve, 2200);
            })
        ]);

        if (connected) {
            ioInstance.adapter(createAdapter(pubClient, subClient));
            console.log('🚀 Socket.IO Redis Adapter integrated successfully!');
        }
    } catch (error) {
        console.warn('⚠️ Socket.IO Redis adapter could not be initialized. Falling back to local memory adapter.', error.message);
    }
};

setupSocketRedisAdapter(io);

// Socket.IO authentication middleware
io.use(socketAuthMiddleware);

// Handle socket connections with room access control
io.on('connection', (socket) => {
    console.log(`✅ User connected: ${socket.userId} (${socket.id})`);
    
    // Automatically join user's personal room
    socket.join(socket.userId);
    console.log(`📍 Socket ${socket.id} auto-joined personal room: ${socket.userId}`);
    
    // Handle generic room join requests with validation
    socket.on('join_room', (roomName) => {
        if (validateRoomAccess(socket, roomName)) {
            socket.join(roomName);
            console.log(`✅ User ${socket.userId} joined room: ${roomName}`);
        } else {
            socket.emit('error', { message: 'Unauthorized room access' });
            console.log(`❌ User ${socket.userId} denied access to room: ${roomName}`);
        }
    });
    
    // Handle role-based room joining (for backward compatibility with frontend)
    socket.on('joinAdminRooms', (user) => {
        if (user.role === 'super-admin') {
            socket.join('super_admin_room');
            console.log(`👑 Socket ${socket.id} joined SUPER ADMIN room`);
        }
        if (user.role === 'station-master' && user.station) {
            socket.join(`station_${user.station}`);
            console.log(`🔧 Socket ${socket.id} joined station room: station_${user.station}`);
        }
    });
    
    // Log current rooms for debugging
    console.log(`📋 Current rooms for socket ${socket.id}:`, Array.from(socket.rooms));
    
    // Handle disconnect
    socket.on('disconnect', () => {
        console.log(`❌ User disconnected: ${socket.userId} (${socket.id})`);
    });
});

// Middleware to make 'io' accessible in controllers
app.use((req,res,next) => {
    req.io=io;
    next();
})

// Make io globally available for cron jobs
global.io = io;

app.use('/api/auth', authRoutes);
app.use('/api/public',publicRoutes);
app.use('/api/station-master', stationMasterRoutes);
app.use('/api/bookings',bookingRoutes);
app.use('/api/super-admin',superAdminRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/otp', otpRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/refund', refundRoutes);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);

    // Start background workers
    startEmailWorker();
    startPaymentTimeoutWorker();
    startOvertimeWorker();

    //2. Start the scheduled jobs after the server is successfully running
    startCronJobs();
    startPaymentTimeoutJob();
});

