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
  Tabs,
  Tab,
} from "@mui/material";
import {
  Download as PrintIcon,
  Save as SaveIcon,
  LocalShipping as TruckIcon,
  ShoppingCart as PurchaseIcon,
  Replay as ReturnIcon,
} from "@mui/icons-material";
import ep1 from "../api/ep1";

const localNow = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
 
const initVehicle = {
  sNo: "",
  gatePassNo: "",
  dateTime: localNow(),
  kindlyAllowThis: "",
  toMaterial: "",
  shiftFrom: "",
  shiftTo: "",
  totalTrip: "",
  vehicleNumber: "",
  materialShiftingPurpose: "",
};

const initPurchase = {
  sNo: "",
  dateTime: localNow(),
  gatePassNo: "",
  descriptionOfItems: "",
  uom: "",
  quantity: "",
  vendorNameAddress: "",
  storesICNameSign: "",
  authorizedBy: "",
  materialTakenByNameSign: "",
  securitySignature: "",
  remarks: "",
};

const initReturnable = {
  sNo: "",
  dateTime: localNow(),
  gatePassNo: "",
  descriptionOfItems: "",
  units: "",
  quantity: "",
  partyNameAddress: "",
  storesICNameSign: "",
  authorizedBy: "",
  materialTakenByNameSign: "",
  purpose: "",
  securitySignature: "",
  expectedDateOfReturn: "",
  returnDate: "",
  securitySignatureOnReturn: "",
  remarks: "",
};
 
function printVehicle(data) {
  const w = window.open("", "_blank");
  const dateObj = data.dateTime ? new Date(data.dateTime) : null;
  const dateStr = dateObj ? dateObj.toLocaleDateString("en-IN") : "........";
  const timeStr = dateObj ? dateObj.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "........";
  w.document.write(`<!DOCTYPE html><html><head><title>Vehicle Gate Pass</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 16px; color: #000; padding: 20px; }
    .title-container { text-align: center; margin-bottom: 40px; }
    .title { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
    .subtitle { font-size: 22px; font-weight: bold; }
    
    .header-info { display: flex; justify-content: space-between; margin-bottom: 40px; font-weight: bold; font-size: 18px; }
    .header-left, .header-right { display: flex; flex-direction: column; gap: 15px; }
    .header-right { align-items: flex-start; }
    
    .body-section { display: flex; flex-direction: column; gap: 20px; font-size: 18px; font-weight: bold; margin-bottom: 60px; }
    .field-line { display: flex; align-items: baseline; }
    
    .dotted-line { border-bottom: 2px dotted #000; flex-grow: 1; margin-left: 10px; min-width: 50px; font-weight: normal; font-size: 16px; padding-left: 10px; }
    .dotted-short { border-bottom: 2px dotted #000; display: inline-block; min-width: 150px; margin-left: 10px; font-weight: normal; font-size: 16px; padding-left: 10px; }
    
    .signatures { display: flex; justify-content: space-between; margin-top: 80px; font-weight: bold; font-size: 18px; }
  </style></head><body>
    <div class="title-container">
      <div class="title">Internal Material Shifting</div>
      <div class="subtitle">Gate-Pass</div>
    </div>
    
    <div class="header-info">
      <div class="header-left">
        <div>Gate Pass No.- <span style="font-weight: normal">${data.gatePassNo}</span></div>
      </div>
      <div class="header-right">
        <div>Date: <span class="dotted-short">${dateStr}</span></div>
        <div>Time: <span class="dotted-short">${timeStr}</span></div>
      </div>
    </div>

    <div class="body-section">
      <div class="field-line">Kindly allow this</div>
      <div class="field-line">Material<span class="dotted-line">${data.toMaterial || ""}</span>to</div>
      <div class="field-line">Shift from <span class="dotted-short">${data.shiftFrom || ""}</span>to<span class="dotted-line">${data.shiftTo || ""}</span></div>
      <div class="field-line">
        <span style="white-space: nowrap">Total trip <span class="dotted-short" style="min-width: 100px;">${data.totalTrip || ""}</span></span>
        <span style="white-space: nowrap; margin-left: 15px;">Vehicle number <span class="dotted-short" style="min-width: 150px;">${data.vehicleNumber || ""}</span></span>
      </div>
    </div>

    <div class="signatures">
      <div>Signature of HOD</div>
      <div>Security Sign.</div>
    </div>
  </body></html>`);
  w.document.close();
  setTimeout(() => w.print(), 500);
}

