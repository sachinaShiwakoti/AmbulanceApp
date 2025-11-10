const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const http = require('http');
const { Server } = require('socket.io');

// Models and Database
const sequelize = require('./utils/database');
const errorHandler = require('./middleware/errorHandler');
const multer = require('multer');
const path = require('path');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const ambulanceRoutes = require('./routes/ambulance');
const tripRoutes = require('./routes/trip');
const hospitalRoutes = require('./routes/hospital');
const dashboardRoutes = require('./routes/dashboard');
const familyRoutes = require('./routes/family');
const patientRoutes = require('./routes/patient');
const driverRoutes = require('./routes/driver');
const reportRoutes = require('./routes/report');

// Import models from db object
const db = require('./models');
const User = db.User;
const Ambulance = db.Ambulance;
const AmbulanceRequest = db.AmbulanceRequest;
const Hospital = db.Hospital;
const Driver = db.Driver;
const Patient = db.Patient;
const HospitalStaff = db.HospitalStaff;
const Trip = db.Trip;

const { where, Op } = require('sequelize');
const ambulanceService = require('./services/ambulanceService');
const tripService = require('./services/tripService');
const userService = require('./services/userService');

// Socket setup
const { setupSocketHandlers } = require('./socket/socketHandler');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// CORS configuration
const cors = require('cors');
const allowedOrigins = ['http://localhost:5174', 'http://localhost:5173'];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Requested-With',
        'Accept',
        'Origin',
        'Access-Control-Request-Method',
        'Access-Control-Request-Headers'
    ],
    exposedHeaders: ['Content-Range', 'X-Content-Range']
}));

// Initialize Socket.io
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Setup socket handlers
setupSocketHandlers(io);

app.use(express.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(cookieParser());

const fileStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const documentType = req.body.documentType || 'documents';
        const location = documentType;
        const dirPath = path.join(__dirname, 'uploads', location);

        const fs = require('fs');
        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
        }
        cb(null, dirPath);
    },
    filename: (req, file, cb) => {
        const sanitizedFilename = new Date().toISOString().replace(/:/g, '-') + '-' + file.originalname;
        cb(null, sanitizedFilename);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedMimes = ['image/png', 'image/jpg', 'image/jpeg', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(null, false);
    }
};

// Ensure uploads directory exists
const fs = require('fs');
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

app.use('/uploads', express.static('uploads'));

app.use(errorHandler);
app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/ambulances', ambulanceRoutes);
app.use('/trips', tripRoutes);
app.use('/hospitals', hospitalRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/family', familyRoutes);
app.use('/patient', patientRoutes);
app.use('/driver', driverRoutes);
app.use('/reports', reportRoutes);

sequelize.sync({ alter: true })
    .then(() => {
        server.listen(8000, () => {
            console.log('Server is running on port 8000');
        });
    })
    .catch(err => console.log(err));
