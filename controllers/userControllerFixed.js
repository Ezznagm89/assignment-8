// controllers/userController.js
const User = require('../models/user');
const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpiresIn } = require('../config/jwt');

const signToken = (userId) => jwt.sign({ id: userId }, jwtSecret, { expiresIn: jwtExpiresIn });

exports.signupUser = async (req, res, next) => {
    const { name, email, password, phone, age } = req.body;
    try {
        const existing = await User.findOne({ email });
        if (existing) { return res.status(400).json({ message: 'User already exists' }); }
        const user = new User({ name, email, password, phone, age });
        await user.save();
        const token = signToken(user._id);
        res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email } });
    } catch (err) { next(err); }
};

exports.loginUser = async (req, res, next) => {
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ email });
        if (!user) { return res.status(400).json({ message: 'Invalid credentials' }); }
        const isMatch = await user.comparePassword(password);
        if (!isMatch) { return res.status(400).json({ message: 'Invalid credentials' }); }
        const token = signToken(user._id);
        res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
    } catch (err) { next(err); }
};

exports.getUserProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id).select('-password');
        if (!user) { return res.status(404).json({ message: 'User not found' }); }
        const decryptedPhone = user.decryptPhone ? user.decryptPhone() : null;
        res.json({ ...user.toObject(), phone: decryptedPhone });
    } catch (err) { next(err); }
};

exports.updateUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) { return res.status(404).json({ message: 'User not found' }); }
        const allowed = ['name', 'email', 'password', 'phone', 'age'];
        allowed.forEach(field => {
            if (req.body[field] !== undefined) user[field] = req.body[field];
        });
        await user.save();
        res.json({ message: 'User updated', user: { id: user._id, name: user.name, email: user.email } });
    } catch (err) { next(err); }
};

exports.deleteUser = async (req, res, next) => {
    try {
        const user = await User.findByIdAndDelete(req.user.id);
        if (!user) { return res.status(404).json({ message: 'User not found' }); }
        res.json({ message: 'User deleted' });
    } catch (err) { next(err); }
};