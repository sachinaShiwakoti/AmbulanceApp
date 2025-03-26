const { Op } = require('sequelize');
const Family = require('../models/family');

const User = require('../models/user');
const sequelize = require('../utils/database');


async function createFamilyRelation(patientId, secondPatientId) {
  if (patientId === secondPatientId) {
    throw new Error("A patient cannot be related to themselves.");
  }

  const existingRelation = await Family.findOne({
    where: {
      [Op.or]: [
        { patientId, secondPatientId },
        { patientId: secondPatientId, secondPatientId: patientId }
      ]
    }
  });

  if (existingRelation) {
    throw new Error("Relationship already exists.");
  }

  return await Family.create({
    patientId: Math.min(patientId, secondPatientId),
    secondPatientId: Math.max(patientId, secondPatientId)
  });
}



async function getFamilyByPatientId(patientId) {
  const familyRelations = await Family.findAll({
    where: {
      [Op.or]: [
        { patientId },
        { secondPatientId: patientId }
      ]
    },
    include: [
      {
        model: User,
        as: 'firstPatient'
      },
      {
        model: User,
        as: 'secondPatient',
      }
    ]
  });

  const relatedPatients = familyRelations.map(rel => {
    // console.log(rel.toJSON());
    console.log(patientId);
    console.log(rel.firstPatient.id);
    console.log(rel.secondPatient.id);
    // Always return the patient that is NOT the input patientId
    if (parseInt(rel.firstPatient.id) === parseInt(patientId)) {
      console.log(`1 Input patient ${patientId} is first patient, returning second patient:`, rel.secondPatient.id);
      console.log(rel.secondPatient.toJSON());
      return rel.secondPatient;
    } else if(parseInt(rel.secondPatient.id) === parseInt(patientId)) {
      console.log(`2 Input patient ${patientId} is second patient, returning first patient:`, rel.firstPatient.id);
      console.log(rel.firstPatient.toJSON());
      return rel.firstPatient;

    }
  });

  console.log(`Returning ${relatedPatients.length} related patients for patient ${patientId}`);
  return relatedPatients;
}



async function removeFamilyRelation(patientId, secondPatientId) {
  if (patientId === secondPatientId) {
    throw new Error("A patient cannot be related to themselves.");
  }

  const deletedRows = await Family.destroy({
    where: {
      [Op.or]: [
        { patientId, secondPatientId },
        { patientId: secondPatientId, secondPatientId: patientId }
      ]
    }
  });

  if (deletedRows === 0) {
    throw new Error("Relationship not found.");
  }

  console.log(`Deleted ${deletedRows} relationship(s).`);
}

module.exports = {
  createFamilyRelation,
  getFamilyByPatientId,
  removeFamilyRelation,
};


