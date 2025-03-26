const Hospital = require('../models/hospital');

// Get all hospitals
const getHospitals = async () => {
    try {
        const hospitals = await Hospital.findAll();
        return hospitals;
    } catch (error) {
        console.error('Error fetching hospitals:', error);
        throw error;
    }
};

// Get hospital by ID
const getHospitalById = async (hospitalId) => {
    try {
        const hospital = await Hospital.findByPk(hospitalId);
        if (!hospital) {
            throw new Error('Hospital not found');
        }
        return hospital;
    } catch (error) {
        console.error('Error fetching hospital by ID:', error);
        throw error;
    }
};

// Create new hospital
const createHospital = async (hospitalData) => {
    try {
        const hospital = await Hospital.create(hospitalData);
        return hospital;
    } catch (error) {
        console.error('Error creating hospital:', error);
        throw error;
    }
};

// Update hospital
const updateHospital = async (hospitalId, hospitalData) => {
    try {
        const hospital = await Hospital.findByPk(hospitalId);
        if (!hospital) {
            throw new Error('Hospital not found');
        }
        await hospital.update(hospitalData);
        return hospital;
    } catch (error) {
        console.error('Error updating hospital:', error);
        throw error;
    }
};

// Delete hospital
const deleteHospital = async (hospitalId) => {
    try {
        const hospital = await Hospital.findByPk(hospitalId);
        if (!hospital) {
            throw new Error('Hospital not found');
        }
        await hospital.destroy();
        return { message: 'Hospital deleted successfully' };
    } catch (error) {
        console.error('Error deleting hospital:', error);
        throw error;
    }
};

// Get nearest hospital based on coordinates
const getNearestHospital = async (latitude, longitude) => {
    try {
        console.log("Starting getNearestHospital with coordinates:", { latitude, longitude });
        
        // Get all hospitals
        const hospitals = await Hospital.findAll();
        console.log(`Found ${hospitals.length} hospitals in database`);
        
        if (!hospitals.length) {
            throw new Error('No hospitals found');
        }

        // Calculate distances to all hospitals
        console.log("Starting distance calculations for all hospitals...");
        const distances = await Promise.all(
            hospitals.map(async (hospital) => {
                try {
                    console.log(`Calculating distance for hospital ${hospital.id}:`, hospital.name);
                    const apiKey = "5b3ce3597851110001cf62485e1fb74e861a42d782c0f80f8eeea173";
                    const [hospitalLat, hospitalLong] = hospital.lat_lng.split(',').map(coord => parseFloat(coord.trim()));
                    
                    // Validate coordinates
                    if (isNaN(hospitalLat) || isNaN(hospitalLong) || isNaN(latitude) || isNaN(longitude)) {
                        console.error('Invalid coordinates:', { 
                            hospitalLat, 
                            hospitalLong, 
                            latitude, 
                            longitude,
                            hospitalId: hospital.id,
                            hospitalName: hospital.name
                        });
                        return { hospital, distance: Infinity };
                    }

                    const url = `https://api.openrouteservice.org/v2/directions/driving-car?api_key=${apiKey}&start=${longitude},${latitude}&end=${hospitalLong},${hospitalLat}`;
                    console.log(`Making API request for hospital ${hospital.id}:`, url);
                    
                    const response = await fetch(url);
                    if (!response.ok) {
                        const errorText = await response.text();
                        console.error(`API Error for hospital ${hospital.id}:`, errorText);
                        return { hospital, distance: Infinity };
                    }
                    
                    const data = await response.json();
                    if (!data.features || !data.features[0] || !data.features[0].properties) {
                        console.error('Invalid API response:', data);
                        return { hospital, distance: Infinity };
                    }
                    
                    const distance = data.features[0].properties.summary.distance;
                    console.log(`Distance to hospital ${hospital.id}:`, distance, 'meters');
                    
                    return {
                        hospital,
                        distance
                    };
                } catch (error) {
                    console.error(`Error calculating distance to hospital ${hospital.id}:`, error);
                    return { hospital, distance: Infinity };
                }
            })
        );

        console.log("All distances calculated:", distances.map(d => ({
            hospitalId: d.hospital.id,
            hospitalName: d.hospital.name,
            distance: d.distance
        })));

        // Sort by distance and get the nearest
        const nearestHospital = distances.reduce((nearest, current) => {
            return current.distance < nearest.distance ? current : nearest;
        });

        if (nearestHospital.distance === Infinity) {
            throw new Error('Could not calculate distances to any hospitals');
        }

        console.log("Selected nearest hospital:", {
            id: nearestHospital.hospital.id,
            name: nearestHospital.hospital.name,
            distance: nearestHospital.distance / 1000,
            coordinates: nearestHospital.hospital.lat_lng
        });

        return {
            hospital: nearestHospital.hospital,
            distance: nearestHospital.distance / 1000 // Convert to kilometers
        };
    } catch (error) {
        console.error('Error finding nearest hospital:', error);
        throw error;
    }
};

module.exports = {
    getHospitals,
    getHospitalById,
    createHospital,
    updateHospital,
    deleteHospital,
    getNearestHospital
};
