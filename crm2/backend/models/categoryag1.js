// const mongoose = require('mongoose');

// const categorydsschema = new mongoose.Schema({
//     colid: {
//         type: Number,
//         required: true
//     },
//     category_name: {
//         type: String,
//         required: true  // Nursing / Law / Design / Science / Engineering
//     },
//     category_code: {
//         type: String,
//         required: true,
//         unique: true
//     },
//     counsellors: [{
//         counsellor_email: String,  // Email of counsellor
//         counsellor_name: String,
//         is_active: {
//             type: String,
//             default: 'Yes'
//         }
//     }],
//     description: {
//         type: String
//     },
//     is_active: {
//         type: String,
//         default: 'Yes'
//     },
//     created_by: {
//         type: String  // Admin email
//     }
// }, {
//     timestamps: true
// });

// const categoryds = mongoose.model('categoryds', categorydsschema);
// module.exports = categoryds;
const mongoose = require('mongoose');

// ─── Sub-schema: Education Qualification ────────────────────────────────────
const educationQualificationSchema = new mongoose.Schema(
    {
        qualification_name: {
            type: String,
            required: true,   // e.g. "after_12th_ug"  (internal key / slug)
        },
        qualification_label: {
            type: String,
            required: true,   // e.g. "After 12th (UG Programs)"  (display label)
        },
        is_active: {
            type: String,
            enum: ['Yes', 'No'],
            default: 'Yes',
        },
        created_by: {
            type: String,     // Admin / counsellor email who added this entry
        },
    },
    {
        timestamps: true,     // createdAt / updatedAt per qualification entry
        _id: true,            // keeps individual _id so frontend can delete by qr-style id
    }
);

// ─── Sub-schema: Counsellor ──────────────────────────────────────────────────
const counsellorSchema = new mongoose.Schema(
    {
        counsellor_email: String,
        counsellor_name: String,
        is_active: {
            type: String,
            default: 'Yes',
        },
    },
    { _id: true }
);

// ─── Main Schema: Category ───────────────────────────────────────────────────
const categorydsschema = new mongoose.Schema(
    {
        colid: {
            type: Number,
            required: true,
        },

        // ── Core category fields ─────────────────────────────────────────────
        category_name: {
            type: String,
            required: true,   // e.g. Nursing / Law / Design / Science / Engineering
        },
        category_code: {
            type: String,
            required: true,
            unique: true,
        },
        description: {
            type: String,
        },
        is_active: {
            type: String,
            default: 'Yes',
        },
        created_by: {
            type: String,     // Admin email
        },

        // ── Counsellors (existing) ───────────────────────────────────────────
        counsellors: [counsellorSchema],

        // ── Education Qualifications ─────────────────────────────────────────
        // Mirrors the frontend fields:
        //   qualification_name  → internal key  (e.g. "after_12th_ug")
        //   qualification_label → display label (e.g. "After 12th (UG Programs)")
        //
        // API routes expected by the frontend:
        //   POST  /api/v2/createeducationqualificationds   → push to this array
        //   GET   /api/v2/getalleducationqualificationsds  → return this array
        //   GET   /api/v2/deleteeducationqualificationds/:id → pull by sub-doc _id
        education_qualifications: [educationQualificationSchema],
    },
    {
        timestamps: true,   // createdAt / updatedAt for the category document
    }
);

const categoryds = mongoose.models.categoryds || mongoose.model('categoryds', categorydsschema);
module.exports = categoryds;