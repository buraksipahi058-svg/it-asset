const express = require('express');
const router = express.Router();
const { getDashboardStats } = require('../controllers/dashboardController');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');
router.get('/', verifyToken, isAdmin, getDashboardStats);

module.exports = router;