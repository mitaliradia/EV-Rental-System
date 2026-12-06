import mongoose from 'mongoose';
import dotenv from 'dotenv';
import colors from 'colors';

import User from './models/User.js';
import Vehicle from './models/Vehicle.js';
import Booking from './models/Booking.js';
import Station from './models/Station.js';
import Review from './models/Review.js';
import { seedDatabase } from './utils/seedDatabase.js';

dotenv.config();

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB Connected for Seeder...'.cyan.underline);
    } catch (err) {
        console.error(`Error: ${err.message}`.red.bold);
        process.exit(1);
    }
};

const importData = async () => {
    await connectDB();
    try {
        const result = await seedDatabase({ force: true });
        console.log(
            `All Data Imported Successfully! (${result.stations} stations, ${result.users} users, ${result.vehicles} vehicles)`.green.inverse
        );
        process.exit();
    } catch (error) {
        console.error(`${error}`.red.inverse);
        process.exit(1);
    }
};

const destroyData = async () => {
    await connectDB();
    try {
        await Promise.all([
            Review.deleteMany(),
            User.deleteMany(),
            Vehicle.deleteMany(),
            Booking.deleteMany(),
            Station.deleteMany(),
        ]);

        console.log('All Data Destroyed!'.red.inverse);
        process.exit();
    } catch (error) {
        console.error(`${error}`.red.inverse);
        process.exit(1);
    }
};

if (process.argv[2] === '-d') {
    destroyData();
} else {
    importData();
}
