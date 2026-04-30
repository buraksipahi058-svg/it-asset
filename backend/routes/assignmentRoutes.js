const express = require('express');
const router = express.Router();
const { assignAsset, returnAsset } = require('../controllers/assignmentController');
const { generateAssignmentPDF } = require('../controllers/assignmentController');

const { verifyToken } = require('../middleware/authMiddleware'); 

// 2. Rotanın arasına verifyToken'ı koyuyoruz
router.get('/:id/pdf', verifyToken, generateAssignmentPDF);
// Dikkat: Bu rotalar /assets/:id ile başladığı için param olarak id alıyor
router.post('/:id/assign', assignAsset);
router.post('/:id/return', returnAsset);
router.get('/:id/pdf', generateAssignmentPDF);

module.exports = router;