import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import Station from '../models/Station.js';
import User from '../models/User.js';
import Vehicle from '../models/Vehicle.js';
import stationsData from '../data/stations.js';
import usersData from '../data/users.js';
import vehiclesData from '../data/vehicles.js';
import { cacheService } from '../services/cacheService.js';

/**
 * Seeds sample stations, users, vehicles, bookings, and reviews.
 * When force=false (startup auto-seed), skips cleanly if any core collection already has data.
 */
export const seedDatabase = async ({ force = false } = {}) => {
    if (!force) {
        const [stationCount, userCount, vehicleCount] = await Promise.all([
            Station.countDocuments(),
            User.countDocuments(),
            Vehicle.countDocuments(),
        ]);

        if (stationCount > 0 || userCount > 0 || vehicleCount > 0) {
            return { seeded: false, reason: 'Database already contains data' };
        }
    } else {
        await Promise.all([
            Review.deleteMany(),
            Booking.deleteMany(),
            Vehicle.deleteMany(),
            User.deleteMany(),
            Station.deleteMany(),
        ]);
    }

    const createdStations = await Station.insertMany(stationsData);

    // Assign station masters to seeded stations so their dashboards load immediately
    const stationAssignments = {
        'master1@gmail.com': createdStations[0]._id,
        'master2@gmail.com': createdStations[1]._id,
    };

    const preparedUsers = usersData.map((user) => ({
        ...user,
        ...(stationAssignments[user.email] ? { station: stationAssignments[user.email] } : {}),
        ...(user.email === 'user1@gmail.com' ? { totalRides: 1, totalSpent: 3000, isPhoneVerified: true } : {}),
        ...(user.email === 'user2@gmail.com' ? { totalRides: 1, totalSpent: 9000, isPhoneVerified: true } : {}),
    }));

    const createdUsers = await User.create(preparedUsers);

    const vehiclesWithStations = vehiclesData.map((vehicle, index) => {
        const assignedStation = createdStations[index % createdStations.length]._id;
        const suffix = String(index + 1).padStart(2, '0');
        return {
            ...vehicle,
            station: assignedStation,
            currentLocation: assignedStation,
            licensePlate: `EV-01-GO-10${suffix}`,
            vin: `EVGO2026SEED000${suffix}`,
        };
    });

    const createdVehicles = await Vehicle.insertMany(vehiclesWithStations);

    const userByEmail = new Map(createdUsers.map((u) => [u.email, u]));
    const customer1 = userByEmail.get('user1@gmail.com');
    const customer2 = userByEmail.get('user2@gmail.com');

    if (customer1 && customer2 && createdVehicles.length >= 3) {
        const now = Date.now();
        const hour = 60 * 60 * 1000;

        const completedStart1 = new Date(now - 30 * hour);
        const completedEnd1 = new Date(now - 27 * hour);

        const upcomingStart = new Date(now + 24 * hour);
        const upcomingEnd = new Date(now + 27 * hour);

        const completedStart2 = new Date(now - 72 * hour);
        const completedEnd2 = new Date(now - 70 * hour);

        const seededBookings = await Booking.insertMany([
            {
                user: customer1._id,
                vehicle: createdVehicles[0]._id,
                station: createdVehicles[0].station,
                returnStation: createdVehicles[0].station,
                startTime: completedStart1,
                endTime: completedEnd1,
                originalEndTime: completedEnd1,
                totalCost: 3000,
                status: 'completed',
                paymentStatus: 'completed',
                paymentId: 'pay_seed_completed_01',
                securityDeposit: {
                    amount: 500,
                    status: 'released',
                    heldAt: completedStart1,
                    releasedAt: completedEnd1,
                },
            },
            {
                user: customer1._id,
                vehicle: createdVehicles[1]._id,
                station: createdVehicles[1].station,
                returnStation: createdVehicles[1].station,
                startTime: upcomingStart,
                endTime: upcomingEnd,
                originalEndTime: upcomingEnd,
                totalCost: 7500,
                status: 'confirmed',
                paymentStatus: 'completed',
                paymentId: 'pay_seed_confirmed_02',
                securityDeposit: {
                    amount: 500,
                    status: 'held',
                    heldAt: new Date(now - hour),
                },
            },
            {
                user: customer2._id,
                vehicle: createdVehicles[2]._id,
                station: createdVehicles[2].station,
                returnStation: createdVehicles[2].station,
                startTime: completedStart2,
                endTime: completedEnd2,
                originalEndTime: completedEnd2,
                totalCost: 9000,
                status: 'completed',
                paymentStatus: 'completed',
                paymentId: 'pay_seed_completed_03',
                securityDeposit: {
                    amount: 500,
                    status: 'released',
                    heldAt: completedStart2,
                    releasedAt: completedEnd2,
                },
            },
        ]);

        await Review.insertMany([
            {
                user: customer1._id,
                booking: seededBookings[0]._id,
                vehicle: createdVehicles[0]._id,
                station: createdVehicles[0].station,
                rating: 5,
                comment: 'Smooth pickup at Downtown Central and spotless cabin.',
                type: 'vehicle',
            },
            {
                user: customer2._id,
                booking: seededBookings[2]._id,
                vehicle: createdVehicles[2]._id,
                station: createdVehicles[2].station,
                rating: 4,
                comment: 'Great range and fast charging hub access.',
                type: 'vehicle',
            },
        ]);
    }

    await cacheService.del('public:stations');

    return {
        seeded: true,
        stations: createdStations.length,
        users: createdUsers.length,
        vehicles: createdVehicles.length,
    };
};
