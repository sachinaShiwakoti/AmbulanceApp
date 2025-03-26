const dashboardService = require('../services/dashboardService');

exports.getAdminDashboardStats = async (req, res) => {
    try {
        const stats = await dashboardService.getAdminDashboardStats();
        
        res.status(200).json({
            status: "success",
            data: stats
        });
    } catch (error) {
        console.error('Error in getAdminDashboardStats:', error);
        res.status(500).json({
            status: "error",
            message: "Failed to fetch dashboard statistics"
        });
    }
}; 