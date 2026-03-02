import React, { useState } from "react";
import global1 from "./global1";
import {
  Box,
  Button,
  Container,
  Typography,
  TextField,
  Card,
  CardContent,
  Grid,
  Paper,
  Alert,
  CircularProgress,
  Divider,
} from "@mui/material";
import { Download as PrintIcon, Save as SaveIcon, Assignment as AssignmentIcon } from "@mui/icons-material";
import ep1 from "../api/ep1";  
const localNow = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function InwardEntryForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [lastEntry, setLastEntry] = useState(null);

  const [formData, setFormData] = useState({
    universityName: "",
    sNo: "",
    dateTime: localNow(),
    descriptionOfItems: "",
    units: "",
    quantity: "",
    dcInvoiceNo: "",
    poIndentNo: "",
    challanBillAmount: "",
    supplierNameAddress: "",
    vehicleNoLrNo: "",
    deliveryPersonNameContact: "",
    storeICNameSign: "",
    gateSecurityName: "",
    soSignature: "",
    remarks: "",
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const payload = { ...formData, colid: Number(global1.colid) };
      const response = await ep1.post("/api/v2/inward-entry", payload);
      if (response.data.success) {
        setLastEntry(payload);
        setSuccess("Inward entry created successfully!");
        setFormData({
          universityName: "",
          sNo: "",
          dateTime: localNow(),
          descriptionOfItems: "",
          units: "",
          quantity: "",
          dcInvoiceNo: "",
          poIndentNo: "",
          challanBillAmount: "",
          supplierNameAddress: "",
          vehicleNoLrNo: "",
          deliveryPersonNameContact: "",
          storeICNameSign: "",
          gateSecurityName: "",
          soSignature: "",
          remarks: "",
        });
      } else {
        setError(response.data.message || "Failed to create entry.");
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || "Error submitting form. Please check the values.");
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    const data = lastEntry || formData;

    const dateObj = data.dateTime ? new Date(data.dateTime) : null;
    const dateStr = dateObj
      ? dateObj.toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" })
      : "........................";
    const timeStr = dateObj
      ? dateObj.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })
      : "........................";

    const passBlock = `
      <div class="pass">
        <div class="title">Gate Inward Register</div>
        <div class="subtitle">${data.universityName || 'Name of the University'}</div>

        <div class="row-space-between first-row">
          <div class="field-inline"><span class="label">Gate Inward No.:</span> <span class="value">${data.sNo || '........................'}</span></div>
          <div class="right-block">
            <div class="field-inline"><span class="label">Date:</span> <span class="value dotted">${dateStr}</span></div>
            <div class="field-inline"><span class="label">Time:</span> <span class="value dotted">${timeStr}</span></div>
          </div>
        </div>

        <div class="section">
          <div class="field-line"><span class="label">Description of Items:</span> <span class="value dotted-line">${data.descriptionOfItems || ''}</span></div>
          <div class="field-line">
            <span class="label">Quantity:</span> <span class="value dotted-short">${data.quantity || ''}</span>
            &nbsp;&nbsp;
            <span class="label">Units:</span> <span class="value dotted-short">${data.units || ''}</span>
            &nbsp;&nbsp;
            <span class="label">Challan/Bill Amt:</span> <span class="value dotted-short">${data.challanBillAmount || ''}</span>
          </div>
          <div class="field-line"><span class="label">DC / Invoice No.:</span> <span class="value dotted-line">${data.dcInvoiceNo || ''}</span></div>
          <div class="field-line"><span class="label">PO / Indent No.:</span> <span class="value dotted-line">${data.poIndentNo || ''}</span></div>
          <div class="field-line"><span class="label">Supplier Name &amp; Address:</span> <span class="value dotted-line">${data.supplierNameAddress || ''}</span></div>
          <div class="field-line">
            <span class="label">Vehicle No &amp; LR No.:</span> <span class="value dotted-line">${data.vehicleNoLrNo || ''}</span>
          </div>
          <div class="field-line"><span class="label">Delivery Person &amp; Contact:</span> <span class="value dotted-line">${data.deliveryPersonNameContact || ''}</span></div>
          <div class="field-line"><span class="label">Remarks:</span> <span class="value dotted-line">${data.remarks || ''}</span></div>
        </div>

        <div class="signatures">
          <div class="sig-box">
            <div class="sig-line"></div>
            <div class="sig-label">Store I/C Name &amp; Sign<br/><span class="sig-value">${data.storeICNameSign || ''}</span></div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div class="sig-label">Gate Security Name<br/><span class="sig-value">${data.gateSecurityName || ''}</span></div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div class="sig-label">SO Signature<br/><span class="sig-value">${data.soSignature || ''}</span></div>
          </div>
        </div>
      </div>
    `;


    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Gate Inward Pass</title>
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: Arial, sans-serif; font-size: 11px; color: #000; }

          .pass {
            border: 1px solid #000;
            padding: 16px 20px;
            margin-bottom: 10px;
            page-break-inside: avoid;
          }

          .title {
            font-size: 16px;
            font-weight: bold;
            text-align: center;
            margin-bottom: 2px;
          }
          .subtitle {
            font-size: 12px;
            font-weight: bold;
            text-align: center;
            margin-bottom: 14px;
          }

          .first-row {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 14px;
          }
          .right-block { text-align: right; }

          .field-inline {
            margin-bottom: 4px;
          }

          .section { margin-bottom: 14px; }

          .field-line {
            margin-bottom: 6px;
            line-height: 1.6;
          }

          .label { font-weight: bold; }

          .value { }

          .dotted {
            border-bottom: 1px dotted #000;
            display: inline-block;
            min-width: 120px;
            padding-bottom: 1px;
          }
          .dotted-short {
            border-bottom: 1px dotted #000;
            display: inline-block;
            min-width: 80px;
            padding-bottom: 1px;
          }
          .dotted-line {
            border-bottom: 1px dotted #000;
            display: inline-block;
            min-width: 260px;
            padding-bottom: 1px;
          }

          .signatures {
            display: flex;
            justify-content: space-between;
            margin-top: 24px;
          }
          .sig-box {
            text-align: center;
            width: 30%;
          }
          .sig-line {
            border-bottom: 1px solid #000;
            height: 30px;
            margin-bottom: 4px;
          }
          .sig-label { font-weight: bold; font-size: 10px; }
          .sig-value { font-weight: normal; font-style: italic; }

          .divider {
            border: none;
            border-top: 2px dashed #aaa;
            margin: 10px 0;
          }
        </style>
      </head>
      <body>
        ${passBlock}
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };


  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Paper elevation={0} sx={{ p: 3, mb: 3, backgroundColor: "#f8f9fa" }}>
        <Box display="flex" alignItems="center" gap={2}>
          <AssignmentIcon sx={{ fontSize: 40, color: "#1976d2" }} />
          <Box>
            <Typography variant="h5" fontWeight="bold">
              Inward Entry Form
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Add new inward details to the register and print the receipt
            </Typography>
          </Box>
        </Box>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess("")}>
          {success}
        </Alert>
      )}

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <Grid container spacing={2}>
              
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  label="University Name"
                  name="universityName"
                  value={formData.universityName}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  required
                  type="number"
                  label="S.No / Gate Inward No."
                  name="sNo"
                  value={formData.sNo}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  required
                  type="datetime-local"
                  label="Date / Time"
                  name="dateTime"
                  value={formData.dateTime}
                  onChange={handleInputChange}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

 
              <Grid item xs={12} sm={6} md={6}>
                <TextField
                  fullWidth
                  required
                  label="Description of Items"
                  name="descriptionOfItems"
                  value={formData.descriptionOfItems}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  label="Units"
                  name="units"
                  value={formData.units}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  required
                  type="number"
                  label="Quantity"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleInputChange}
                  inputProps={{ min: 0 }}
                />
              </Grid>

 
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  label="DC / Invoice No."
                  name="dcInvoiceNo"
                  value={formData.dcInvoiceNo}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  label="PO / Indent No."
                  name="poIndentNo"
                  value={formData.poIndentNo}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  type="number"
                  label="Challan / Bill Amount"
                  name="challanBillAmount"
                  value={formData.challanBillAmount}
                  onChange={handleInputChange}
                  inputProps={{ min: 0 }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  label="Supplier Name & Address"
                  name="supplierNameAddress"
                  value={formData.supplierNameAddress}
                  onChange={handleInputChange}
                />
              </Grid>

 
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  label="Vehicle No & LR No."
                  name="vehicleNoLrNo"
                  value={formData.vehicleNoLrNo}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField
                  fullWidth
                  label="Delivery Person Name & Contact No."
                  name="deliveryPersonNameContact"
                  value={formData.deliveryPersonNameContact}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={5}>
                <TextField
                  fullWidth
                  label="Store I/C Name & Sign"
                  name="storeICNameSign"
                  value={formData.storeICNameSign}
                  onChange={handleInputChange}
                />
              </Grid>

 
              <Grid item xs={12} sm={6} md={4}>
                <TextField
                  fullWidth
                  label="Gate Security Name"
                  name="gateSecurityName"
                  value={formData.gateSecurityName}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField
                  fullWidth
                  label="SO Signature"
                  name="soSignature"
                  value={formData.soSignature}
                  onChange={handleInputChange}
                />
              </Grid>
              <Grid item xs={12} sm={12} md={4}>
                <TextField
                  fullWidth
                  label="Remarks"
                  name="remarks"
                  value={formData.remarks}
                  onChange={handleInputChange}
                />
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            <Box display="flex" gap={2} justifyContent="flex-end">
              <Button
                variant="outlined"
                color="secondary"
                onClick={handlePrint}
                startIcon={<PrintIcon />}
              >
                Print Entry
              </Button>
              <Button
                type="submit"
                variant="contained"
                color="primary"
                disabled={loading}
                startIcon={loading ? <CircularProgress size={20} /> : <SaveIcon />}
              >
                {loading ? "Saving..." : "Save Entry"}
              </Button>
            </Box>
          </form>
        </CardContent>
      </Card>
    </Container>
  );
}
