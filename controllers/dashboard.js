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

exports.getPatientDashboardStats = async (req, res) => {
    try {
        console.log(req.id);
        const stats = await dashboardService.getPatientDashboardStats(req.id);

        res.status(200).json({
            status: "success",
            data: stats
        });
    } catch (error) {
        console.error('Error in getPatientDashboardStats:', error);
        res.status(500).json({
            status: "error",
            message: "Failed to fetch patient dashboard statistics"
        });
    }
};

exports.getDriverDashboardStats = async (req, res) => {
    try {
        const stats = await dashboardService.getDriverDashboardStats(req.id);

        res.status(200).json({
            status: "success",
            data: stats
        });
    } catch (error) {
        console.error('Error in getDriverDashboardStats:', error);
        res.status(500).json({
            status: "error",
            message: "Failed to fetch driver dashboard statistics"
        });
    }
}


