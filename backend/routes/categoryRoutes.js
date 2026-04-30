const express = require('express');
const router = express.Router();
const { getCategories, createCategory } = require('../controllers/categoryController');
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');
router.get('/', verifyToken, isAdmin, getCategories);
router.post('/', verifyToken, isAdmin, createCategory);

module.exports = router;