const express = require('express');
const router = express.Router();
const familyController = require('../controllers/family');
const isAuth = require('../middleware/is-auth');

router.post('/', isAuth, familyController.createFamilyRelation); // Create relation
router.get('/:patientId', isAuth, familyController.getFamilyByPatientId); // Get relation
router.delete('/', isAuth, familyController.removeFamilyRelation); // Remove relation

module.exports = router;
