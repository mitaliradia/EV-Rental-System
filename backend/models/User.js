import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'station-master','super-admin'], default: 'user' },
    station: { type : mongoose.Schema.Types.ObjectId, ref: 'Station', required: false},
    // Phone OTP verification
    isPhoneVerified: { type: Boolean, default: false },
    phoneOTP: { type: String },
    phoneOTPExpires: { type: Date },
    // Security deposit tracking 
    securityDeposit: {
        amount: { type: Number, default: 0 },
        isHeld: { type: Boolean, default: false },
        heldAt: { type: Date },
        releaseScheduledAt: { type: Date },
        transactionId: { type: String }
    },
    totalRides: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 }
}, { timestamps: true });

// Indexes for performance 
userSchema.index({ role: 1, station: 1 });

userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);
export default User;