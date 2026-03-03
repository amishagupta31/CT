const crmh1 = require('../Models/crmh1.js');
const categoryds = require('../Models/categoryag1.js');
const leadactivityds = require('../Models/leadactivityag1.js');
const dripcampaignds = require('../Models/dripcampaignag1.js');
const user = require('../Models/user.js');
const sourceds = require('../Models/sourceds.js');
const ProgramCounselords = require('../Models/ProgramCounselords.js');
const unifiedlandingpageds = require('../Models/unifiedlandingpageag.js');
const XLSX = require('xlsx');

const PAGE_SIZE = 5;

// Helper functions remain the same
const calculateLeadScore = (lead) => {
  let score = 0;
  if (lead.phone) score += 5;
  if (lead.email) score += 5;
  if (lead.course_interested) score += 10;
  if (lead.brochure_downloaded === 'Yes') score += 10;
  if (lead.fee_details_requested === 'Yes') score += 5;
  if (lead.counselling_session_booked === 'Yes') score += 20;
  if (lead.scholarship_interest === 'Yes') score += 10;
  if (lead.campus_visit_completed === 'Yes') score += 15;
  return score;
};

const getLeadTemperature = (score) => {
  if (score >= 40) return 'Hot';
  if (score >= 20) return 'Warm';
  return 'Cold';
};

const autoAssignCounsellor = async (category, colid) => {
  try {
    const categoryDoc = await categoryds.findOne({
      category_name: category,
      colid: Number(colid),
      is_active: 'Yes'
    });

    if (!categoryDoc) {
      throw new Error('Category not found or inactive');
    }

    const activeCounsellors = categoryDoc.counsellors.filter(c => c.is_active === 'Yes');

    if (activeCounsellors.length === 0) {
      throw new Error('No active counsellors available for this category');
    }

    const randomIndex = Math.floor(Math.random() * activeCounsellors.length);
    return activeCounsellors[randomIndex].counsellor_email;
  } catch (err) {
    throw err;
  }
};

const enrollInDripCampaign = async (lead) => {
  try {
    const campaign = await dripcampaignds.findOne({
      colid: Number(lead.colid),
      campaign_type: 'welcome',
      is_active: 'Yes',
      $or: [
        { target_category: lead.category },
        { target_category: 'All' }
      ]
    });

    if (campaign) {
      lead.enrolled_drip_campaign = campaign._id.toString();
      lead.drip_campaign_status = 'Active';
    }
  } catch (err) {
    // console.error('Error enrolling in drip campaign:', err);
  }
};