function printPurchase(data) {
  const w = window.open("", "_blank");
  const dateObj = data.dateTime ? new Date(data.dateTime) : null;
  const dateStr = dateObj ? dateObj.toLocaleDateString("en-IN") : "........";
  const timeStr = dateObj ? dateObj.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "........";
  w.document.write(`<!DOCTYPE html><html><head><title>Purchase Gate Pass</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 16px; color: #000; padding: 20px; }
    .title-container { text-align: center; margin-bottom: 40px; }
    .title { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
    .subtitle { font-size: 22px; font-weight: bold; }

    .header-info { display: flex; justify-content: space-between; margin-bottom: 40px; font-weight: bold; font-size: 18px; }
    .header-left, .header-right { display: flex; flex-direction: column; gap: 15px; }
    .header-right { align-items: flex-start; }

    .body-section { display: flex; flex-direction: column; gap: 20px; font-size: 18px; font-weight: bold; margin-bottom: 60px; }
    .field-line { display: flex; align-items: baseline; }

    .dotted-line { border-bottom: 2px dotted #000; flex-grow: 1; margin-left: 10px; min-width: 50px; font-weight: normal; font-size: 16px; padding-left: 10px; }
    .dotted-short { border-bottom: 2px dotted #000; display: inline-block; min-width: 150px; margin-left: 10px; font-weight: normal; font-size: 16px; padding-left: 10px; }

    .signatures { display: flex; justify-content: space-between; margin-top: 80px; font-weight: bold; font-size: 18px; }
  </style></head><body>
    <div class="title-container">
      <div class="title">Purchase / Vendor Material Outward</div>
      <div class="subtitle">Gate-Pass</div>
    </div>

    <div class="header-info">
      <div class="header-left">
        <div>Gate Pass No.- <span style="font-weight: normal">${data.gatePassNo}</span></div>
      </div>
      <div class="header-right">
        <div>Date: <span class="dotted-short">${dateStr}</span></div>
        <div>Time: <span class="dotted-short">${timeStr}</span></div>
      </div>
    </div>

    <div class="body-section">
      <div class="field-line">Description of Items<span class="dotted-line">${data.descriptionOfItems || ""}</span></div>
      <div class="field-line">
        <span style="white-space: nowrap">UoM <span class="dotted-short" style="min-width: 120px;">${data.uom || ""}</span></span>
        <span style="white-space: nowrap; margin-left: 15px;">Quantity <span class="dotted-short" style="min-width: 120px;">${data.quantity || ""}</span></span>
      </div>
      <div class="field-line">Vendor Name &amp; Address<span class="dotted-line">${data.vendorNameAddress || ""}</span></div>
      <div class="field-line">Remarks<span class="dotted-line">${data.remarks || ""}</span></div>
    </div>

    <div class="signatures">
      <div>Stores I/C<br/>Name &amp; Sign</div>
      <div>Authorized By</div>
      <div>Material Taken By<br/>Name &amp; Sign</div>
      <div>Security Sign.</div>
    </div>
  </body></html>`);
  w.document.close();
  setTimeout(() => w.print(), 500);
}

