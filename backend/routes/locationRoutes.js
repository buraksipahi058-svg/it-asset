const express = require('express');
const router = express.Router();
const { getLocations, createLocation } = require('../controllers/locationController');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');
router.get('/', verifyToken, isAdmin, getLocations);
router.post('/', verifyToken, isAdmin, createLocation);

module.exports = router;