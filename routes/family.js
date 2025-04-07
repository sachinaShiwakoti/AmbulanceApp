const express = require('express');
const router = express.Router();
const familyController = require('../controllers/family');
const isAuth = require('../middleware/is-auth');

// All family routes require authentication
router.use(isAuth);


// Get family members for the authenticated user
router.get('/', familyController.getFamilyByPatientId);
// get family memebnr trip

// Add a family member
router.post('/add', familyController.addFamilyMember);

// Remove a family member
router.delete('/:familyMemberId', familyController.removeFamilyMember);



module.exports = router;
