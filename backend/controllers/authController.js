import User from '../models/User.js';
import jwt from 'jsonwebtoken';

const getCookieOptions = () => {
    const frontendUrl = (process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
    const isLocalFrontend = frontendUrl.includes('localhost') || frontendUrl.includes('127.0.0.1');
    const isCrossSiteProduction = Boolean(frontendUrl) && !isLocalFrontend;

    return {
        httpOnly: true,
        secure: isCrossSiteProduction,
        sameSite: isCrossSiteProduction ? 'none' : 'lax',
    };
};

// Helper function to create and set the cookie
const generateTokenAndSetCookie = (res, user) => {
    const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '30d' });
    res.cookie('jwt', token, {
        ...getCookieOptions(),
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    });
};

const buildAuthResponse = (user, token) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    station: user.station || null,
    isPhoneVerified: user.isPhoneVerified,
    loyaltyPoints: user.loyaltyPoints,
    loyaltyTier: user.loyaltyTier,
    token,
});

export const registerUser = async (req, res) => {
    const { name, email, phone, password } = req.body;
    try {
        const normalizedName = name?.trim();
        const normalizedEmail = email?.trim().toLowerCase();
        const normalizedPhone = phone?.trim();

        if (!normalizedName || !normalizedEmail || !normalizedPhone || !password) {
            return res.status(400).json({ message: 'Name, email, phone, and password are required.' });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
        }

        const existingUser = await User.findOne({
            $or: [{ email: normalizedEmail }, { phone: normalizedPhone }]
        });
        if (existingUser) {
            const conflictField = existingUser.email === normalizedEmail ? 'email' : 'phone number';
            return res.status(400).json({ message: `An account with this ${conflictField} already exists.` });
        }

        const user = await User.create({
            name: normalizedName,
            email: normalizedEmail,
            phone: normalizedPhone,
            password,
        });
        generateTokenAndSetCookie(res, user);

        const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '30d' });
        res.status(201).json(buildAuthResponse(user, token));
    } catch (error) {
        console.error('Register error:', error);
        if (error.name === 'ValidationError' || error.code === 11000) {
            return res.status(400).json({ message: error.message || 'Invalid registration details.' });
        }
        res.status(500).json({ message: 'Server Error' });
    }
};

export const loginUser = async (req, res) => {
    const { email, password } = req.body;
    try {
        const normalizedEmail = email?.trim().toLowerCase();
        if (!normalizedEmail || !password) {
            return res.status(400).json({ message: 'Email and password are required.' });
        }

        const user = await User.findOne({ email: normalizedEmail });
        if (user && (await user.matchPassword(password))) {
            generateTokenAndSetCookie(res, user);
            const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '30d' });
            res.status(200).json(buildAuthResponse(user, token));
        } else {
            res.status(401).json({ message: 'Invalid email or password' });
        }
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

export const logoutUser = (req, res) => {
    res.cookie('jwt', '', {
        ...getCookieOptions(),
        expires: new Date(0),
    });
    res.status(200).json({ message: 'Logged out successfully' });
};

export const getMe = async (req, res) => {
    // req.user is attached by the protectRoute middleware
    res.status(200).json(req.user);
};