// models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

const algorithm = 'aes-256-cbc';
const secretKey = process.env.ENCRYPTION_SECRET || 'a_very_secret_key_for_encryption_32_bytes_long'; 

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true, match: [/.+@.+\..+/, 'Please enter a valid email address'] },
    password: { type: String, required: true, minlength: 6 },
    phone: { type: String, required: true },
    age: { type: Number, required: true, min: [18, 'Age must be at least 18'], max: [60, 'Age must be at most 60'] }
}, { timestamps: true });

UserSchema.pre('save', async function (next) {
    if (this.isModified('password')) {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
    }
    next();
});

UserSchema.pre('save', function (next) {
    if (this.isModified('phone')) {
        try {
            const iv = crypto.randomBytes(16);
            const cipher = crypto.createCipheriv(algorithm, Buffer.from(secretKey, 'utf8'), iv);
            let encrypted = cipher.update(this.phone, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            this.phone = iv.toString('hex') + ':' + encrypted;
        } catch (error) {
            console.error('Phone encryption failed:', error);
            return next(new Error('Failed to encrypt phone number.'));
        }
    }
    next();
});

UserSchema.methods.comparePassword = async function (candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

UserSchema.methods.decryptPhone = function () {
    try {
        const parts = this.phone.split(':');
        if (parts.length !== 2) {
            console.error('Invalid encrypted phone format.');
            return null;
        }
        const iv = Buffer.from(parts[0], 'hex');
        const encryptedText = parts[1];
        const decipher = crypto.createDecipheriv(algorithm, Buffer.from(secretKey, 'utf8'), iv);
        let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (error) {
        console.error('Phone decryption failed:', error);
        return null;
    }
};

module.exports = mongoose.model('User', UserSchema);