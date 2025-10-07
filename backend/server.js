const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { connectDB, admin } = require('./config/db'); // Destructure admin
const path = require('path');
const open = require('open'); // Import the open module

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Serve static files from the frontend folder
app.use(express.static(path.join(__dirname, '../frontend')));

// Initialize database connection first
connectDB()
    .then(() => {
        console.log('Database connections established, setting up routes...');

        // Now require controllers after initialization
        const userController = require('./controllers/userController');
        const paymentController = require('./controllers/paymentController');
        const dashboardController = require('./controllers/dashboardController');
        const operationsController = require('./controllers/operationsController');

        // Set up routes
        app.post('/api/signup', userController.signup);
        app.post('/api/login', userController.login);
        app.post('/api/qualify-leads', userController.qualifyLeads);

        app.post('/api/payment', paymentController.makePayment);
        app.post('/api/process-pending', paymentController.processPending);

        app.get('/api/rfm', dashboardController.getRFM);
        app.get('/api/clv', dashboardController.getCLV);
        app.get('/api/nps', dashboardController.getNPS);
        app.get('/api/recent-metrics/:userId', dashboardController.getRecentMetrics);

        app.get('/api/inventory', operationsController.trackInventory);
        app.get('/api/channel-performance', operationsController.getChannelPerformance);

        const PORT = process.env.PORT || 3000;
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            // Use open.default for newer versions
            open.default(`http://localhost:${PORT}/auth.html`);
        });
    })
    .catch((err) => {
        console.error('Failed to start server due to database error:', err);
        process.exit(1);
    });