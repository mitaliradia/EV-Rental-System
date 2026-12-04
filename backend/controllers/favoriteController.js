import Favorite from '../models/Favorite.js';
import Review from '../models/Review.js';

export const toggleFavorite = async (req, res) => {
    try {
        const { vehicleId } = req.params;
        
        const existing = await Favorite.findOne({ user: req.user._id, vehicle: vehicleId });
        
        if (existing) {
            await Favorite.deleteOne({ _id: existing._id });
            res.json({ isFavorite: false, message: 'Removed from favorites' });
        } else {
            await Favorite.create({ user: req.user._id, vehicle: vehicleId });
            res.json({ isFavorite: true, message: 'Added to favorites' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server Error toggling favorite' });
    }
};

export const getFavorites = async (req, res) => {
    try {
        const favorites = await Favorite.find({ user: req.user._id })
            .populate('vehicle')
            .sort({ createdAt: -1 })
            .lean();

        const validFavorites = favorites.filter((fav) => fav.vehicle);
        const vehicleIds = validFavorites.map((fav) => fav.vehicle._id);

        const ratingStats = vehicleIds.length > 0
            ? await Review.aggregate([
                { $match: { vehicle: { $in: vehicleIds }, type: 'vehicle' } },
                {
                    $group: {
                        _id: '$vehicle',
                        averageRating: { $avg: '$rating' },
                        totalReviews: { $sum: 1 }
                    }
                }
            ])
            : [];

        const ratingMap = ratingStats.reduce((acc, item) => {
            acc[item._id.toString()] = {
                averageRating: Math.round(item.averageRating * 10) / 10,
                totalReviews: item.totalReviews
            };
            return acc;
        }, {});

        const enrichedFavorites = validFavorites.map((fav) => {
            const stats = ratingMap[fav.vehicle._id.toString()] || { averageRating: 0, totalReviews: 0 };
            return {
                ...fav,
                vehicle: {
                    ...fav.vehicle,
                    averageRating: stats.averageRating,
                    totalReviews: stats.totalReviews
                }
            };
        });

        res.json(enrichedFavorites);
    } catch (error) {
        res.status(500).json({ message: 'Server Error fetching favorites' });
    }
};

export const checkFavorite = async (req, res) => {
    try {
        const { vehicleId } = req.params;
        const favorite = await Favorite.findOne({ user: req.user._id, vehicle: vehicleId });
        res.json({ isFavorite: !!favorite });
    } catch (error) {
        res.status(500).json({ message: 'Server Error checking favorite' });
    }
};