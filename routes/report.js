const express = require('express');
const tripService = require('../services/tripService');
const router = express.Router();

router.get('/heatmap', async (req, res, next) => {
    try {
        // get all the trips from the database
        const trips = await tripService.getAllTrips();
        
        // Initialize heatmap data array
        const heatmapData = [];

        // Process each trip for heatmap
        trips.forEach(trip => {
            // Add start location to heatmap with weight based on frequency
            if (trip.start_lat && trip.start_long) {
                heatmapData.push({
                    lat: trip.start_lat,
                    lng: trip.start_long,
                    count: 1 // You can adjust weight based on your requirements
                });
            }

            // Add end location to heatmap
            if (trip.end_lat && trip.end_long) {
                heatmapData.push({
                    lat: trip.end_lat,
                    lng: trip.end_long,
                    count: 1
                });
            }
        });

        // Group locations by coordinates to sum up the counts
        const groupedData = heatmapData.reduce((acc, point) => {
            const key = `${point.lat},${point.lng}`;
            if (!acc[key]) {
                acc[key] = {
                    lat: point.lat,
                    lng: point.lng,
                    count: 0
                };
            }
            acc[key].count += point.count;
            return acc;
        }, {});

        // Convert grouped data back to array format for leaflet.heat
        const finalHeatmapData = Object.values(groupedData).map(point => [
            point.lat,
            point.lng,
            point.count
        ]);

        // Return the processed heatmap data
        res.status(200).json({
            success: true,
            data: finalHeatmapData,
            metadata: {
                total_points: finalHeatmapData.length,
                total_trips: trips.length,
                date_generated: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Error generating heatmap data:', error);
        next(error);
    }
});

// Get trip density by area
router.get('/density', async (req, res, next) => {
    try {
        const trips = await tripService.getAllTrips();
        
        // Define grid size for density calculation (in degrees)
        const gridSize = 0.01; // Approximately 1km at the equator
        
        const densityMap = {};
        
        trips.forEach(trip => {
            if (trip.start_lat && trip.start_long) {
                // Calculate grid cell for start location
                const gridKey = `${Math.floor(trip.start_lat/gridSize)},${Math.floor(trip.start_long/gridSize)}`;
                densityMap[gridKey] = (densityMap[gridKey] || 0) + 1;
            }
            
            if (trip.end_lat && trip.end_long) {
                // Calculate grid cell for end location
                const gridKey = `${Math.floor(trip.end_lat/gridSize)},${Math.floor(trip.end_long/gridSize)}`;
                densityMap[gridKey] = (densityMap[gridKey] || 0) + 1;
            }
        });

        // Convert density map to array of areas with their trip counts
        const densityData = Object.entries(densityMap).map(([key, count]) => {
            const [latGrid, lngGrid] = key.split(',').map(Number);
            return {
                bounds: {
                    north: (latGrid + 1) * gridSize,
                    south: latGrid * gridSize,
                    east: (lngGrid + 1) * gridSize,
                    west: lngGrid * gridSize
                },
                count,
                center: {
                    lat: (latGrid + 0.5) * gridSize,
                    lng: (lngGrid + 0.5) * gridSize
                }
            };
        });

        res.status(200).json({
            success: true,
            data: densityData,
            metadata: {
                gridSize,
                total_areas: densityData.length,
                total_trips: trips.length,
                date_generated: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Error generating density map:', error);
        next(error);
    }
});

module.exports = router;
