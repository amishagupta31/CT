const InwardEntry = require('../Models/Inward');

 
exports.createInwardEntry = async (req, res) => {
  try {
    const newEntry = new InwardEntry(req.body);
    const savedEntry = await newEntry.save();
    res.status(201).json({
      success: true,
      data: savedEntry,
      message: 'Inward entry created successfully'
    });
  } catch (error) {
    console.error('Error creating inward entry:', error);
     
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
   
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Duplicate Entry: Combination of colid and S.No already exists' });
    }
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

 
exports.getInwardEntries = async (req, res) => {
  try {
    const filter = {};
    if (req.query.colid) filter.colid = req.query.colid;
    
    const entries = await InwardEntry.find(filter).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: entries.length,
      data: entries
    });
  } catch (error) {
    console.error('Error fetching inward entries:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};
