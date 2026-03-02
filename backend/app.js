const inwardCtrl = require('./controllers/inwardCtrl');
const outwardCtrl = require('./controllers/outwardCtrl');
// Inward Entry routes
app.post('/api/v2/inward-entry', inwardCtrl.createInwardEntry);
app.get('/api/v2/inward-entry', inwardCtrl.getInwardEntries);
// Outward Entry routes

app.post('/api/v2/outward-entry', outwardCtrl.createOutward);
app.get('/api/v2/outward-entry', outwardCtrl.getOutwards);