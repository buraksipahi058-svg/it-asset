const express = require('express');
const router = express.Router();
const {
  getAllUserAssignments,
  createUserAssignment,
  getUserAssignmentDetail,
  deleteUserAssignment,
  addItemToUserAssignment,
  deleteUserAssignmentItem,
  returnUserAssignmentItem
} = require('../controllers/userAssignmentController');

// Yetki kontrol dosyalarını içeri aktar
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');

// Tüm rotalara verifyToken ve isAdmin kilitlerini takıyoruz
router.delete('/items/:itemId', verifyToken, isAdmin, deleteUserAssignmentItem);
router.post('/items/:itemId/return', verifyToken, isAdmin, returnUserAssignmentItem);
router.get('/', verifyToken, isAdmin, getAllUserAssignments);
router.post('/', verifyToken, isAdmin, createUserAssignment);
router.get('/:id', verifyToken, isAdmin, getUserAssignmentDetail);
router.delete('/:id', verifyToken, isAdmin, deleteUserAssignment);
router.post('/:id/items', verifyToken, isAdmin, addItemToUserAssignment);
module.exports = router;