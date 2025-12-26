// config/jwt.js
require('dotenv').config();

module.exports = {
    jwtSecret: process.env.JWT_SECRET || 'your_jwt_secret',
    jwtExpiresIn: '1h'
};