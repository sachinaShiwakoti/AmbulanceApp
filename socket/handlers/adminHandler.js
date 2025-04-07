const { Op } = require('sequelize');
const userService = require('../../services/userService');
const socketService = require('../services/socketService');
const { User, Ambulance } = require('../../models');

const handleAdminDashboardConnect = async (socket) => {
    try {
        socketService.addAdminSocket(socket.id);
        console.log(`Admin connected: ${socket.id}`);
        console.log("Current admin sockets:", socketService.getAdminSockets());
        
        // Fetch all driver details for initial state
        const drivers = await User.findAll({ 
            where: { role: 'driver' },
            include: [{
                model: Ambulance,
                as: 'assignedAmbulance',
                attributes: ['vehicle_number', 'availability_status']
            }]
        });
        
        // Update ambulanceLocations with driver details
        for (const driver of drivers) {
            const ambulance = driver.assignedAmbulance;
            const location = socketService.getAmbulanceLocation(driver.id);
            
            if (location) {
                socketService.updateAmbulanceLocation(driver.id, {
                    ...location,
                    driver_name: driver.name,
                    vehicle_number: ambulance?.vehicle_number || 'N/A',
                    availability_status: ambulance?.availability_status || 'Unknown'
                });
            }
        }
        
        // Send current locations immediately when admin connects
        socket.emit("ambulance_locations", socketService.getAmbulanceLocations());
    } catch (error) {
        console.error("Error fetching driver details for admin:", error);
    }
};

const startAdminLocationUpdates = (io) => {
    // Update admin dashboard every 15 seconds
    setInterval(async () => {
        console.log("Sending periodic location update to admins");
        
        try {
            // Update driver details before sending
            const drivers = await User.findAll({ 
                where: { role: 'driver' },
                include: [{
                    model: Ambulance,
                    as: 'assignedAmbulance',
                    attributes: ['vehicle_number', 'availability_status']
                }]
            });
            
            // Create a new map for current locations
            const currentLocations = new Map();
            
            // Update locations with all driver details
            for (const driver of drivers) {
                const ambulance = driver.assignedAmbulance;
                const location = socketService.getAmbulanceLocation(driver.id);
                
                if (location) {
                    currentLocations.set(driver.id, {
                        ...location,
                        driver_name: driver.name,
                        vehicle_number: ambulance?.vehicle_number || 'N/A',
                        availability_status: ambulance?.availability_status || 'Unknown',
                        timestamp: location.timestamp || new Date().toISOString()
                    });
                }
            }
            
            // Convert Map to Object for socket emission
            const locationsObject = Object.fromEntries(currentLocations);
            
            console.log("Current ambulance locations:", locationsObject);
            console.log("Active admin sockets:", socketService.getAdminSockets());
            
            // Send to all admin sockets
            socketService.getAdminSockets().forEach((adminSocket) => {
                console.log("Sending periodic update to admin:", adminSocket);
                io.to(adminSocket).emit("ambulance_locations", locationsObject);
            });
        } catch (error) {
            console.error("Error updating driver details for periodic update:", error);
        }
    }, 15000);
};

module.exports = {
    handleAdminDashboardConnect,
    startAdminLocationUpdates
}; 