// Create lead
exports.createleadag = async (req, res) => {
  try {
    req.body.colid = Number(req.body.colid);

    if (req.body.category && !req.body.assignedto) {
      try {
        req.body.assignedto = await autoAssignCounsellor(req.body.category, req.body.colid);
        req.body.assigned_date = new Date();
      } catch (assignErr) {
        // Category not found or no active counsellors â€” proceed without assignment
        console.warn('Auto-assign skipped:', assignErr.message);
      }
    }

    const initialScore = calculateLeadScore(req.body);
    req.body.lead_score = initialScore;
    req.body.lead_temperature = getLeadTemperature(initialScore);

    const lead = await crmh1.create(req.body);

    await enrollInDripCampaign(lead);
    await lead.save();

    await leadactivityds.create({
      lead_id: lead._id,
      colid: lead.colid,
      activity_type: 'note',
      performed_by: lead.user,
      notes: `Lead created from ${req.body.source}. Auto-assigned to ${lead.assignedto || 'Unassigned'}`,
      activity_date: new Date()
    });

    res.status(201).json({ success: true, data: lead });
  } catch (err) {
    console.error('Error in createleadds:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// Check for duplicate lead
exports.checkduplicateag = async (req, res) => {
  try {
    const { colid, phone, email } = req.query;

    if (!colid) {
      return res.status(400).json({ success: false, message: 'Colid is required' });
    }

    let query = {
      colid: Number(colid),
      $or: []
    };

    if (phone) query.$or.push({ phone: phone });
    if (email) query.$or.push({ email: email });

    if (query.$or.length === 0) {
      return res.status(200).json({ exists: false });
    }

    const lead = await crmh1.findOne(query);

    if (lead) {
      return res.status(200).json({
        exists: true,
        lead: {
          name: lead.name,
          assignedto: lead.assignedto,
          phone: lead.phone,
          email: lead.email,
          _id: lead._id
        }
      });
    }

    res.status(200).json({ exists: false });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Get all leads (USER-BASED ACCESS) â€” paginated (page size: 5)
// Query params: colid, user, pipeline_stage, lead_temperature, source, search, page (default: 1)
exports.getallleadsag = async (req, res) => {
  try {
    const { colid, user, pipeline_stage, lead_temperature, source, search } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const skip = (page - 1) * PAGE_SIZE;

    let query = {
      colid: Number(colid),
      $or: [
        { user: user },
        { assignedto: user },
        { assignedto: null },
        { assignedto: "" }
      ]
    };

    if (pipeline_stage && pipeline_stage !== 'All') {
      query.pipeline_stage = pipeline_stage;
    }

    if (lead_temperature && lead_temperature !== 'All') {
      query.lead_temperature = lead_temperature;
    }

    if (source) {
      query.source = source;
    }

    if (search) {
      query.$and = [
        {
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } },
            { category: { $regex: search, $options: 'i' } }
          ]
        }
      ];
      delete query.$or;
    }

    const totalCount = await crmh1.countDocuments(query);
    const totalPages = Math.ceil(totalCount / PAGE_SIZE);

    const leads = await crmh1.find(query)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(PAGE_SIZE);

    res.status(200).json({
      success: true,
      data: leads,
      count: leads.length,
      pagination: {
        totalCount,
        totalPages,
        currentPage: page,
        pageSize: PAGE_SIZE,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Get lead by ID
exports.getleadbyidag = async (req, res) => {
  try {
    const { id } = req.params;

    const lead = await crmh1.findById(id);

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    const activities = await leadactivityds.find({ lead_id: id }).sort({ activity_date: -1 });

    res.status(200).json({
      success: true,
      data: {
        lead,
        activities
      }
    });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Update lead
exports.updateleadag = async (req, res) => {
  try {
    const { id } = req.query;

    if (req.body.colid) {
      req.body.colid = Number(req.body.colid);
    }

    const lead = await crmh1.findById(id);

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    if (req.body.pipeline_stage) {
      switch (req.body.pipeline_stage) {
        case 'Counselling Scheduled':
          req.body.counselling_session_booked = 'Yes';
          break;
        case 'Campus Visited':
          req.body.campus_visit_completed = 'Yes';
          req.body.counselling_session_booked = 'Yes';
          break;
        case 'Application Sent':
          req.body.campus_visit_completed = 'Yes';
          req.body.counselling_session_booked = 'Yes';
          req.body.brochure_downloaded = 'Yes';
          req.body.fee_details_requested = 'Yes';
          break;
        case 'Application Submitted':
        case 'Fee Paid':
        case 'Admitted':
          req.body.campus_visit_completed = 'Yes';
          req.body.counselling_session_booked = 'Yes';
          req.body.brochure_downloaded = 'Yes';
          req.body.fee_details_requested = 'Yes';
          break;
      }
    }

    const updatedLead = { ...lead.toObject(), ...req.body };
    const newScore = calculateLeadScore(updatedLead);
    req.body.lead_score = newScore;
    req.body.lead_temperature = getLeadTemperature(newScore);

    const updated = await crmh1.findByIdAndUpdate(id, req.body, { new: true });

    if (req.body.pipeline_stage && req.body.pipeline_stage !== lead.pipeline_stage) {
      await leadactivityds.create({
        lead_id: id,
        colid: lead.colid,
        activity_type: 'note',
        performed_by: req.body.updated_by || lead.user,
        notes: `Pipeline stage changed from ${lead.pipeline_stage} to ${req.body.pipeline_stage}`,
        activity_date: new Date()
      });
    }

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    // console.error('Error in updateleadds:', err);
  }
};

// Update pipeline stage
exports.updatepipelinestage = async (req, res) => {
  try {
    const { id } = req.query;
    const { pipeline_stage, performed_by, notes } = req.body;

    const lead = await crmh1.findByIdAndUpdate(
      id,
      { pipeline_stage },
      { new: true }
    );

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    await leadactivityds.create({
      lead_id: id,
      colid: lead.colid,
      activity_type: 'note',
      performed_by: performed_by || lead.user,
      notes: notes || `Moved to ${pipeline_stage}`,
      activity_date: new Date()
    });

    res.status(200).json({ success: true, data: lead });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Reassign lead
exports.reassignleadag = async (req, res) => {
  try {
    const { id } = req.query;
    const { new_counsellor_email, performed_by, reason } = req.body;

    const lead = await crmh1.findById(id);

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    const oldCounsellor = lead.assignedto;
    lead.assignedto = new_counsellor_email;
    lead.assigned_date = new Date();
    lead.reassignment_count += 1;
    await lead.save();

    await leadactivityds.create({
      lead_id: id,
      colid: lead.colid,
      activity_type: 'note',
      performed_by: performed_by || lead.user,
      notes: `Lead reassigned from ${oldCounsellor} to ${new_counsellor_email}. Reason: ${reason || 'Not specified'}`,
      activity_date: new Date()
    });

    res.status(200).json({ success: true, data: lead });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Bulk assign leads
exports.bulkassignleadsag = async (req, res) => {
  try {
    const { lead_ids, counsellor_email, performed_by } = req.body;

    const results = [];

    for (const id of lead_ids) {
      try {
        const lead = await crmh1.findById(id);

        if (lead) {
          lead.assignedto = counsellor_email;
          lead.assigned_date = new Date();
          lead.reassignment_count += 1;
          await lead.save();

          await leadactivityds.create({
            lead_id: id,
            colid: lead.colid,
            activity_type: 'note',
            performed_by: performed_by,
            notes: `Bulk assigned to ${counsellor_email}`,
            activity_date: new Date()
          });

          results.push({ id, success: true });
        }
      } catch (err) {
        results.push({ id, success: false, error: err.message });
      }
    }

    res.status(200).json({ success: true, data: results });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Get hot leads (USER-BASED ACCESS) â€” paginated (page size: 5)
// Query params: colid, user, page (default: 1)
exports.gethotleadsag = async (req, res) => {
  try {
    const { colid, user } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const skip = (page - 1) * PAGE_SIZE;

    let query = {
      colid: Number(colid),
      lead_temperature: 'Hot',
      $or: [
        { user: user },
        { assignedto: user }
      ]
    };

    const totalCount = await crmh1.countDocuments(query);
    const totalPages = Math.ceil(totalCount / PAGE_SIZE);

    const leads = await crmh1.find(query)
      .sort({ lead_score: -1 })
      .skip(skip)
      .limit(PAGE_SIZE);

    res.status(200).json({
      success: true,
      data: leads,
      count: leads.length,
      pagination: {
        totalCount,
        totalPages,
        currentPage: page,
        pageSize: PAGE_SIZE,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Get today's follow-ups (USER-BASED ACCESS) â€” paginated (page size: 5)
// Query params: colid, user, page (default: 1)
exports.gettodayfollowupsag = async (req, res) => {
  try {
    const { colid, user } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const skip = (page - 1) * PAGE_SIZE;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let query = {
      colid: Number(colid),
      next_followup_date: {
        $gte: today,
        $lt: tomorrow
      },
      $or: [
        { user: user },
        { assignedto: user }
      ]
    };

    const totalCount = await crmh1.countDocuments(query);
    const totalPages = Math.ceil(totalCount / PAGE_SIZE);

    const leads = await crmh1.find(query)
      .sort({ next_followup_date: 1 })
      .skip(skip)
      .limit(PAGE_SIZE);

    res.status(200).json({
      success: true,
      data: leads,
      count: leads.length,
      pagination: {
        totalCount,
        totalPages,
        currentPage: page,
        pageSize: PAGE_SIZE,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Get overdue follow-ups (USER-BASED ACCESS) â€” paginated (page size: 5)
// Query params: colid, user, page (default: 1)
exports.getoverduefollowupsag = async (req, res) => {
  try {
    const { colid, user } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const skip = (page - 1) * PAGE_SIZE;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let query = {
      colid: Number(colid),
      next_followup_date: { $lt: today },
      leadstatus: 'Active',
      $or: [
        { user: user },
        { assignedto: user }
      ]
    };

    const totalCount = await crmh1.countDocuments(query);
    const totalPages = Math.ceil(totalCount / PAGE_SIZE);

    const leads = await crmh1.find(query)
      .sort({ next_followup_date: 1 })
      .skip(skip)
      .limit(PAGE_SIZE);

    res.status(200).json({
      success: true,
      data: leads,
      count: leads.length,
      pagination: {
        totalCount,
        totalPages,
        currentPage: page,
        pageSize: PAGE_SIZE,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Get lead analytics (USER-BASED ACCESS)
exports.getleadanalyticsag = async (req, res) => {
  try {
    const { colid, user } = req.query;

    let matchQuery = {
      colid: Number(colid),
      $or: [
        { user: user },
        { assignedto: user }
      ]
    };

    const totalLeads = await crmh1.countDocuments(matchQuery);
    const hotLeads = await crmh1.countDocuments({ ...matchQuery, lead_temperature: 'Hot' });
    const warmLeads = await crmh1.countDocuments({ ...matchQuery, lead_temperature: 'Warm' });
    const coldLeads = await crmh1.countDocuments({ ...matchQuery, lead_temperature: 'Cold' });

    const byStage = await crmh1.aggregate([
      { $match: matchQuery },
      { $group: { _id: '$pipeline_stage', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const bySource = await crmh1.aggregate([
      { $match: matchQuery },
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const byCategory = await crmh1.aggregate([
      { $match: matchQuery },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const byLocation = await crmh1.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: {
            city: '$city',
            state: '$state'
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      {
        $project: {
          _id: 0,
          city: '$_id.city',
          state: '$_id.state',
          count: 1
        }
      }
    ]);

    const convertedLeads = await crmh1.countDocuments({ ...matchQuery, leadstatus: 'Converted' });
    const conversionRate = totalLeads > 0 ? ((convertedLeads / totalLeads) * 100).toFixed(2) : 0;

    res.status(200).json({
      success: true,
      data: {
        totalLeads,
        hotLeads,
        warmLeads,
        coldLeads,
        convertedLeads,
        conversionRate: `${conversionRate}%`,
        byStage,
        bySource,
        byCategory,
        byLocation
      }
    });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Delete lead (Admin only)
exports.deleteleadag = async (req, res) => {
  try {
    const { id } = req.params;
    const { user } = req.query;

    const lead = await crmh1.findById(id);

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    if (lead.user !== user) {
      return res.status(403).json({ success: false, message: 'Unauthorized. Only the admin can delete leads.' });
    }

    await leadactivityds.deleteMany({ lead_id: id });
    await crmh1.findByIdAndDelete(id);

    res.status(200).json({ success: true, message: 'Lead and associated activities deleted successfully' });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// Search users by name or email
exports.searchusersag = async (req, res) => {
  try {
    const { query, colid } = req.query;

    if (!query) {
      return res.status(400).json({ success: false, message: 'Query parameter is required' });
    }

    const searchRegex = new RegExp(query, 'i');

    const users = await user.find({
      colid: Number(colid),
      $or: [
        { name: searchRegex },
        { email: searchRegex }
      ]
    }).select('name email _id').limit(10);

    res.status(200).json({ success: true, data: users });
  } catch (err) {
    // res.status(500).json({ success: false, message: err.message });
  }
};

// â”€â”€â”€ CRMH Dashboard â€” paginated lists (page size: 5) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Query params: colid, user, page (default: 1)
exports.getCrmhDashboard = async (req, res) => {
  try {
    const { colid, user: userEmail, role } = req.query;

    if (!colid) {
      return res.status(400).json({ success: false, message: 'colid is required' });
    }

    const numColid = Number(colid);
    const baseQuery = { colid: numColid };
    if (role && role !== 'Admin') {
      baseQuery.$or = [
        { user: userEmail },
        { assignedto: userEmail }
      ];
    }
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const skip = (page - 1) * PAGE_SIZE;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const startOfYear = new Date(today.getFullYear(), 0, 1);
    const oneDayAgo = new Date(today); oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    const threeDaysAgo = new Date(today); threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    const sevenDaysAgo = new Date(today); sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Counts (unpaginated â€” always full totals)
    const totalLeads = await crmh1.countDocuments(baseQuery);
    const totalLeadsToday = await crmh1.countDocuments({ ...baseQuery, createdAt: { $gte: today } });
    const totalLeadsMonth = await crmh1.countDocuments({ ...baseQuery, createdAt: { $gte: startOfMonth } });
    const totalLeadsYear = await crmh1.countDocuments({ ...baseQuery, createdAt: { $gte: startOfYear } });
    const timeBasedLeads = { today: totalLeadsToday, month: totalLeadsMonth, year: totalLeadsYear };

    const applicationsSubmittedCount = await crmh1.countDocuments({ ...baseQuery, pipeline_stage: { $in: ['Application Submitted', 'Fee Paid', 'Admitted'] } });
    const confirmedAdmissionsCount = await crmh1.countDocuments({ ...baseQuery, pipeline_stage: 'Admitted' }); 
    const closeLeadCount = await crmh1.countDocuments({ ...baseQuery, leadstatus: { $in: ['Converted', 'Lost'] } });

    const notContacted24hCount = await crmh1.countDocuments({ ...baseQuery, $or: [{ followupdate: { $lt: oneDayAgo } }, { followupdate: null, createdAt: { $lt: oneDayAgo } }] });
    const pending3DaysCount = await crmh1.countDocuments({ ...baseQuery, $or: [{ followupdate: { $lt: threeDaysAgo } }, { followupdate: null, createdAt: { $lt: threeDaysAgo } }] });
    const hotPendingCount = await crmh1.countDocuments({ ...baseQuery, lead_temperature: 'Hot', next_followup_date: { $lt: today } });
    const inactive7DaysCount = await crmh1.countDocuments({ ...baseQuery, updatedAt: { $lt: sevenDaysAgo } });

    const followUpAging = {
      notContacted24h: notContacted24hCount,
      pending3Days: pending3DaysCount,
      hotPending: hotPendingCount,
      inactive7Days: inactive7DaysCount,
    };

    const hotLeads = await crmh1.countDocuments({ ...baseQuery, lead_temperature: 'Hot' });
    const warmLeads = await crmh1.countDocuments({ ...baseQuery, lead_temperature: 'Warm' });
    const coldLeads = await crmh1.countDocuments({ ...baseQuery, lead_temperature: 'Cold' });
    const campusVisitCompletedCount = await crmh1.countDocuments({ ...baseQuery, campus_visit_completed: 'Yes' });

    // Pipeline stage breakdown (aggregate â€” no pagination needed)
    const pipelineStageBreakdown = await crmh1.aggregate([
      { $match: baseQuery },
      { $group: { _id: '$pipeline_stage', count: { $sum: 1 }, lastChanged: { $max: '$updatedAt' } } },
      { $sort: { count: -1 } }
    ]);

    const sourcePerformance = await crmh1.aggregate([
      { $match: baseQuery },
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const courseWiseAdmissions = await crmh1.aggregate([
      { $match: baseQuery },
      { $group: { _id: '$course_interested', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // â”€â”€ Dynamic: Active lead sources from sourceds collection â”€â”€
    const activeSources = await sourceds.find({ colid: numColid, is_active: 'Yes' })
      .select('source_name source_type description')
      .lean();

    // Enrich sourcePerformance with type info from sourceds
    const sourceMap = {};
    activeSources.forEach(s => { sourceMap[s.source_name] = s.source_type; });
    const enrichedSourcePerformance = sourcePerformance.map(s => ({
      ...s,
      source_type: sourceMap[s._id] || 'Other',
      isRegistered: !!sourceMap[s._id]
    }));

    // â”€â”€ Dynamic: Program & Course data from ProgramCounselords â”€â”€
    const activePrograms = await ProgramCounselords.find({ colid: numColid, is_active: 'Yes' })
      .select('course_name course_code category counsellor_name counsellor_email total_seats program_type fee_structure')
      .lean();

    // Cross-reference leads per program with seat data
    const programPerformance = activePrograms.map(prog => {
      const leadsForCourse = courseWiseAdmissions.find(c => c._id === prog.course_name);
      const leadsCount = leadsForCourse ? leadsForCourse.count : 0;
      const seatUtilization = prog.total_seats > 0 ? ((leadsCount / prog.total_seats) * 100).toFixed(1) : 0;
      return {
        course_name: prog.course_name,
        course_code: prog.course_code,
        category: prog.category,
        counsellor_name: prog.counsellor_name || 'Unassigned',
        counsellor_email: prog.counsellor_email || '',
        total_seats: prog.total_seats || 0,
        leads_count: leadsCount,
        seat_utilization: Number(seatUtilization),
        program_type: prog.program_type || '',
        total_fee: prog.fee_structure?.total_fee || 0,
      };
    }).sort((a, b) => b.leads_count - a.leads_count);

    // Counsellor-wise performance (from leads data)
    const counsellorPerformance = await crmh1.aggregate([
      { $match: baseQuery },
      { $group: { _id: '$assignedto', leadsCount: { $sum: 1 }, hotLeads: { $sum: { $cond: [{ $eq: ['$lead_temperature', 'Hot'] }, 1, 0] } }, conversions: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } } } },
      { $sort: { leadsCount: -1 } }
    ]);

    // â”€â”€ Dynamic: Landing page stats from unifiedlandingpageds â”€â”€
    const landingPages = await unifiedlandingpageds.find({ colid: numColid })
      .select('page_name page_slug visit_count conversion_count category created_at')
      .lean();
    const totalPageVisits = landingPages.reduce((sum, p) => sum + (p.visit_count || 0), 0);
    const totalPageConversions = landingPages.reduce((sum, p) => sum + (p.conversion_count || 0), 0);
    const landingPageStats = {
      total: landingPages.length,
      totalVisits: totalPageVisits,
      totalConversions: totalPageConversions,
      conversionRate: totalPageVisits > 0 ? ((totalPageConversions / totalPageVisits) * 100).toFixed(1) : '0',
      pages: landingPages.map(p => ({
        page_name: p.page_name,
        page_slug: p.page_slug,
        visit_count: p.visit_count || 0,
        conversion_count: p.conversion_count || 0,
        category: p.category || '',
        conversion_rate: (p.visit_count || 0) > 0 ? (((p.conversion_count || 0) / p.visit_count) * 100).toFixed(1) : '0'
      }))
    };

    // Leads grouped by colid
    const leadsByColid = await crmh1.aggregate([
      { $group: { _id: '$colid', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // â”€â”€ Total Fees Collected â”€â”€
    const feePaidLeads = await crmh1.find({ ...baseQuery, pipeline_stage: { $in: ['Fee Paid', 'Admitted'] } }).select('course_interested amount').lean();
    // Build a fee lookup from programs
    const feeMap = {};
    activePrograms.forEach(p => { feeMap[p.course_name] = p.fee_structure?.total_fee || 0; });
    let totalFeesCollected = 0;
    feePaidLeads.forEach(l => {
      if (l.amount && l.amount > 0) { totalFeesCollected += l.amount; }
      else if (l.course_interested && feeMap[l.course_interested]) { totalFeesCollected += feeMap[l.course_interested]; }
    });

    // â”€â”€ Funnel Data (strict ordered stages) â”€â”€
    const funnelStageMap = {
      'New Lead': 'New Lead', 'Contact Attempted': 'Contacted', 'Contacted': 'Contacted',
      'Phone Conversation': 'Contacted', 'WhatsApp Conversation': 'Contacted',
      'Interested': 'Interested', 'Qualified': 'Interested', 'Counselling Scheduled': 'Interested',
      'Campus Visited': 'Interested', 'Follow Up': 'Interested', 'General Enquiry': 'Interested',
      'Call Reschedule': 'Interested', 'Prospect': 'Interested',
      'Application Sent': 'Applied', 'Application Submitted': 'Applied',
      'Fee Paid': 'Confirmed', 'Admitted': 'Confirmed', 'Seat Booked': 'Confirmed',
      'ePravesh Done': 'Confirmed', 'Admission Done': 'Confirmed', 'ERP Done': 'Confirmed',
      'Lost': 'Lost', 'Not Interested': 'Lost', 'Admission Cancelled': 'Lost',
      'Junk Lead': 'Lost', 'Wrong Number': 'Lost', 'Not Eligible': 'Lost'
    };
    const funnelCounts = { 'New Lead': 0, 'Contacted': 0, 'Interested': 0, 'Applied': 0, 'Confirmed': 0, 'Lost': 0 };
    pipelineStageBreakdown.forEach(s => {
      const mapped = funnelStageMap[s._id] || 'New Lead';
      funnelCounts[mapped] += s.count;
    });
    const funnelData = Object.entries(funnelCounts).map(([stage, count]) => ({ stage, count }));

    // â”€â”€ City-wise Lead Distribution â”€â”€
    const leadsByCity = await crmh1.aggregate([
      { $match: { ...baseQuery, city: { $exists: true, $nin: [null, ''] } } },
      { $group: { _id: '$city', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 15 }
    ]);

    // â”€â”€ Overdue Follow-ups Count â”€â”€
    const overdueFollowupsCount = await crmh1.countDocuments({ ...baseQuery, next_followup_date: { $lt: today }, leadstatus: 'Active' });

    // â”€â”€ Target vs Achieved â”€â”€
    const totalSeats = activePrograms.reduce((sum, p) => sum + (p.total_seats || 0), 0);
    const targetVsAchieved = { target: totalSeats, achieved: confirmedAdmissionsCount, percentage: totalSeats > 0 ? ((confirmedAdmissionsCount / totalSeats) * 100).toFixed(1) : '0' };

    // Pipeline stage change log (recent 20 â€” fixed, no pagination)
    const pipelineStageChanges = await leadactivityds.find({
      colid: numColid,
      notes: { $regex: /Pipeline stage changed/i }
    })
      .sort({ activity_date: -1 })
      .limit(20);

    // â”€â”€ Paginated: Upcoming follow-ups â”€â”€
    const upcomingFollowupsQuery = { ...baseQuery, next_followup_date: { $gte: today } };
    const upcomingFollowupsTotal = await crmh1.countDocuments(upcomingFollowupsQuery);
    const upcomingFollowups = await crmh1.find(upcomingFollowupsQuery)
      .select('name phone email next_followup_date pipeline_stage assignedto lead_temperature colid')
      .sort({ next_followup_date: 1 })
      .skip(skip)
      .limit(PAGE_SIZE)
      .lean();

    // â”€â”€ Paginated: Last follow-up dates â”€â”€
    const lastFollowupQuery = { ...baseQuery, followupdate: { $exists: true, $ne: null } };
    const lastFollowupTotal = await crmh1.countDocuments(lastFollowupQuery);
    const lastFollowupDates = await crmh1.find(lastFollowupQuery)
      .select('name phone email followupdate pipeline_stage assignedto lead_temperature colid')
      .sort({ followupdate: -1 })
      .skip(skip)
      .limit(PAGE_SIZE)
      .lean();

    // â”€â”€ Paginated: Campus visits â”€â”€
    const campusVisitsQuery = { ...baseQuery, campus_visit_date: { $exists: true, $ne: null } };
    const campusVisitsTotal = await crmh1.countDocuments(campusVisitsQuery);
    const campusVisits = await crmh1.find(campusVisitsQuery)
      .select('name phone email campus_visit_date campus_visit_completed pipeline_stage colid')
      .sort({ campus_visit_date: -1 })
      .skip(skip)
      .limit(PAGE_SIZE)
      .lean();

    // â”€â”€ Paginated: All leads table â”€â”€
    const allLeadsTotal = await crmh1.countDocuments(baseQuery);
    const allLeads = await crmh1.find(baseQuery)
      .select('name phone email category course_interested source pipeline_stage leadstatus lead_temperature lead_score assignedto city state next_followup_date campus_visit_date createdAt updatedAt')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(PAGE_SIZE)
      .lean();

    const buildPagination = (total, currentPage) => ({
      totalCount: total,
      totalPages: Math.ceil(total / PAGE_SIZE),
      currentPage,
      pageSize: PAGE_SIZE,
      hasNextPage: currentPage < Math.ceil(total / PAGE_SIZE),
      hasPrevPage: currentPage > 1
    });

    res.status(200).json({
      success: true,
      data: {
        totalLeads,
        timeBasedLeads,
        applicationsSubmittedCount,
        confirmedAdmissionsCount,
        closeLeadCount,
        followUpAging,
        sourcePerformance: enrichedSourcePerformance,
        activeSources,
        courseWiseAdmissions,
        programPerformance,
        counsellorPerformance,
        landingPageStats,
        leadsByTemperature: { hot: hotLeads, warm: warmLeads, cold: coldLeads },
        pipelineStageBreakdown,
        leadsByColid,
        pipelineStageChanges,
        campusVisitCompletedCount,
        lastVisitCount: campusVisitCompletedCount,

        // New fields
        totalFeesCollected,
        funnelData,
        leadsByCity,
        overdueFollowupsCount,
        targetVsAchieved,

        upcomingFollowups,
        upcomingFollowupsPagination: buildPagination(upcomingFollowupsTotal, page),

        lastFollowupDates,
        lastFollowupDatesPagination: buildPagination(lastFollowupTotal, page),

        campusVisits,
        campusVisitsPagination: buildPagination(campusVisitsTotal, page),

        allLeads,
        allLeadsPagination: buildPagination(allLeadsTotal, page)
      }
    });
  } catch (err) {
    console.error('Error in getCrmhDashboard:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// â”€â”€â”€ Helper: format date for Excel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const fmtDateXl = (d) => {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

// â”€â”€â”€ Download All Leads Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadAllLeadsReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });

    const leads = await crmh1.find({ colid: Number(colid) }).sort({ updatedAt: -1 }).lean();
    if (!leads.length) return res.status(404).json({ message: 'No leads found' });

    const rows = leads.map(l => ({
      NAME: l.name || '',
      PHONE: l.phone || '',
      EMAIL: l.email || '',
      CATEGORY: l.category || '',
      COURSE_INTERESTED: l.course_interested || '',
      SOURCE: l.source || '',
      PIPELINE_STAGE: l.pipeline_stage || '',
      LEAD_STATUS: l.leadstatus || '',
      LEAD_TEMPERATURE: l.lead_temperature || '',
      LEAD_SCORE: l.lead_score || 0,
      ASSIGNED_TO: l.assignedto || '',
      NEXT_FOLLOWUP: fmtDateXl(l.next_followup_date),
      LAST_FOLLOWUP: fmtDateXl(l.followupdate),
      CAMPUS_VISIT_DATE: fmtDateXl(l.campus_visit_date),
      CAMPUS_VISIT_DONE: l.campus_visit_completed || 'No',
      CITY: l.city || '',
      STATE: l.state || '',
      CREATED: fmtDateXl(l.createdAt),
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'All Leads');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_All_Leads.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadAllLeadsReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ Download Follow-ups Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadFollowupsReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });

    const numColid = Number(colid);
    const today = new Date(); today.setHours(0, 0, 0, 0);

    const upcoming = await crmh1.find({ colid: numColid, next_followup_date: { $gte: today } })
      .select('name phone email next_followup_date pipeline_stage assignedto lead_temperature')
      .sort({ next_followup_date: 1 }).lean();

    const last = await crmh1.find({ colid: numColid, followupdate: { $exists: true, $ne: null } })
      .select('name phone email followupdate pipeline_stage assignedto lead_temperature')
      .sort({ followupdate: -1 }).lean();

    const upRows = upcoming.map(l => ({
      TYPE: 'Upcoming',
      NAME: l.name || '',
      PHONE: l.phone || '',
      EMAIL: l.email || '',
      FOLLOWUP_DATE: fmtDateXl(l.next_followup_date),
      STAGE: l.pipeline_stage || '',
      ASSIGNED_TO: l.assignedto || '',
      TEMPERATURE: l.lead_temperature || '',
    }));

    const lastRows = last.map(l => ({
      TYPE: 'Last',
      NAME: l.name || '',
      PHONE: l.phone || '',
      EMAIL: l.email || '',
      FOLLOWUP_DATE: fmtDateXl(l.followupdate),
      STAGE: l.pipeline_stage || '',
      ASSIGNED_TO: l.assignedto || '',
      TEMPERATURE: l.lead_temperature || '',
    }));

    const allRows = [...upRows, ...lastRows];
    if (!allRows.length) return res.status(404).json({ message: 'No follow-up data' });

    const ws = XLSX.utils.json_to_sheet(allRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Follow-ups');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Followups.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadFollowupsReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ Download Campus Visits Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadCampusVisitsReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });

    const visits = await crmh1.find({
      colid: Number(colid),
      campus_visit_date: { $exists: true, $ne: null }
    }).select('name phone email campus_visit_date campus_visit_completed pipeline_stage assignedto')
      .sort({ campus_visit_date: -1 }).lean();

    if (!visits.length) return res.status(404).json({ message: 'No campus visit data' });

    const rows = visits.map(l => ({
      NAME: l.name || '',
      PHONE: l.phone || '',
      EMAIL: l.email || '',
      VISIT_DATE: fmtDateXl(l.campus_visit_date),
      COMPLETED: l.campus_visit_completed || 'No',
      STAGE: l.pipeline_stage || '',
      ASSIGNED_TO: l.assignedto || '',
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Campus Visits');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Campus_Visits.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadCampusVisitsReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ Download Pipeline Summary Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadPipelineReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });

    const stages = await crmh1.aggregate([
      { $match: { colid: Number(colid) } },
      { $group: { _id: '$pipeline_stage', count: { $sum: 1 }, lastChanged: { $max: '$updatedAt' } } },
      { $sort: { count: -1 } }
    ]);

    if (!stages.length) return res.status(404).json({ message: 'No pipeline data' });

    const rows = stages.map(s => ({
      PIPELINE_STAGE: s._id || 'Unknown',
      COUNT: s.count,
      LAST_UPDATED: fmtDateXl(s.lastChanged),
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pipeline Summary');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Pipeline_Summary.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadPipelineReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ Download Temperature Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadTemperatureReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });

    const numColid = Number(colid);

    const leads = await crmh1.find({ colid: numColid })
      .select('name phone email category course_interested source pipeline_stage leadstatus lead_temperature lead_score assignedto city state createdAt')
      .sort({ lead_temperature: 1, lead_score: -1 }).lean();

    if (!leads.length) return res.status(404).json({ message: 'No lead data' });

    const hotLeads = leads.filter(l => l.lead_temperature === 'Hot');
    const warmLeads = leads.filter(l => l.lead_temperature === 'Warm');
    const coldLeads = leads.filter(l => l.lead_temperature === 'Cold');

    const mapRow = (l) => ({
      NAME: l.name || '',
      PHONE: l.phone || '',
      EMAIL: l.email || '',
      CATEGORY: l.category || '',
      COURSE_INTERESTED: l.course_interested || '',
      SOURCE: l.source || '',
      PIPELINE_STAGE: l.pipeline_stage || '',
      LEAD_STATUS: l.leadstatus || '',
      TEMPERATURE: l.lead_temperature || '',
      LEAD_SCORE: l.lead_score || 0,
      ASSIGNED_TO: l.assignedto || '',
      CITY: l.city || '',
      STATE: l.state || '',
      CREATED: fmtDateXl(l.createdAt),
    });

    const wb = XLSX.utils.book_new();

    const summaryRows = [
      { TEMPERATURE: 'Hot', COUNT: hotLeads.length, PERCENTAGE: leads.length > 0 ? ((hotLeads.length / leads.length) * 100).toFixed(1) + '%' : '0%' },
      { TEMPERATURE: 'Warm', COUNT: warmLeads.length, PERCENTAGE: leads.length > 0 ? ((warmLeads.length / leads.length) * 100).toFixed(1) + '%' : '0%' },
      { TEMPERATURE: 'Cold', COUNT: coldLeads.length, PERCENTAGE: leads.length > 0 ? ((coldLeads.length / leads.length) * 100).toFixed(1) + '%' : '0%' },
      { TEMPERATURE: 'Total', COUNT: leads.length, PERCENTAGE: '100%' },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Summary');

    if (hotLeads.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(hotLeads.map(mapRow)), 'Hot Leads');
    if (warmLeads.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(warmLeads.map(mapRow)), 'Warm Leads');
    if (coldLeads.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(coldLeads.map(mapRow)), 'Cold Leads');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Temperature_Report.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadTemperatureReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ 1. Lead Source Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadLeadSourceReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });
    const numColid = Number(colid);

    // Source summary
    const sourceSummary = await crmh1.aggregate([
      { $match: { colid: numColid } },
      { $group: {
        _id: '$source',
        totalLeads: { $sum: 1 },
        hotLeads: { $sum: { $cond: [{ $eq: ['$lead_temperature', 'Hot'] }, 1, 0] } },
        warmLeads: { $sum: { $cond: [{ $eq: ['$lead_temperature', 'Warm'] }, 1, 0] } },
        coldLeads: { $sum: { $cond: [{ $eq: ['$lead_temperature', 'Cold'] }, 1, 0] } },
        conversions: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
        applicationsSubmitted: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Application Submitted', 'Fee Paid', 'Admitted']] }, 1, 0] } },
        lost: { $sum: { $cond: [{ $eq: ['$leadstatus', 'Lost'] }, 1, 0] } },
      }},
      { $sort: { totalLeads: -1 } }
    ]);

    const summaryRows = sourceSummary.map(s => ({
      SOURCE: s._id || 'Unknown',
      TOTAL_LEADS: s.totalLeads,
      HOT: s.hotLeads,
      WARM: s.warmLeads,
      COLD: s.coldLeads,
      APPLICATIONS: s.applicationsSubmitted,
      CONVERSIONS: s.conversions,
      LOST: s.lost,
      CONVERSION_RATE: s.totalLeads > 0 ? ((s.conversions / s.totalLeads) * 100).toFixed(1) + '%' : '0%',
    }));

    // Detailed leads by source
    const leads = await crmh1.find({ colid: numColid }).sort({ source: 1, createdAt: -1 }).lean();
    const detailRows = leads.map(l => ({
      SOURCE: l.source || 'Unknown',
      NAME: l.name || '',
      PHONE: l.phone || '',
      EMAIL: l.email || '',
      CATEGORY: l.category || '',
      COURSE: l.course_interested || '',
      STAGE: l.pipeline_stage || '',
      STATUS: l.leadstatus || '',
      TEMPERATURE: l.lead_temperature || '',
      SCORE: l.lead_score || 0,
      ASSIGNED_TO: l.assignedto || '',
      CITY: l.city || '',
      CREATED: fmtDateXl(l.createdAt),
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Source Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), 'All Leads by Source');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Lead_Source_Report.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadLeadSourceReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ 2. Lead Status / Funnel Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadFunnelReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });
    const numColid = Number(colid);

    const funnelStageMap = {
      'New Lead': 'New Lead', 'Contact Attempted': 'Contacted', 'Contacted': 'Contacted',
      'Phone Conversation': 'Contacted', 'WhatsApp Conversation': 'Contacted',
      'Interested': 'Interested', 'Qualified': 'Interested', 'Counselling Scheduled': 'Interested',
      'Campus Visited': 'Interested', 'Follow Up': 'Interested', 'General Enquiry': 'Interested',
      'Application Sent': 'Application Started', 'Application Submitted': 'Application Submitted',
      'Fee Paid': 'Admission Confirmed', 'Admitted': 'Admission Confirmed', 'Seat Booked': 'Admission Confirmed',
      'ePravesh Done': 'Admission Confirmed', 'Admission Done': 'Admission Confirmed',
      'Lost': 'Lost / Not Interested', 'Not Interested': 'Lost / Not Interested',
      'Admission Cancelled': 'Lost / Not Interested', 'Junk Lead': 'Lost / Not Interested',
      'Wrong Number': 'Lost / Not Interested', 'Not Eligible': 'Lost / Not Interested'
    };

    // Pipeline stage breakdown
    const stageBreakdown = await crmh1.aggregate([
      { $match: { colid: numColid } },
      { $group: { _id: '$pipeline_stage', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Funnel summary
    const funnelCounts = { 'New Lead': 0, 'Contacted': 0, 'Interested': 0, 'Application Started': 0, 'Application Submitted': 0, 'Admission Confirmed': 0, 'Lost / Not Interested': 0 };
    stageBreakdown.forEach(s => {
      const mapped = funnelStageMap[s._id] || 'New Lead';
      funnelCounts[mapped] += s.count;
    });

    const funnelRows = Object.entries(funnelCounts).map(([stage, count]) => ({ FUNNEL_STAGE: stage, COUNT: count }));
    const detailRows = stageBreakdown.map(s => ({
      PIPELINE_STAGE: s._id || 'Unknown',
      FUNNEL_MAPPED_TO: funnelStageMap[s._id] || 'New Lead',
      COUNT: s.count
    }));

    // Leads per stage
    const leads = await crmh1.find({ colid: numColid }).sort({ pipeline_stage: 1, updatedAt: -1 }).lean();
    const leadRows = leads.map(l => ({
      STAGE: l.pipeline_stage || 'New Lead',
      NAME: l.name || '',
      PHONE: l.phone || '',
      EMAIL: l.email || '',
      COURSE: l.course_interested || '',
      STATUS: l.leadstatus || '',
      ASSIGNED_TO: l.assignedto || '',
      UPDATED: fmtDateXl(l.updatedAt),
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(funnelRows), 'Funnel Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), 'Stage Breakdown');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(leadRows), 'All Leads by Stage');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Funnel_Report.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadFunnelReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ 3. Course-wise Lead Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadCourseWiseReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });
    const numColid = Number(colid);

    // Summary by course
    const courseSummary = await crmh1.aggregate([
      { $match: { colid: numColid } },
      { $group: {
        _id: { course: '$course_interested', category: '$category' },
        totalLeads: { $sum: 1 },
        conversions: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
        applications: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Application Submitted', 'Fee Paid', 'Admitted']] }, 1, 0] } },
        hotLeads: { $sum: { $cond: [{ $eq: ['$lead_temperature', 'Hot'] }, 1, 0] } },
        lost: { $sum: { $cond: [{ $eq: ['$leadstatus', 'Lost'] }, 1, 0] } },
      }},
      { $sort: { totalLeads: -1 } }
    ]);

    // Get program info for level
    const programs = await ProgramCounselords.find({ colid: numColid, is_active: 'Yes' }).select('course_name program_type total_seats').lean();
    const progMap = {};
    programs.forEach(p => { progMap[p.course_name] = { type: p.program_type || '', seats: p.total_seats || 0 }; });

    const summaryRows = courseSummary.map(s => ({
      COURSE: s._id.course || 'Unknown',
      CATEGORY: s._id.category || '',
      LEVEL: progMap[s._id.course]?.type || '',
      TOTAL_SEATS: progMap[s._id.course]?.seats || '',
      TOTAL_LEADS: s.totalLeads,
      HOT_LEADS: s.hotLeads,
      APPLICATIONS: s.applications,
      CONVERSIONS: s.conversions,
      LOST: s.lost,
      CONVERSION_RATE: s.totalLeads > 0 ? ((s.conversions / s.totalLeads) * 100).toFixed(1) + '%' : '0%',
    }));

    // Detailed leads by course
    const leads = await crmh1.find({ colid: numColid }).sort({ course_interested: 1, createdAt: -1 }).lean();
    const detailRows = leads.map(l => ({
      COURSE: l.course_interested || 'Unknown',
      CATEGORY: l.category || '',
      NAME: l.name || '',
      PHONE: l.phone || '',
      EMAIL: l.email || '',
      SOURCE: l.source || '',
      STAGE: l.pipeline_stage || '',
      TEMPERATURE: l.lead_temperature || '',
      ASSIGNED_TO: l.assignedto || '',
      CREATED: fmtDateXl(l.createdAt),
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Course Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), 'All Leads by Course');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Course_Wise_Report.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadCourseWiseReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ 4. Admission Coordinator Performance Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadCoordinatorReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });
    const numColid = Number(colid);

    const coordPerf = await crmh1.aggregate([
      { $match: { colid: numColid } },
      { $group: {
        _id: '$assignedto',
        leadsAssigned: { $sum: 1 },
        hotLeads: { $sum: { $cond: [{ $eq: ['$lead_temperature', 'Hot'] }, 1, 0] } },
        followupsDone: { $sum: { $cond: [{ $ne: ['$followupdate', null] }, 1, 0] } },
        conversions: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
        applications: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Application Submitted', 'Fee Paid', 'Admitted']] }, 1, 0] } },
        pendingLeads: { $sum: { $cond: [{ $eq: ['$leadstatus', 'Active'] }, 1, 0] } },
        lostLeads: { $sum: { $cond: [{ $eq: ['$leadstatus', 'Lost'] }, 1, 0] } },
        campusVisitsDone: { $sum: { $cond: [{ $eq: ['$campus_visit_completed', 'Yes'] }, 1, 0] } },
      }},
      { $sort: { leadsAssigned: -1 } }
    ]);

    const summaryRows = coordPerf.map(c => ({
      COORDINATOR: c._id || 'Unassigned',
      LEADS_ASSIGNED: c.leadsAssigned,
      HOT_LEADS: c.hotLeads,
      FOLLOWUPS_DONE: c.followupsDone,
      CAMPUS_VISITS: c.campusVisitsDone,
      APPLICATIONS: c.applications,
      CONVERSIONS: c.conversions,
      PENDING_LEADS: c.pendingLeads,
      LOST_LEADS: c.lostLeads,
      CONVERSION_RATE: c.leadsAssigned > 0 ? ((c.conversions / c.leadsAssigned) * 100).toFixed(1) + '%' : '0%',
    }));

    // Detail: leads per coordinator
    const leads = await crmh1.find({ colid: numColid }).sort({ assignedto: 1, createdAt: -1 }).lean();
    const detailRows = leads.map(l => ({
      COORDINATOR: l.assignedto || 'Unassigned',
      NAME: l.name || '',
      PHONE: l.phone || '',
      EMAIL: l.email || '',
      COURSE: l.course_interested || '',
      STAGE: l.pipeline_stage || '',
      STATUS: l.leadstatus || '',
      TEMPERATURE: l.lead_temperature || '',
      FOLLOWUP_DATE: fmtDateXl(l.followupdate),
      CREATED: fmtDateXl(l.createdAt),
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Coordinator Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailRows), 'All Leads by Coordinator');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Coordinator_Performance.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadCoordinatorReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ 5. Conversion Rate Report (Counselor & Source) (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadConversionRateReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });
    const numColid = Number(colid);

    // By Source
    const bySource = await crmh1.aggregate([
      { $match: { colid: numColid } },
      { $group: {
        _id: '$source',
        totalLeads: { $sum: 1 },
        admissionsConfirmed: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
      }},
      { $sort: { totalLeads: -1 } }
    ]);
    const sourceRows = bySource.map(s => ({
      SOURCE: s._id || 'Unknown',
      TOTAL_LEADS: s.totalLeads,
      ADMISSIONS_CONFIRMED: s.admissionsConfirmed,
      CONVERSION_RATE: s.totalLeads > 0 ? ((s.admissionsConfirmed / s.totalLeads) * 100).toFixed(1) + '%' : '0%',
    }));

    // By Counsellor
    const byCounsellor = await crmh1.aggregate([
      { $match: { colid: numColid } },
      { $group: {
        _id: '$assignedto',
        totalLeads: { $sum: 1 },
        admissionsConfirmed: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
      }},
      { $sort: { totalLeads: -1 } }
    ]);
    const counsellorRows = byCounsellor.map(c => ({
      COUNSELLOR: c._id || 'Unassigned',
      TOTAL_LEADS: c.totalLeads,
      ADMISSIONS_CONFIRMED: c.admissionsConfirmed,
      CONVERSION_RATE: c.totalLeads > 0 ? ((c.admissionsConfirmed / c.totalLeads) * 100).toFixed(1) + '%' : '0%',
    }));

    // By Source + Counsellor combined
    const combined = await crmh1.aggregate([
      { $match: { colid: numColid } },
      { $group: {
        _id: { source: '$source', counsellor: '$assignedto' },
        totalLeads: { $sum: 1 },
        admissionsConfirmed: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
      }},
      { $sort: { totalLeads: -1 } }
    ]);
    const combinedRows = combined.map(c => ({
      SOURCE: c._id.source || 'Unknown',
      COUNSELLOR: c._id.counsellor || 'Unassigned',
      TOTAL_LEADS: c.totalLeads,
      ADMISSIONS_CONFIRMED: c.admissionsConfirmed,
      CONVERSION_RATE: c.totalLeads > 0 ? ((c.admissionsConfirmed / c.totalLeads) * 100).toFixed(1) + '%' : '0%',
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sourceRows), 'By Source');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(counsellorRows), 'By Counsellor');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(combinedRows), 'Source x Counsellor');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Conversion_Rate_Report.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadConversionRateReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ 6. Follow-up / Aging Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadAgingReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });
    const numColid = Number(colid);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const twoDaysAgo = new Date(today); twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    const sevenDaysAgo = new Date(today); sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const thirtyDaysAgo = new Date(today); thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Not contacted in 2 days
    const notContacted = await crmh1.find({
      colid: numColid, leadstatus: 'Active',
      $or: [{ followupdate: { $lt: twoDaysAgo } }, { followupdate: null, createdAt: { $lt: twoDaysAgo } }]
    }).select('name phone email source course_interested pipeline_stage assignedto lead_temperature createdAt followupdate').sort({ createdAt: 1 }).lean();

    // Pending follow-ups (overdue)
    const pendingFollowup = await crmh1.find({
      colid: numColid, leadstatus: 'Active', next_followup_date: { $lt: today }
    }).select('name phone email source course_interested pipeline_stage assignedto lead_temperature next_followup_date').sort({ next_followup_date: 1 }).lean();

    // Old inactive leads (no update in 30+ days)
    const oldInactive = await crmh1.find({
      colid: numColid, leadstatus: 'Active', updatedAt: { $lt: thirtyDaysAgo }
    }).select('name phone email source course_interested pipeline_stage assignedto lead_temperature createdAt updatedAt').sort({ updatedAt: 1 }).lean();

    const mapLeadRow = (l, extra = {}) => ({
      NAME: l.name || '', PHONE: l.phone || '', EMAIL: l.email || '',
      COURSE: l.course_interested || '', SOURCE: l.source || '',
      STAGE: l.pipeline_stage || '', ASSIGNED_TO: l.assignedto || '',
      TEMPERATURE: l.lead_temperature || '', ...extra
    });

    const wb = XLSX.utils.book_new();

    // Summary
    const summaryRows = [
      { CATEGORY: 'Not Contacted (2+ days)', COUNT: notContacted.length },
      { CATEGORY: 'Pending Follow-up (Overdue)', COUNT: pendingFollowup.length },
      { CATEGORY: 'Old Inactive (30+ days)', COUNT: oldInactive.length },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Summary');

    if (notContacted.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(
      notContacted.map(l => mapLeadRow(l, { LAST_FOLLOWUP: fmtDateXl(l.followupdate), CREATED: fmtDateXl(l.createdAt) }))
    ), 'Not Contacted 2d');

    if (pendingFollowup.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(
      pendingFollowup.map(l => mapLeadRow(l, { OVERDUE_DATE: fmtDateXl(l.next_followup_date) }))
    ), 'Pending Followup');

    if (oldInactive.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(
      oldInactive.map(l => mapLeadRow(l, { LAST_UPDATED: fmtDateXl(l.updatedAt), CREATED: fmtDateXl(l.createdAt) }))
    ), 'Old Inactive');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Followup_Aging_Report.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadAgingReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ 7. Geographic Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadGeographicReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });
    const numColid = Number(colid);

    // City-wise
    const byCity = await crmh1.aggregate([
      { $match: { colid: numColid, city: { $exists: true, $nin: [null, ''] } } },
      { $group: {
        _id: '$city',
        totalLeads: { $sum: 1 },
        conversions: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
        hotLeads: { $sum: { $cond: [{ $eq: ['$lead_temperature', 'Hot'] }, 1, 0] } },
      }},
      { $sort: { totalLeads: -1 } }
    ]);
    const cityRows = byCity.map(c => ({
      CITY: c._id, TOTAL_LEADS: c.totalLeads, HOT_LEADS: c.hotLeads,
      CONVERSIONS: c.conversions,
      CONVERSION_RATE: c.totalLeads > 0 ? ((c.conversions / c.totalLeads) * 100).toFixed(1) + '%' : '0%',
    }));

    // State-wise
    const byState = await crmh1.aggregate([
      { $match: { colid: numColid, state: { $exists: true, $nin: [null, ''] } } },
      { $group: {
        _id: '$state',
        totalLeads: { $sum: 1 },
        conversions: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
        hotLeads: { $sum: { $cond: [{ $eq: ['$lead_temperature', 'Hot'] }, 1, 0] } },
      }},
      { $sort: { totalLeads: -1 } }
    ]);
    const stateRows = byState.map(s => ({
      STATE: s._id, TOTAL_LEADS: s.totalLeads, HOT_LEADS: s.hotLeads,
      CONVERSIONS: s.conversions,
      CONVERSION_RATE: s.totalLeads > 0 ? ((s.conversions / s.totalLeads) * 100).toFixed(1) + '%' : '0%',
    }));

    // City + State combined
    const byCityState = await crmh1.aggregate([
      { $match: { colid: numColid } },
      { $group: {
        _id: { city: '$city', state: '$state' },
        totalLeads: { $sum: 1 },
        conversions: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
      }},
      { $sort: { totalLeads: -1 } }
    ]);
    const combinedRows = byCityState.map(c => ({
      CITY: c._id.city || 'Unknown', STATE: c._id.state || 'Unknown',
      TOTAL_LEADS: c.totalLeads, CONVERSIONS: c.conversions,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cityRows), 'City-wise');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stateRows), 'State-wise');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(combinedRows), 'City-State Detail');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Geographic_Report.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadGeographicReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ 8. Daily / Weekly / Monthly Admission Summary Report (Excel) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.downloadAdmissionSummaryReport = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) return res.status(400).json({ success: false, message: 'colid required' });
    const numColid = Number(colid);

    const today = new Date(); today.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(today); startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const startOfYear = new Date(today.getFullYear(), 0, 1);

    const getCountsForPeriod = async (from) => {
      const match = { colid: numColid, createdAt: { $gte: from } };
      const totalLeads = await crmh1.countDocuments(match);
      const applications = await crmh1.countDocuments({ ...match, pipeline_stage: { $in: ['Application Submitted', 'Fee Paid', 'Admitted'] } });
      const confirmed = await crmh1.countDocuments({ ...match, pipeline_stage: { $in: ['Admitted', 'Fee Paid'] } });
      const rejected = await crmh1.countDocuments({ ...match, leadstatus: { $in: ['Lost'] } });
      const followups = await crmh1.countDocuments({ ...match, followupdate: { $exists: true, $ne: null } });
      return { totalLeads, applications, confirmed, rejected, followups };
    };

    const dailyCounts = await getCountsForPeriod(today);
    const weeklyCounts = await getCountsForPeriod(startOfWeek);
    const monthlyCounts = await getCountsForPeriod(startOfMonth);
    const yearlyCounts = await getCountsForPeriod(startOfYear);

    const summaryRows = [
      { PERIOD: 'Today', TOTAL_LEADS: dailyCounts.totalLeads, APPLICATIONS: dailyCounts.applications, CONFIRMED_ADMISSIONS: dailyCounts.confirmed, FOLLOWUPS_DONE: dailyCounts.followups, REJECTED_CLOSED: dailyCounts.rejected },
      { PERIOD: 'This Week', TOTAL_LEADS: weeklyCounts.totalLeads, APPLICATIONS: weeklyCounts.applications, CONFIRMED_ADMISSIONS: weeklyCounts.confirmed, FOLLOWUPS_DONE: weeklyCounts.followups, REJECTED_CLOSED: weeklyCounts.rejected },
      { PERIOD: 'This Month', TOTAL_LEADS: monthlyCounts.totalLeads, APPLICATIONS: monthlyCounts.applications, CONFIRMED_ADMISSIONS: monthlyCounts.confirmed, FOLLOWUPS_DONE: monthlyCounts.followups, REJECTED_CLOSED: monthlyCounts.rejected },
      { PERIOD: 'This Year', TOTAL_LEADS: yearlyCounts.totalLeads, APPLICATIONS: yearlyCounts.applications, CONFIRMED_ADMISSIONS: yearlyCounts.confirmed, FOLLOWUPS_DONE: yearlyCounts.followups, REJECTED_CLOSED: yearlyCounts.rejected },
    ];

    // Date-wise lead creation (last 30 days)
    const thirtyDaysAgo = new Date(today); thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dateWise = await crmh1.aggregate([
      { $match: { colid: numColid, createdAt: { $gte: thirtyDaysAgo } } },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        newLeads: { $sum: 1 },
        applications: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Application Submitted', 'Fee Paid', 'Admitted']] }, 1, 0] } },
        confirmed: { $sum: { $cond: [{ $in: ['$pipeline_stage', ['Admitted', 'Fee Paid']] }, 1, 0] } },
        lost: { $sum: { $cond: [{ $eq: ['$leadstatus', 'Lost'] }, 1, 0] } },
      }},
      { $sort: { _id: -1 } }
    ]);
    const dateRows = dateWise.map(d => ({
      DATE: d._id,
      NEW_LEADS: d.newLeads,
      APPLICATIONS: d.applications,
      CONFIRMED: d.confirmed,
      REJECTED_CLOSED: d.lost,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Period Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dateRows), 'Date-wise (30 days)');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=CRMH_Admission_Summary_Report.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (err) {
    console.error('downloadAdmissionSummaryReport error:', err);
    res.status(500).json({ message: 'Report failed' });
  }
};

// â”€â”€â”€ Dashboard Seed (uses server's existing MongoDB connection) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.seedDashboard = async (req, res) => {
  try {
    const COLID      = Number(req.query.colid) || 123;
    const ADMIN_USER = req.query.user  || 'admin@ctcollege.com';

    const pick    = arr => arr[Math.floor(Math.random() * arr.length)];
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
    const daysAgo = d => { const dt = new Date(); dt.setDate(dt.getDate() - d); return dt; };

    // â”€â”€ 1. lead Sources â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const SOURCES = [
      { source_name: 'Facebook Ads',    source_type: 'Paid',         description: 'Meta paid campaigns',        is_active: 'Yes' },
      { source_name: 'Google Ads',      source_type: 'Paid',         description: 'Google Search & Display',    is_active: 'Yes' },
      { source_name: 'Instagram',       source_type: 'Social Media', description: 'Instagram organic & reels',  is_active: 'Yes' },
      { source_name: 'WhatsApp',        source_type: 'Direct',       description: 'WhatsApp direct enquiries',  is_active: 'Yes' },
      { source_name: 'College Website', source_type: 'Organic',      description: 'Direct college website',     is_active: 'Yes' },
      { source_name: 'Walk-in',         source_type: 'Direct',       description: 'Physical campus walk-ins',   is_active: 'Yes' },
      { source_name: 'Referral',        source_type: 'Referral',     description: 'Alumni/student referrals',   is_active: 'Yes' },
      { source_name: 'Education Fair',  source_type: 'Other',        description: 'Education fairs / expos',    is_active: 'No'  },
    ];
    await sourceds.deleteMany({ colid: COLID });
    await sourceds.insertMany(SOURCES.map(s => ({ ...s, colid: COLID, created_by: ADMIN_USER })));

    // â”€â”€ 2. Programs & Counsellors â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const PROGRAMS = [
      { category: 'Nursing',     course_code: 'BSC-N',  course_name: 'B.Sc Nursing',         program_type: 'UG',      total_seats: 60,  counsellor_name: 'Priya Sharma',  counsellor_email: 'priya@ctcollege.com',   fee_structure: { total_fee: 180000, application_fee: 500, first_installment: 60000, installments: 3 } },
      { category: 'Nursing',     course_code: 'GNM',    course_name: 'GNM Nursing',          program_type: 'Diploma', total_seats: 40,  counsellor_name: 'Priya Sharma',  counsellor_email: 'priya@ctcollege.com',   fee_structure: { total_fee: 120000, application_fee: 500, first_installment: 40000, installments: 3 } },
      { category: 'Engineering', course_code: 'CSE',    course_name: 'B.Tech Computer Sci.', program_type: 'UG',      total_seats: 120, counsellor_name: 'Rahul Verma',   counsellor_email: 'rahul@ctcollege.com',   fee_structure: { total_fee: 250000, application_fee: 1000, first_installment: 80000, installments: 3 } },
      { category: 'Engineering', course_code: 'ECE',    course_name: 'B.Tech Electronics',   program_type: 'UG',      total_seats: 60,  counsellor_name: 'Rahul Verma',   counsellor_email: 'rahul@ctcollege.com',   fee_structure: { total_fee: 240000, application_fee: 1000, first_installment: 80000, installments: 3 } },
      { category: 'Management',  course_code: 'MBA',    course_name: 'MBA (General)',         program_type: 'PG',      total_seats: 60,  counsellor_name: 'Anjali Singh',  counsellor_email: 'anjali@ctcollege.com',  fee_structure: { total_fee: 200000, application_fee: 1000, first_installment: 70000, installments: 3 } },
      { category: 'Management',  course_code: 'BBA',    course_name: 'BBA',                  program_type: 'UG',      total_seats: 80,  counsellor_name: 'Anjali Singh',  counsellor_email: 'anjali@ctcollege.com',  fee_structure: { total_fee: 90000,  application_fee: 500, first_installment: 30000, installments: 3 } },
      { category: 'Law',         course_code: 'BALLB',  course_name: 'B.A. LL.B',            program_type: 'UG',      total_seats: 60,  counsellor_name: 'Suresh Nair',   counsellor_email: 'suresh@ctcollege.com',  fee_structure: { total_fee: 130000, application_fee: 500, first_installment: 50000, installments: 3 } },
      { category: 'Pharmacy',    course_code: 'BPHARM', course_name: 'B.Pharm',              program_type: 'UG',      total_seats: 50,  counsellor_name: 'Meena Joshi',   counsellor_email: 'meena@ctcollege.com',   fee_structure: { total_fee: 150000, application_fee: 500, first_installment: 50000, installments: 3 } },
    ];
    await ProgramCounselords.deleteMany({ colid: COLID });
    await ProgramCounselords.insertMany(PROGRAMS.map(p => ({ ...p, colid: COLID, institution: 'CT College', is_active: 'Yes', created_by: ADMIN_USER })));

    // â”€â”€ 3. Landing Pages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const LANDING_PAGES = [
      { page_name: 'Nursing Admissions 2025',    page_slug: `nursing-2025-${COLID}`,    category: 'Nursing',     visit_count: 1245, conversion_count: 89  },
      { page_name: 'B.Tech Engineering 2025',   page_slug: `btech-2025-${COLID}`,     category: 'Engineering', visit_count: 2301, conversion_count: 143 },
      { page_name: 'MBA Admissions 2025',        page_slug: `mba-2025-${COLID}`,       category: 'Management',  visit_count: 987,  conversion_count: 62  },
      { page_name: 'Law & Judiciary 2025',       page_slug: `law-2025-${COLID}`,       category: 'Law',         visit_count: 634,  conversion_count: 38  },
      { page_name: 'Pharmacy Admissions 2025',   page_slug: `pharmacy-2025-${COLID}`,  category: 'Pharmacy',    visit_count: 520,  conversion_count: 27  },
      { page_name: 'Distance Learning Programs', page_slug: `distance-2025-${COLID}`,  category: 'General',     visit_count: 430,  conversion_count: 15  },
    ];
    await unifiedlandingpageds.deleteMany({ colid: COLID });
    await unifiedlandingpageds.insertMany(LANDING_PAGES.map(p => ({
      ...p, colid: COLID,
      page_content: { headline: `Admissions Open â€“ ${p.page_name}`, cta_button_text: 'Apply Now' },
      form_fields: [
        { field_label: 'Full Name', field_name: 'name', field_type: 'text', is_required: true },
        { field_label: 'Phone',     field_name: 'phone', field_type: 'text', is_required: true },
        { field_label: 'Email',     field_name: 'email', field_type: 'email', is_required: false },
      ]
    })));

    // â”€â”€ 4. Leads (100 randomised) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const STAGES   = ['New Lead', 'Contacted', 'Interested', 'Counselling Scheduled', 'Application Submitted', 'Fee Paid', 'Admitted', 'Lost'];
    const TEMPS    = ['Hot', 'Warm', 'Warm', 'Cold', 'Cold'];
    const CITIES   = ['Mumbai', 'Delhi', 'Bangalore', 'Pune', 'Hyderabad', 'Chennai', 'Kolkata', 'Jaipur', 'Lucknow', 'Bhopal'];
    const STATES   = ['Maharashtra', 'Delhi', 'Karnataka', 'Maharashtra', 'Telangana', 'Tamil Nadu', 'West Bengal', 'Rajasthan', 'Uttar Pradesh', 'Madhya Pradesh'];
    const SOURCE_NAMES = ['Facebook Ads', 'Google Ads', 'Instagram', 'WhatsApp', 'College Website', 'Walk-in', 'Referral'];
    const COURSE_POOL = [
      { category: 'Nursing',     course: 'B.Sc Nursing',         counsellor: 'priya@ctcollege.com'  },
      { category: 'Nursing',     course: 'GNM Nursing',          counsellor: 'priya@ctcollege.com'  },
      { category: 'Engineering', course: 'B.Tech Computer Sci.', counsellor: 'rahul@ctcollege.com'  },
      { category: 'Engineering', course: 'B.Tech Electronics',   counsellor: 'rahul@ctcollege.com'  },
      { category: 'Management',  course: 'MBA (General)',         counsellor: 'anjali@ctcollege.com' },
      { category: 'Management',  course: 'BBA',                  counsellor: 'anjali@ctcollege.com' },
      { category: 'Law',         course: 'B.A. LL.B',            counsellor: 'suresh@ctcollege.com' },
      { category: 'Pharmacy',    course: 'B.Pharm',              counsellor: 'meena@ctcollege.com'  },
    ];

    const leads = Array.from({ length: 100 }, (_, i) => {
      const cp    = pick(COURSE_POOL);
      const stage = pick(STAGES);
      const temp  = pick(TEMPS);
      const score = temp === 'Hot' ? randInt(40, 80) : temp === 'Warm' ? randInt(20, 39) : randInt(0, 19);
      const status = ['Admitted', 'Fee Paid'].includes(stage) ? 'Converted' : stage === 'Lost' ? 'Lost' : 'Active';
      const cityIdx = randInt(0, CITIES.length - 1);
      const createdDaysAgo = randInt(1, 180);
      const followup = Math.random() > 0.3 ? daysAgo(randInt(-10, 45)) : null;
      const nextFollowup = Math.random() > 0.5 ? daysAgo(randInt(-7, 14)) : null;
      const hasCampusVisit = Math.random() > 0.6;
      return {
        colid: COLID, user: ADMIN_USER,
        name: `Student ${i + 1}`,
        phone: `98${randInt(10000000, 99999999)}`,
        email: `student${i + 1}@gmail.com`,
        city: CITIES[cityIdx], state: STATES[cityIdx], country: 'India',
        qualification: pick(['12th Pass', '12th Pass', 'Graduate', 'Post Graduate']),
        category: cp.category, course_interested: cp.course,
        source: pick(SOURCE_NAMES),
        assignedto: cp.counsellor,
        pipeline_stage: stage, leadstatus: status,
        lead_score: score, lead_temperature: temp,
        brochure_downloaded: Math.random() > 0.5 ? 'Yes' : 'No',
        fee_details_requested: Math.random() > 0.7 ? 'Yes' : 'No',
        campus_visit_completed: hasCampusVisit && Math.random() > 0.4 ? 'Yes' : 'No',
        campus_visit_date: hasCampusVisit ? daysAgo(randInt(1, 30)) : undefined,
        followupdate: followup,
        next_followup_date: nextFollowup,
        counselling_session_booked: Math.random() > 0.6 ? 'Yes' : 'No',
        createdAt: daysAgo(createdDaysAgo),
        updatedAt: daysAgo(randInt(0, createdDaysAgo)),
      };
    });

    await crmh1.deleteMany({ colid: COLID });
    await crmh1.insertMany(leads, { timestamps: false });

    const summary = {
      colid: COLID, admin: ADMIN_USER,
      sources: SOURCES.length, programs: PROGRAMS.length,
      landingPages: LANDING_PAGES.length, leads: leads.length
    };

    console.log('âœ…  Dashboard seed complete:', summary);
    res.status(200).json({ success: true, message: 'Dashboard seed complete!', data: summary });
  } catch (err) {
    console.error('seedDashboard error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// Get all active sources
exports.getallsourcesag = async (req, res) => {
  try {
    const { colid } = req.query;
    if (!colid) {
      return res.status(400).json({ success: false, message: 'colid is required' });
    }
    const sources = await sourceds.find({ colid: Number(colid), is_active: 'Yes' }).lean();
    res.status(200).json({ success: true, data: sources });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getallprogramcounselorag = async (req, res) => {
  try {
    const { colid, category } = req.query;
    if (!colid) {
      return res.status(400).json({ success: false, message: 'colid is required' });
    }
    const query = { colid: Number(colid), is_active: 'Yes' };
    if (category) {
      query.category = category;
    }
    const programs = await ProgramCounselords.find(query)
      .select('course_name course_code category counsellor_name counsellor_email total_seats program_type')
      .lean();
    res.status(200).json({ success: true, data: programs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// â”€â”€â”€ Aliases for app.js (which uses 'ag' suffix) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
exports.searchusersag              = exports.searchusersag;
exports.createleadag               = exports.createleadag;
exports.getallleaagag              = exports.getallleadsag;
exports.getleadbyidag              = exports.getleadbyidag;
exports.updateleadag               = exports.updateleadag;
exports.reassignleadag             = exports.reassignleadag;
exports.bulkassignleaagag          = exports.bulkassignleadsag;
exports.gethotleaagag              = exports.gethotleadsag;
exports.gettodayfollowupsag        = exports.gettodayfollowupsag;
exports.getoverduefollowupsag      = exports.getoverduefollowupsag;
exports.getleadanalyticsag         = exports.getleadanalyticsag;
exports.checkduplicateag           = exports.checkduplicateag;
exports.getallsourcesag            = exports.getallsourcesag;
exports.getallprogramcounselorag   = exports.getallprogramcounselorag;
exports.downloadAllLeaagReport     = exports.downloadAllLeadsReport;
exports.downloadFollowupsReport    = exports.downloadFollowupsReport;
exports.downloadCampusVisitsReport = exports.downloadCampusVisitsReport;
exports.downloadPipelineReport     = exports.downloadPipelineReport;
exports.downloadTemperatureReport  = exports.downloadTemperatureReport;
