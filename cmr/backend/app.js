const crmh1ctlrds = require('./controllers/crmh1ctlrag1.js');
const unifiedlandingpagectlrds = require('./controllers/unifiedlandingpagectlrds.js');
//  crmh1
app.get('/api/v2/searchusersds', crmh1ctlrds.searchusersds);


app.post('/api/v2/createleadds', crmh1ctlrds.createleadds);
app.get('/api/v2/getallleadsds', crmh1ctlrds.getallleadsds);
app.get('/api/v2/getleadbyidds/:id', crmh1ctlrds.getleadbyidds);
app.post('/api/v2/updateleadds', crmh1ctlrds.updateleadds); // Uses req.query.id
app.post('/api/v2/updatepipelinestage', crmh1ctlrds.updatepipelinestage); // Uses req.query.id
app.post('/api/v2/reassignleadds', crmh1ctlrds.reassignleadds); // Uses req.query.id
app.post('/api/v2/bulkassignleadsds', crmh1ctlrds.bulkassignleadsds);
app.get('/api/v2/gethotleadsds', crmh1ctlrds.gethotleadsds);
app.get('/api/v2/gettodayfollowupsds', crmh1ctlrds.gettodayfollowupsds);
app.get('/api/v2/getoverduefollowupsds', crmh1ctlrds.getoverduefollowupsds);
app.get('/api/v2/getleadanalyticsds', crmh1ctlrds.getleadanalyticsds);
app.get('/api/v2/checkduplicateds', crmh1ctlrds.checkduplicateds);
app.get('/api/v2/getcrmhdashboard', crmh1ctlrds.getCrmhDashboard);
app.get('/api/v2/seed-dashboard', crmh1ctlrds.seedDashboard);
app.get('/api/v2/getallsourcesds', crmh1ctlrds.getallsourcesds);
app.get('/api/v2/getallprogramcounselords', crmh1ctlrds.getallprogramcounselords);

// Unified Landing Pages & QR Codes & Education Qualifications
app.post('/api/v2/createunifiedlandingpageds', unifiedlandingpagectlrds.createunifiedlandingpageds);
app.get('/api/v2/getallunifiedlandingpagesds', unifiedlandingpagectlrds.getallunifiedlandingpagesds);
app.get('/api/v2/getunifiedlandingpagebyidds/:id', unifiedlandingpagectlrds.getunifiedlandingpagebyidds);
app.get('/api/v2/getunifiedlandingpagebyslugds/:slug', unifiedlandingpagectlrds.getunifiedlandingpagebyslugds);
app.post('/api/v2/updateunifiedlandingpageds', unifiedlandingpagectlrds.updateunifiedlandingpageds);
app.get('/api/v2/deleteunifiedlandingpageds/:id', unifiedlandingpagectlrds.deleteunifiedlandingpageds);
app.post('/api/v2/addunifiedqrcodeds', unifiedlandingpagectlrds.addunifiedqrcodeds);
app.get('/api/v2/deleteunifiedqrcodeds', unifiedlandingpagectlrds.deleteunifiedqrcodeds);
app.post('/api/v2/createeducationqualificationds', unifiedlandingpagectlrds.createeducationqualificationds);
app.get('/api/v2/getalleducationqualificationsds', unifiedlandingpagectlrds.getalleducationqualificationsds);
app.get('/api/v2/deleteeducationqualificationds/:id', unifiedlandingpagectlrds.deleteeducationqualificationds);
app.post('/api/v2/createeducationqualificationds', unifiedlandingpagectlrds.createeducationqualificationds);
// Route to fetch all qualifications
app.get('/api/v2/getalleducationqualificationsds', unifiedlandingpagectlrds.getalleducationqualificationsds);
// Route to delete a qualification by its ID
app.get('/api/v2/deleteeducationqualificationds/:id', unifiedlandingpagectlrds.deleteeducationqualificationds);