function printReturnable(data) {
  const w = window.open("", "_blank");
  const dateObj = data.dateTime ? new Date(data.dateTime) : null;
  const dateStr = dateObj ? dateObj.toLocaleDateString("en-IN") : "........";
  const timeStr = dateObj ? dateObj.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "........";
  w.document.write(`<!DOCTYPE html><html><head><title>Returnable Gate Pass</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 16px; color: #000; padding: 20px; }
    .title-container { text-align: center; margin-bottom: 40px; }
    .title { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
    .subtitle { font-size: 22px; font-weight: bold; }

    .header-info { display: flex; justify-content: space-between; margin-bottom: 40px; font-weight: bold; font-size: 18px; }
    .header-left, .header-right { display: flex; flex-direction: column; gap: 15px; }
    .header-right { align-items: flex-start; }

    .body-section { display: flex; flex-direction: column; gap: 20px; font-size: 18px; font-weight: bold; margin-bottom: 60px; }
    .field-line { display: flex; align-items: baseline; }

    .dotted-line { border-bottom: 2px dotted #000; flex-grow: 1; margin-left: 10px; min-width: 50px; font-weight: normal; font-size: 16px; padding-left: 10px; }
    .dotted-short { border-bottom: 2px dotted #000; display: inline-block; min-width: 150px; margin-left: 10px; font-weight: normal; font-size: 16px; padding-left: 10px; }

    .signatures { display: flex; justify-content: space-between; margin-top: 80px; font-weight: bold; font-size: 18px; }
  </style></head><body>
    <div class="title-container">
      <div class="title">Returnable</div>
      <div class="subtitle">Gate-Pass</div>
    </div>

    <div class="header-info">
      <div class="header-left">
        <div>Gate Pass No.- <span style="font-weight: normal">${data.gatePassNo}</span></div>
      </div>
      <div class="header-right">
        <div>Date: <span class="dotted-short">${dateStr}</span></div>
        <div>Time: <span class="dotted-short">${timeStr}</span></div>
      </div>
    </div>

    <div class="body-section">
      <div class="field-line">Description of Items<span class="dotted-line">${data.descriptionOfItems || ""}</span></div>
      <div class="field-line">
        <span style="white-space: nowrap">Units <span class="dotted-short" style="min-width: 120px;">${data.units || ""}</span></span>
        <span style="white-space: nowrap; margin-left: 15px;">Quantity <span class="dotted-short" style="min-width: 120px;">${data.quantity || ""}</span></span>
      </div>
      <div class="field-line">Party Name &amp; Address<span class="dotted-line">${data.partyNameAddress || ""}</span></div>
      <div class="field-line">Purpose<span class="dotted-line">${data.purpose || ""}</span></div>
      <div class="field-line">
        <span style="white-space: nowrap">Expected Return <span class="dotted-short" style="min-width: 150px;">${data.expectedDateOfReturn || ""}</span></span>
        <span style="white-space: nowrap; margin-left: 15px;">Return Date <span class="dotted-short" style="min-width: 150px;">${data.returnDate || ""}</span></span>
      </div>
      <div class="field-line">Remarks<span class="dotted-line">${data.remarks || ""}</span></div>
    </div>

    <div class="signatures">
      <div>Stores I/C<br/>Name &amp; Sign</div>
      <div>Authorized By</div>
      <div>Material Taken By<br/>Name &amp; Sign</div>
      <div>Security Sign.<br/>(Out)</div>
      <div>Security Sign.<br/>(Return)</div>
    </div>
  </body></html>`);
  w.document.close();
  setTimeout(() => w.print(), 500);
}
 
