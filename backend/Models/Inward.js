const mongoose = require('mongoose');

const inwardEntrySchema = new mongoose.Schema(
  {
    colid: {
      type: Number,
      required: [true, 'colid is required'],
      trim: true,
      index: true,
    },
    universityName: {
      type: String,
      trim: true,
    },
    sNo: {
      type: Number,
      required: [false, 'S.No / Gate Inward No. is required'],
    },
    dateTime: {
      type: Date,
      required: [false, 'Date/Time is required'],
    },
    descriptionOfItems: {
      type: String,
      required: [false, 'Description of Items is required'],
      trim: true,
    },
    units: {
      type: String,
      trim: true,
    },
    quantity: {
      type: Number,
      required: [false, 'Quantity is required'],
      min: [0, 'Quantity cannot be negative'],
    },
    dcInvoiceNo: {
      type: String,
      trim: true,
    },
    poIndentNo: {
      type: String,
      trim: true,
    },
    challanBillAmount: {
      type: Number,
      min: [0, 'Amount cannot be negative'],
    },
    supplierNameAddress: {
      type: String,
      trim: true,
    },
    vehicleNoLrNo: {
      type: String,
      trim: true,
    },
    deliveryPersonNameContact: {
      type: String,
      trim: true,
    },
    storeICNameSign: {
      type: String,
      trim: true,
    },
    gateSecurityName: {
      type: String,
      trim: true,
    },
    soSignature: {
      type: String,
      trim: true,
    },
    remarks: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

 
inwardEntrySchema.index({ colid: 1, sNo: 1 }, { unique: true });

module.exports = mongoose.model('InwardEntry', inwardEntrySchema);