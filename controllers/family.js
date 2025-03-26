const familyService = require('../services/familyService');

exports.createFamilyRelation = async (req, res) => {
  try {
    const { patientId, secondPatientId } = req.body;
    const relation = await familyService.createFamilyRelation(patientId, secondPatientId);
    res.status(201).json({ message: 'Relationship created successfully', data: relation });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

exports.getFamilyByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;
    const family = await familyService.getFamilyByPatientId(patientId);
    res.status(200).json({ data: family });
  } catch (error) {
    console.log(error);
    res.status(400).json({ error: error.message });
  }
};

exports.removeFamilyRelation = async (req, res) => {
  try {
    const { patientId, secondPatientId } = req.body;
    await familyService.removeFamilyRelation(patientId, secondPatientId);
    res.status(200).json({ message: 'Relationship removed successfully' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

