const Outward = require("../Models/outward");

 
exports.getOutwards = async (req, res) => {
  try {
    const filter = {};
    if (req.query.colid)       filter.colid       = req.query.colid;
    if (req.query.outwardType) filter.outwardType = req.query.outwardType;
    if (req.query.gatePassNo)  filter.gatePassNo  = req.query.gatePassNo;

    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip  = (page - 1) * limit;

    const [outwards, total] = await Promise.all([
      Outward.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Outward.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      count: outwards.length,
      data: outwards,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

 
exports.getOutwardById = async (req, res) => {
  try {
    const outward = await Outward.findById(req.params.id);

    if (!outward) {
      return res.status(404).json({
        success: false,
        message: `No outward record found with id: ${req.params.id}`,
      });
    }

    res.status(200).json({ success: true, data: outward });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: `Invalid ID: ${req.params.id}`,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};
exports.createOutward = async (req, res) => {
  try {
    if (!req.body.sNo) {
      const type = req.body.outwardType;
      const colid = req.body.colid;
      const count = await Outward.countDocuments({ outwardType: type, colid: colid });
      req.body.sNo = count + 1;
    }

    const outward = await Outward.create(req.body);

    res.status(201).json({
      success: true,
      message: "Outward record created successfully",
      data: outward,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join(", ") });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};