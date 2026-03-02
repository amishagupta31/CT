const mongoose = require("mongoose");

const outwardSchema = new mongoose.Schema(
  {
     
    colid: {
      type: Number,
      required: [true, "colid is required"],
    },

     
    outwardType: {
      type: String,
      enum: ["vehicle", "purchase", "returnable"],
    },
    sNo:        { type: Number },
    dateTime:   { type: Date },
    gatePassNo: { type: String, trim: true },

    // ── TYPE 1 : Vehicle / Material Shifting ──────────────────────────────────
    kindlyAllowThis:         { type: String, trim: true },
    toMaterial:              { type: String, trim: true },
    shiftFrom:               { type: String, trim: true },
    shiftTo:                 { type: String, trim: true },
    totalTrip:               { type: Number },
    vehicleNumber:           { type: String, trim: true, uppercase: true },
    materialShiftingPurpose: { type: String, trim: true },

    // ── TYPE 2 : Purchase / Vendor Material ───────────────────────────────────
    descriptionOfItems:      { type: String, trim: true },
    uom:                     { type: String, trim: true },
    quantity:                { type: Number },
    vendorNameAddress:       { type: String, trim: true },
    storesICNameSign:        { type: String, trim: true },
    authorizedBy:            { type: String, trim: true },
    materialTakenByNameSign: { type: String, trim: true },
    securitySignature:       { type: String, trim: true },
    remarks:                 { type: String, trim: true },

    // ── TYPE 3 : Returnable Gate Pass ─────────────────────────────────────────
     
    units:                     { type: String, trim: true },
    partyNameAddress:          { type: String, trim: true },
    purpose:                   { type: String, trim: true },
    expectedDateOfReturn:      { type: Date },
    returnDate:                { type: Date },
    securitySignatureOnReturn: { type: String, trim: true },
  },
  {
    timestamps: true,
    collection: "outwards",
  }
);

outwardSchema.index({ colid: 1, outwardType: 1 });
outwardSchema.index({ gatePassNo: 1 });
outwardSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Outward", outwardSchema);