export default function OutwardEntryForm() {
  const [tab, setTab]           = useState(0);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [success, setSuccess]   = useState("");
  const [lastEntry, setLastEntry] = useState(null);

  const [vehicleForm, setVehicleForm]       = useState(initVehicle);
  const [purchaseForm, setPurchaseForm]     = useState(initPurchase);
  const [returnableForm, setReturnableForm] = useState(initReturnable);
 
  const handleChange = (setter) => (e) => {
    const { name, value } = e.target;
    setter((prev) => ({ ...prev, [name]: value }));
  };
 
  const handleSubmit = (formData, outwardType, resetFn) => async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const payload = { ...formData, colid: Number(global1.colid), outwardType };
      const response = await ep1.post("/api/v2/outward-entry", payload);
      if (response.data.success) {
        setLastEntry(response.data.data);
        setSuccess("Outward gate pass created successfully!");
        resetFn();
      } else {
        setError(response.data.message || "Failed to create entry.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Error submitting form.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      
      <Paper elevation={0} sx={{ p: 3, mb: 3, backgroundColor: "#f8f9fa" }}>
        <Box display="flex" alignItems="center" gap={2}>
          <TruckIcon sx={{ fontSize: 40, color: "#e65100" }} />
          <Box>
            <Typography variant="h5" fontWeight="bold">
              Outward Entry Form
            </Typography>
             
          </Box>
        </Box>
      </Paper>

      {error   && <Alert severity="error"   sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess("")}>{success}</Alert>}
 
      <Tabs
        value={tab}
        onChange={(_, v) => { setTab(v); setError(""); setSuccess(""); }}
        sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
      >
        <Tab icon={<TruckIcon />}    iconPosition="start" label="Type 1 — Vehicle Shifting"  />
        <Tab icon={<PurchaseIcon />} iconPosition="start" label="Type 2 — Purchase / Vendor" />
        <Tab icon={<ReturnIcon />}   iconPosition="start" label="Type 3 — Returnable Pass"   />
      </Tabs>

      {/* ═══════════════════════════════════════════════════════════════════════
          FORM 1 — Vehicle / Material Shifting
      ═══════════════════════════════════════════════════════════════════════ */}
      {tab === 0 && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <form onSubmit={handleSubmit(vehicleForm, "vehicle", () => setVehicleForm(initVehicle))}>
              <Grid container spacing={2}>

                 
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Gate Pass No." name="gatePassNo"
                    value={vehicleForm.gatePassNo} onChange={handleChange(setVehicleForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth type="datetime-local" label="Date / Time" name="dateTime"
                    value={vehicleForm.dateTime} onChange={handleChange(setVehicleForm)}
                    InputLabelProps={{ shrink: true }} />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField fullWidth label="Kindly Allow This" name="kindlyAllowThis"
                    value={vehicleForm.kindlyAllowThis} onChange={handleChange(setVehicleForm)} />
                </Grid>

                <Grid item xs={12} sm={6} md={4}>
                  <TextField fullWidth label="To Material" name="toMaterial"
                    value={vehicleForm.toMaterial} onChange={handleChange(setVehicleForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Shift From" name="shiftFrom"
                    value={vehicleForm.shiftFrom} onChange={handleChange(setVehicleForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Shift To" name="shiftTo"
                    value={vehicleForm.shiftTo} onChange={handleChange(setVehicleForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={2}>
                  <TextField fullWidth type="number" label="Total Trip" name="totalTrip"
                    value={vehicleForm.totalTrip} onChange={handleChange(setVehicleForm)} />
                </Grid>

                <Grid item xs={12} sm={6} md={4}>
                  <TextField fullWidth label="Vehicle Number" name="vehicleNumber"
                    value={vehicleForm.vehicleNumber} onChange={handleChange(setVehicleForm)} />
                </Grid>
                <Grid item xs={12} md={8}>
                  <TextField fullWidth label="Material Shifting Purpose" name="materialShiftingPurpose"
                    value={vehicleForm.materialShiftingPurpose} onChange={handleChange(setVehicleForm)} />
                </Grid>

              </Grid>
              <Divider sx={{ my: 3 }} />
              <Box display="flex" gap={2} justifyContent="flex-end">
                <Button variant="outlined" color="secondary" startIcon={<PrintIcon />}
                  onClick={() => printVehicle(lastEntry?.outwardType === "vehicle" ? lastEntry : vehicleForm)}>
                  Print Pass
                </Button>
                <Button type="submit" variant="contained" color="warning" disabled={loading}
                  startIcon={loading ? <CircularProgress size={20} /> : <SaveIcon />}>
                  {loading ? "Saving..." : "Save Entry"}
                </Button>
              </Box>
            </form>
          </CardContent>
        </Card>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          FORM 2 — Purchase / Vendor Material
      ═══════════════════════════════════════════════════════════════════════ */}
      {tab === 1 && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <form onSubmit={handleSubmit(purchaseForm, "purchase", () => setPurchaseForm(initPurchase))}>
              <Grid container spacing={2}>

                 
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth type="datetime-local" label="Date / Time" name="dateTime"
                    value={purchaseForm.dateTime} onChange={handleChange(setPurchaseForm)}
                    InputLabelProps={{ shrink: true }} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Gate Pass No." name="gatePassNo"
                    value={purchaseForm.gatePassNo} onChange={handleChange(setPurchaseForm)} />
                </Grid>

                <Grid item xs={12} md={8}>
                  <TextField fullWidth required label="Description of Items" name="descriptionOfItems"
                    value={purchaseForm.descriptionOfItems} onChange={handleChange(setPurchaseForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={2}>
                  <TextField fullWidth label="UoM" name="uom"
                    value={purchaseForm.uom} onChange={handleChange(setPurchaseForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={2}>
                  <TextField fullWidth type="number" label="Quantity" name="quantity"
                    value={purchaseForm.quantity} onChange={handleChange(setPurchaseForm)} inputProps={{ min: 0 }} />
                </Grid>

                <Grid item xs={12} md={6}>
                  <TextField fullWidth label="Vendor Name & Address" name="vendorNameAddress"
                    value={purchaseForm.vendorNameAddress} onChange={handleChange(setPurchaseForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Stores I/C Name & Sign" name="storesICNameSign"
                    value={purchaseForm.storesICNameSign} onChange={handleChange(setPurchaseForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Authorized By" name="authorizedBy"
                    value={purchaseForm.authorizedBy} onChange={handleChange(setPurchaseForm)} />
                </Grid>

                <Grid item xs={12} sm={6} md={4}>
                  <TextField fullWidth label="Material Taken By (Name & Sign)" name="materialTakenByNameSign"
                    value={purchaseForm.materialTakenByNameSign} onChange={handleChange(setPurchaseForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <TextField fullWidth label="Security Signature" name="securitySignature"
                    value={purchaseForm.securitySignature} onChange={handleChange(setPurchaseForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <TextField fullWidth label="Remarks" name="remarks"
                    value={purchaseForm.remarks} onChange={handleChange(setPurchaseForm)} />
                </Grid>

              </Grid>
              <Divider sx={{ my: 3 }} />
              <Box display="flex" gap={2} justifyContent="flex-end">
                <Button variant="outlined" color="secondary" startIcon={<PrintIcon />}
                  onClick={() => printPurchase(lastEntry?.outwardType === "purchase" ? lastEntry : purchaseForm)}>
                  Print Pass
                </Button>
                <Button type="submit" variant="contained" color="success" disabled={loading}
                  startIcon={loading ? <CircularProgress size={20} /> : <SaveIcon />}>
                  {loading ? "Saving..." : "Save Entry"}
                </Button>
              </Box>
            </form>
          </CardContent>
        </Card>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          FORM 3 — Returnable Gate Pass
      ═══════════════════════════════════════════════════════════════════════ */}
      {tab === 2 && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <form onSubmit={handleSubmit(returnableForm, "returnable", () => setReturnableForm(initReturnable))}>
              <Grid container spacing={2}>

                 
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth type="datetime-local" label="Date / Time" name="dateTime"
                    value={returnableForm.dateTime} onChange={handleChange(setReturnableForm)}
                    InputLabelProps={{ shrink: true }} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Gate Pass No." name="gatePassNo"
                    value={returnableForm.gatePassNo} onChange={handleChange(setReturnableForm)} />
                </Grid>

                <Grid item xs={12} md={8}>
                  <TextField fullWidth required label="Description of Items" name="descriptionOfItems"
                    value={returnableForm.descriptionOfItems} onChange={handleChange(setReturnableForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={2}>
                  <TextField fullWidth label="Units" name="units"
                    value={returnableForm.units} onChange={handleChange(setReturnableForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={2}>
                  <TextField fullWidth type="number" label="Quantity" name="quantity"
                    value={returnableForm.quantity} onChange={handleChange(setReturnableForm)} inputProps={{ min: 0 }} />
                </Grid>

                <Grid item xs={12} md={6}>
                  <TextField fullWidth label="Party Name & Address" name="partyNameAddress"
                    value={returnableForm.partyNameAddress} onChange={handleChange(setReturnableForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Stores I/C Name & Sign" name="storesICNameSign"
                    value={returnableForm.storesICNameSign} onChange={handleChange(setReturnableForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Authorized By" name="authorizedBy"
                    value={returnableForm.authorizedBy} onChange={handleChange(setReturnableForm)} />
                </Grid>

                <Grid item xs={12} sm={6} md={4}>
                  <TextField fullWidth label="Material Taken By (Name & Sign)" name="materialTakenByNameSign"
                    value={returnableForm.materialTakenByNameSign} onChange={handleChange(setReturnableForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <TextField fullWidth label="Purpose" name="purpose"
                    value={returnableForm.purpose} onChange={handleChange(setReturnableForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <TextField fullWidth label="Security Signature (Out)" name="securitySignature"
                    value={returnableForm.securitySignature} onChange={handleChange(setReturnableForm)} />
                </Grid>

                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth type="date" label="Expected Date of Return" name="expectedDateOfReturn"
                    value={returnableForm.expectedDateOfReturn} onChange={handleChange(setReturnableForm)}
                    InputLabelProps={{ shrink: true }} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth type="date" label="Return Date" name="returnDate"
                    value={returnableForm.returnDate} onChange={handleChange(setReturnableForm)}
                    InputLabelProps={{ shrink: true }} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Security Signature (Return)" name="securitySignatureOnReturn"
                    value={returnableForm.securitySignatureOnReturn} onChange={handleChange(setReturnableForm)} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <TextField fullWidth label="Remarks" name="remarks"
                    value={returnableForm.remarks} onChange={handleChange(setReturnableForm)} />
                </Grid>

              </Grid>
              <Divider sx={{ my: 3 }} />
              <Box display="flex" gap={2} justifyContent="flex-end">
                <Button variant="outlined" color="secondary" startIcon={<PrintIcon />}
                  onClick={() => printReturnable(lastEntry?.outwardType === "returnable" ? lastEntry : returnableForm)}>
                  Print Pass
                </Button>
                <Button type="submit" variant="contained" color="secondary" disabled={loading}
                  startIcon={loading ? <CircularProgress size={20} /> : <SaveIcon />}>
                  {loading ? "Saving..." : "Save Entry"}
                </Button>
              </Box>
            </form>
          </CardContent>
        </Card>
      )}
    </Container>
  );
}