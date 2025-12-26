// routes/userRoutes.js
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userControllerFixed');
const auth = require('../middleware/auth');

router.post('/signup', userController.signupUser);
router.post('/login', userController.loginUser);
router.patch('/', auth, userController.updateUser);
router.delete('/', auth, userController.deleteUser);
router.get('/', auth, userController.getUserProfile);

module.exports = router;