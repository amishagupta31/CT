import React, { useState, useEffect } from "react";
import {
    Container,
    Box,
    Typography,
    Button,
    Paper,
    Grid,
    Card,
    CardContent,
    CardActions,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    IconButton,
    MenuItem,
    Alert,
    Snackbar,
    Chip,
    List,
    ListItem,
    ListItemText,
    ListItemSecondaryAction,
    Divider,
} from "@mui/material";
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    ArrowBack as BackIcon,
    QrCode as QrCodeIcon,
    Link as LinkIcon,
    Download as DownloadIcon,
    Close as CloseIcon,
    School as SchoolIcon,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import ep1 from "../api/ep1";
import global1 from "./global1";
import { encryptData } from "../utils/encryption";
import QRCode from "qrcode";

// All starred (*) form fields — defined outside component so useState can reference it
const defaultFormFields = [
    { field_name: "name", field_label: "Full Name", field_type: "text", is_required: true },
    { field_name: "phone", field_label: "Phone Number", field_type: "tel", is_required: true },
    { field_name: "email", field_label: "Email", field_type: "email", is_required: true },
    { field_name: "state", field_label: "State", field_type: "text", is_required: true },
    { field_name: "city", field_label: "City", field_type: "text", is_required: true },
    { field_name: "area", field_label: "Area", field_type: "text", is_required: true },
    { field_name: "course_interested", field_label: "Course Interested", field_type: "select", is_required: true },
    { field_name: "source", field_label: "Source", field_type: "select", is_required: false },
];

const UnifiedLandingPageds = () => {
    const navigate = useNavigate();
    const [landingPages, setLandingPages] = useState([]);
    const [sources, setSources] = useState([]);
    const [openDialog, setOpenDialog] = useState(false);
    const [editMode, setEditMode] = useState(false);
    const [currentPage, setCurrentPage] = useState(null);
    const [openQrDialog, setOpenQrDialog] = useState(false);
    const [openQrListDialog, setOpenQrListDialog] = useState(false);
    const [selectedPage, setSelectedPage] = useState(null);
    const [qrFormData, setQrFormData] = useState({
        qr_name: "",
        source: "",
    });
    const [generatedQr, setGeneratedQr] = useState("");
    const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

    // Education Qualification state
    const [educationQualifications, setEducationQualifications] = useState([]);
    const [openEduDialog, setOpenEduDialog] = useState(false);
    const [eduFormData, setEduFormData] = useState({ qualification_name: "", qualification_label: "" });
    const [formData, setFormData] = useState({
        page_name: "",
        page_slug: "",
        headline: "",
        subheadline: "",
        description: "",
        image_url: "",
        cta_button_text: "",
        form_fields: defaultFormFields,
    });

    // Available CRM fields
    const availableCRMFields = [
        { field_name: "name", field_label: "Full Name", field_type: "text" },
        { field_name: "phone", field_label: "Phone Number", field_type: "tel" },
        { field_name: "email", field_label: "Email", field_type: "email" },
        { field_name: "state", field_label: "State", field_type: "text" },
        { field_name: "city", field_label: "City", field_type: "text" },
        { field_name: "area", field_label: "Area", field_type: "text" },
        { field_name: "education_qualification", field_label: "Education Qualification", field_type: "select" },
        { field_name: "course_interested", field_label: "Course Interested", field_type: "select" },
        { field_name: "source", field_label: "Source", field_type: "select" },
    ];



    useEffect(() => {
        fetchLandingPages();
        fetchSources();
        fetchEducationQualifications();
    }, []);

    const fetchLandingPages = async () => {
        try {
            const res = await ep1.get("/api/v2/getallunifiedlandingpagesds", {
                params: { colid: global1.colid },
            });
            setLandingPages(res.data.data);
        } catch (err) {
            console.error("Error fetching unified landing pages:", err);
            showSnackbar("Failed to fetch unified landing pages", "error");
        }
    };

    const fetchSources = async () => {
        try {
            const res = await ep1.get("/api/v2/getallsourcesds", {
                params: { colid: global1.colid },
            });
            setSources(res.data.data);
        } catch (err) {
            console.error("Error fetching sources:", err);
        }
    };

    const fetchEducationQualifications = async () => {
        try {
            const res = await ep1.get("/api/v2/getalleducationqualificationsds", {
                params: { colid: global1.colid },
            });
            setEducationQualifications(res.data.data);
        } catch (err) {
            console.error("Error fetching education qualifications:", err);
        }
    };

    const handleCreateEducationQualification = async () => {
        if (!eduFormData.qualification_name || !eduFormData.qualification_label) {
            showSnackbar("Please fill both fields", "error");
            return;
        }
        try {
            await ep1.post("/api/v2/createeducationqualificationds", {
                qualification_name: eduFormData.qualification_name,
                qualification_label: eduFormData.qualification_label,
                colid: global1.colid,
                user: global1.user,
            });
            showSnackbar("Education qualification added successfully", "success");
            setEduFormData({ qualification_name: "", qualification_label: "" });
            fetchEducationQualifications();
        } catch (err) {
            console.error("Error creating education qualification:", err);
            showSnackbar("Failed to add education qualification", "error");
        }
    };

    const handleDeleteEducationQualification = async (id) => {
        if (window.confirm("Are you sure you want to delete this qualification?")) {
            try {
                await ep1.get(`/api/v2/deleteeducationqualificationds/${id}`);
                showSnackbar("Education qualification deleted successfully", "success");
                fetchEducationQualifications();
            } catch (err) {
                console.error("Error deleting education qualification:", err);
                showSnackbar("Failed to delete education qualification", "error");
            }
        }
    };

    const generateSlug = (pageName) => {
        const random = Math.random().toString(36).substring(2, 8);
        const nameSlug = pageName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
        return `${nameSlug}-${random}`;
    };

    const generateUrl = (slug, source = null) => {
        const currentUrl = "http://localhost:3001";
        const encryptedData = encryptData({
            colid: global1.colid,
            user: global1.user
        });

        let url = `${currentUrl}/unified-landing/${slug}?data=${encryptedData}`;
        if (source) {
            url += `&source=${encodeURIComponent(source)}`;
        }
        return url;
    };

    const handleOpenDialog = (page = null) => {
        if (page) {
            setEditMode(true);
            setCurrentPage(page);
            setFormData({
                page_name: page.page_name,
                page_slug: page.page_slug,

                headline: page.page_content?.headline || "",
                subheadline: page.page_content?.subheadline || "",
                description: page.page_content?.description || "",
                image_url: page.page_content?.image_url || "",
                cta_button_text: page.page_content?.cta_button_text || "",
                form_fields: page.form_fields?.length > 0 ? page.form_fields : defaultFormFields,
            });
        } else {
            setEditMode(false);
            setCurrentPage(null);
            setFormData({
                page_name: "",
                page_slug: "",
                headline: "",
                subheadline: "",
                description: "",
                image_url: "",
                cta_button_text: "",
                form_fields: defaultFormFields,
            });
        }
        setOpenDialog(true);
    };

    const handleCloseDialog = () => {
        setOpenDialog(false);
    };

    const handleSubmit = async () => {
        try {
            const slug = formData.page_slug || generateSlug(formData.page_name);
            const pageUrl = generateUrl(slug);

            const payload = {
                page_name: formData.page_name,
                page_slug: slug,
                page_url: pageUrl,
                // category: formData.category,
                page_content: {
                    headline: formData.headline,
                    subheadline: formData.subheadline,
                    description: formData.description,
                    image_url: formData.image_url,
                    cta_button_text: formData.cta_button_text,
                },
                form_fields: formData.form_fields,
                colid: global1.colid,
                created_by: global1.user,
            };

            if (editMode) {
                await ep1.post("/api/v2/updateunifiedlandingpageds", payload, {
                    params: { id: currentPage._id },
                });
                showSnackbar("Unified Landing page updated successfully", "success");
            } else {
                await ep1.post("/api/v2/createunifiedlandingpageds", payload);
                showSnackbar("Unified Landing page created successfully", "success");
            }

            fetchLandingPages();
            handleCloseDialog();
        } catch (err) {
            console.error("Error saving unified landing page:", err);
            showSnackbar("Failed to save unified landing page", "error");
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm("Are you sure you want to delete this unified landing page?")) {
            try {
                await ep1.get(`/api/v2/deleteunifiedlandingpageds/${id}`);
                showSnackbar("Unified Landing page deleted successfully", "success");
                fetchLandingPages();
            } catch (err) {
                console.error("Error deleting unified landing page:", err);
                showSnackbar("Failed to delete unified landing page", "error");
            }
        }
    };

    // QR Code Management
    const handleOpenQrDialog = (page) => {
        setSelectedPage(page);
        setQrFormData({ qr_name: "", source: "" });
        setGeneratedQr("");
        setOpenQrDialog(true);
    };

    const handleGenerateQr = async () => {
        if (!qrFormData.qr_name || !qrFormData.source) {
            showSnackbar("Please fill QR name and source", "error");
            return;
        }

        try {
            const qrUrl = generateUrl(selectedPage.page_slug, qrFormData.source);
            const qrDataUrl = await QRCode.toDataURL(qrUrl, {
                width: 300,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF'
                }
            });

            setGeneratedQr(qrDataUrl);
        } catch (err) {
            console.error("Error generating QR code:", err);
            showSnackbar("Failed to generate QR code", "error");
        }
    };

    const handleSaveQr = async () => {
        if (!generatedQr) {
            showSnackbar("Please generate QR code first", "error");
            return;
        }

        try {
            await ep1.post("/api/v2/addunifiedqrcodeds", {
                qr_name: qrFormData.qr_name,
                source: qrFormData.source,
                qr_data_url: generatedQr,
            }, {
                params: { id: selectedPage._id },
            });

            showSnackbar("QR code saved successfully", "success");
            setOpenQrDialog(false);
            setGeneratedQr("");
            setQrFormData({ qr_name: "", source: "" });
            fetchLandingPages();
        } catch (err) {
            console.error("Error saving QR code:", err);
            showSnackbar("Failed to save QR code", "error");
        }
    };

    const handleViewQrCodes = (page) => {
        setSelectedPage(page);
        setOpenQrListDialog(true);
    };

    const handleDeleteQr = async (qrId) => {
        if (window.confirm("Are you sure you want to delete this QR code?")) {
            try {
                await ep1.get("/api/v2/deleteunifiedqrcodeds", {
                    params: { id: selectedPage._id, qr_id: qrId },
                });
                showSnackbar("QR code deleted successfully", "success");
                fetchLandingPages();
                // Update selected page
                const updatedPage = landingPages.find(p => p._id === selectedPage._id);
                setSelectedPage(updatedPage);
            } catch (err) {
                console.error("Error deleting QR code:", err);
                showSnackbar("Failed to delete QR code", "error");
            }
        }
    };

    const handleDownloadQr = (qrDataUrl, qrName) => {
        const link = document.createElement('a');
        link.href = qrDataUrl;
        link.download = `${qrName}.png`;
        link.click();
    };

    const showSnackbar = (message, severity) => {
        setSnackbar({ open: true, message, severity });
    };

    const handleAddFormField = (field) => {
        const exists = formData.form_fields.some(f => f.field_name === field.field_name);
        if (!exists) {
            setFormData({
                ...formData,
                form_fields: [...formData.form_fields, { ...field, is_required: false }]
            });
        }
    };

    const handleRemoveFormField = (fieldName) => {
        setFormData({
            ...formData,
            form_fields: formData.form_fields.filter(f => f.field_name !== fieldName)
        });
    };

    const handleToggleRequired = (fieldName) => {
        setFormData({
            ...formData,
            form_fields: formData.form_fields.map(f =>
                f.field_name === fieldName ? { ...f, is_required: !f.is_required } : f
            )
        });
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text);
        showSnackbar("URL copied to clipboard", "success");
    };

    return (
        <Container maxWidth="xl" sx={{ mt: 6, mb: 6 }}>
            <Box sx={{ display: "flex", alignItems: "center", mb: 4 }}>
                <IconButton
                    onClick={() => navigate("/dashboardcrmds")}
                    sx={{
                        mr: 2,
                        bgcolor: "white",
                        boxShadow: "0 2px 4px rgba(0,0,0,0.05)",
                        "&:hover": { bgcolor: "#f8fafc" }
                    }}
                >
                    <BackIcon sx={{ color: "#1e293b" }} />
                </IconButton>
                <Typography variant="h4" sx={{ flexGrow: 1, fontWeight: 700, color: "#1e293b" }}>
                    Unified Landing Pages
                </Typography>
                {/*   */}
                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => handleOpenDialog()}
                    sx={{
                        bgcolor: "#1565c0",
                        borderRadius: 2,
                        textTransform: "none",
                        fontWeight: 600,
                        boxShadow: "0 4px 12px rgba(21, 101, 192, 0.2)",
                        "&:hover": { bgcolor: "#0d47a1" }
                    }}
                >
                    Create Unified Landing Page
                </Button>
            </Box>

            <Grid container spacing={4}>
                {landingPages.map((page) => (
                    <Grid item xs={12} md={6} lg={4} key={page._id}>
                        <Card
                            sx={{
                                height: "100%",
                                borderRadius: 4,
                                boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
                                border: "1px solid rgba(0,0,0,0.05)",
                                display: "flex",
                                flexDirection: "column",
                                transition: "transform 0.2s, box-shadow 0.2s",
                                "&:hover": { transform: "translateY(-4px)", boxShadow: "0 12px 30px rgba(0,0,0,0.1)" }
                            }}
                        >
                            <CardContent sx={{ flexGrow: 1, p: 3 }}>
                                <Typography variant="h6" gutterBottom sx={{ fontWeight: 700, color: "#334155" }}>
                                    {page.page_name}
                                </Typography>
                                <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 2 }}>
                                    <Typography variant="body2" sx={{ color: "#64748b" }}>
                                        {/* <strong>Category:</strong> {page.category} */}
                                        {/* Unified Landing Page - No Category Pre-defined */}
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: "#64748b" }}>
                                        <strong>Visits:</strong> {page.visit_count} | <strong>Conversions:</strong> {page.conversion_count}
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: "#64748b" }}>
                                        <strong>QR Codes:</strong> {page.qr_codes?.length || 0}
                                    </Typography>
                                </Box>
                            </CardContent>
                            <CardActions sx={{ justifyContent: "space-between", px: 3, pb: 3, pt: 0 }}>
                                <Box sx={{ display: "flex", gap: 1 }}>
                                    <IconButton
                                        size="small"
                                        onClick={() => copyToClipboard(generateUrl(page.page_slug))}
                                        title="Copy URL"
                                        sx={{ color: "#1565c0", bgcolor: "rgba(21, 101, 192, 0.1)", "&:hover": { bgcolor: "rgba(21, 101, 192, 0.2)" } }}
                                    >
                                        <LinkIcon fontSize="small" />
                                    </IconButton>
                                    <IconButton
                                        size="small"
                                        onClick={() => handleViewQrCodes(page)}
                                        title="View QR Codes"
                                        sx={{ color: "#0288d1", bgcolor: "rgba(2, 136, 209, 0.1)", "&:hover": { bgcolor: "rgba(2, 136, 209, 0.2)" } }}
                                    >
                                        <QrCodeIcon fontSize="small" />
                                    </IconButton>
                                    <IconButton
                                        size="small"
                                        onClick={() => handleOpenQrDialog(page)}
                                        title="Generate QR Code"
                                        sx={{ color: "#2e7d32", bgcolor: "rgba(46, 125, 50, 0.1)", "&:hover": { bgcolor: "rgba(46, 125, 50, 0.2)" } }}
                                    >
                                        <AddIcon fontSize="small" />
                                    </IconButton>
                                </Box>
                                <Box sx={{ display: "flex", gap: 1 }}>
                                    <IconButton
                                        size="small"
                                        onClick={() => handleOpenDialog(page)}
                                        sx={{ color: "#f59e0b", bgcolor: "rgba(245, 158, 11, 0.1)", "&:hover": { bgcolor: "rgba(245, 158, 11, 0.2)" } }}
                                    >
                                        <EditIcon fontSize="small" />
                                    </IconButton>
                                    <IconButton
                                        size="small"
                                        onClick={() => handleDelete(page._id)}
                                        sx={{ color: "#ef4444", bgcolor: "rgba(239, 68, 68, 0.1)", "&:hover": { bgcolor: "rgba(239, 68, 68, 0.2)" } }}
                                    >
                                        <DeleteIcon fontSize="small" />
                                    </IconButton>
                                </Box>
                            </CardActions>
                        </Card>
                    </Grid>
                ))}
            </Grid>

            {/* Landing Page Dialog */}
            <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth>
                <DialogTitle>{editMode ? "Edit Unified Landing Page" : "Create Unified Landing Page"}</DialogTitle>
                <DialogContent>
                    <Box sx={{ mt: 2 }}>
                        <Grid container spacing={2}>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Page Name"
                                    value={formData.page_name}
                                    onChange={(e) => setFormData({ ...formData, page_name: e.target.value })}
                                    required
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Page Slug"
                                    value={formData.page_slug}
                                    onChange={(e) => setFormData({ ...formData, page_slug: e.target.value })}
                                    helperText="Leave empty for auto-generation. Example: mba-admission-2025"
                                />
                            </Grid>
                            {/* Category Selection Removed for Unified Landing Page */}
                            {/* <Grid item xs={12}>
                <TextField
                  fullWidth
                  select
                  label="Category"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  required
                >
                  {categories.map((cat) => (
                    <MenuItem key={cat._id} value={cat.category_name}>
                      {cat.category_name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid> */}

                            <Grid item xs={12}>
                                <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>
                                    Page Content
                                </Typography>
                            </Grid>

                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Headline"
                                    value={formData.headline}
                                    onChange={(e) => setFormData({ ...formData, headline: e.target.value })}
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Subheadline"
                                    value={formData.subheadline}
                                    onChange={(e) => setFormData({ ...formData, subheadline: e.target.value })}
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Description"
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    multiline
                                    rows={3}
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Image URL"
                                    value={formData.image_url}
                                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                                />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="CTA Button Text"
                                    value={formData.cta_button_text}
                                    onChange={(e) => setFormData({ ...formData, cta_button_text: e.target.value })}
                                    placeholder="Apply Now"
                                />
                            </Grid>

                            {/* Form Field Builder */}
                            <Grid item xs={12}>
                                <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>
                                    Form Fields
                                </Typography>
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                    Select which fields to capture from leads
                                </Typography>

                                {/* Selected Fields */}
                                <Box sx={{ mb: 2 }}>
                                    {formData.form_fields.map((field) => (
                                        <Chip
                                            key={field.field_name}
                                            label={field.field_label}
                                            onDelete={() => handleRemoveFormField(field.field_name)}
                                            onClick={() => handleToggleRequired(field.field_name)}
                                            color={field.is_required ? "primary" : "default"}
                                            sx={{ m: 0.5 }}
                                        />
                                    ))}
                                </Box>

                                {/* Available Fields */}
                                <Typography variant="body2" gutterBottom>
                                    Available Fields:
                                </Typography>
                                <Box>
                                    {availableCRMFields.filter(field =>
                                        !formData.form_fields.some(f => f.field_name === field.field_name)
                                    ).map((field) => (
                                        <Chip
                                            key={field.field_name}
                                            label={field.field_label}
                                            onClick={() => handleAddFormField(field)}
                                            variant="outlined"
                                            sx={{ m: 0.5, cursor: 'pointer' }}
                                        />
                                    ))}
                                </Box>
                                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                                    Click on a selected field to toggle required status. Click 'X' to remove.
                                </Typography>
                            </Grid>
                        </Grid>
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseDialog}>Cancel</Button>
                    <Button onClick={handleSubmit} variant="contained">
                        {editMode ? "Update" : "Create"}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* QR Code Generation Dialog */}
            <Dialog open={openQrDialog} onClose={() => setOpenQrDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Generate QR Code</DialogTitle>
                <DialogContent>
                    <Box sx={{ mt: 2 }}>
                        <TextField
                            fullWidth
                            label="QR Code Name"
                            value={qrFormData.qr_name}
                            onChange={(e) => setQrFormData({ ...qrFormData, qr_name: e.target.value })}
                            placeholder="e.g., Instagram Campaign"
                            sx={{ mb: 2 }}
                        />
                        <TextField
                            fullWidth
                            select
                            label="Source"
                            value={qrFormData.source}
                            onChange={(e) => setQrFormData({ ...qrFormData, source: e.target.value })}
                            sx={{ mb: 2 }}
                        >
                            {sources.filter(s => s.is_active === 'Yes').map((source) => (
                                <MenuItem key={source._id} value={source.source_name}>
                                    {source.source_name}
                                </MenuItem>
                            ))}
                        </TextField>

                        <Button
                            fullWidth
                            variant="outlined"
                            onClick={handleGenerateQr}
                            sx={{ mb: 2 }}
                        >
                            Generate QR Code
                        </Button>

                        {generatedQr && (
                            <Box sx={{ textAlign: 'center', mt: 2 }}>
                                <img src={generatedQr} alt="QR Code" style={{ maxWidth: '100%' }} />
                                <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                                    Preview - Click Save to add this QR code
                                </Typography>
                            </Box>
                        )}
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenQrDialog(false)}>Cancel</Button>
                    <Button onClick={handleSaveQr} variant="contained" disabled={!generatedQr}>
                        Save QR Code
                    </Button>
                </DialogActions>
            </Dialog>

            {/* QR Codes List Dialog */}
            <Dialog open={openQrListDialog} onClose={() => setOpenQrListDialog(false)} maxWidth="md" fullWidth>
                <DialogTitle>
                    QR Codes - {selectedPage?.page_name}
                </DialogTitle>
                <DialogContent>
                    {selectedPage?.qr_codes && selectedPage.qr_codes.length > 0 ? (
                        <List>
                            {selectedPage.qr_codes.map((qr, index) => (
                                <React.Fragment key={qr._id}>
                                    <ListItem>
                                        <Box sx={{ mr: 2 }}>
                                            <img src={qr.qr_data_url} alt={qr.qr_name} width="80" height="80" />
                                        </Box>
                                        <ListItemText
                                            primary={qr.qr_name}
                                            secondary={`Source: ${qr.source} | Created: ${new Date(qr.created_at).toLocaleDateString()}`}
                                        />
                                        <ListItemSecondaryAction>
                                            <IconButton
                                                edge="end"
                                                onClick={() => handleDownloadQr(qr.qr_data_url, qr.qr_name)}
                                                sx={{ mr: 1 }}
                                            >
                                                <DownloadIcon />
                                            </IconButton>
                                            <IconButton
                                                edge="end"
                                                onClick={() => handleDeleteQr(qr._id)}
                                                color="error"
                                            >
                                                <DeleteIcon />
                                            </IconButton>
                                        </ListItemSecondaryAction>
                                    </ListItem>
                                    {index < selectedPage.qr_codes.length - 1 && <Divider />}
                                </React.Fragment>
                            ))}
                        </List>
                    ) : (
                        <Typography color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                            No QR codes generated yet. Click the + icon to generate one.
                        </Typography>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenQrListDialog(false)}>Close</Button>
                </DialogActions>
            </Dialog>

            {/* Education Qualification Management Dialog */}
            <Dialog open={openEduDialog} onClose={() => setOpenEduDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Manage Education Qualifications</DialogTitle>
                <DialogContent>
                    <Box sx={{ mt: 2 }}>
                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={5}>
                                <TextField
                                    fullWidth
                                    label="Qualification Name"
                                    value={eduFormData.qualification_name}
                                    onChange={(e) => setEduFormData({ ...eduFormData, qualification_name: e.target.value })}
                                    placeholder="e.g., After 12th (UG)"
                                    size="small"
                                />
                            </Grid>
                            <Grid item xs={12} sm={5}>
                                <TextField
                                    fullWidth
                                    label="Display Label"
                                    value={eduFormData.qualification_label}
                                    onChange={(e) => setEduFormData({ ...eduFormData, qualification_label: e.target.value })}
                                    placeholder="e.g., After 12th (UG Programs)"
                                    size="small"
                                />
                            </Grid>
                            <Grid item xs={12} sm={2}>
                                <Button
                                    fullWidth
                                    variant="contained"
                                    onClick={handleCreateEducationQualification}
                                    sx={{ height: '100%', bgcolor: "#2e7d32", "&:hover": { bgcolor: "#1b5e20" } }}
                                >
                                    Add
                                </Button>
                            </Grid>
                        </Grid>

                        <Divider sx={{ my: 2 }} />

                        <Typography variant="subtitle2" gutterBottom sx={{ color: "#64748b" }}>
                            Existing Qualifications ({educationQualifications.length})
                        </Typography>
                        <List dense>
                            {educationQualifications.map((qual) => (
                                <ListItem key={qual._id}>
                                    <ListItemText
                                        primary={qual.qualification_label}
                                        secondary={qual.qualification_name}
                                    />
                                    <ListItemSecondaryAction>
                                        <IconButton
                                            edge="end"
                                            size="small"
                                            onClick={() => handleDeleteEducationQualification(qual._id)}
                                            sx={{ color: "#ef4444" }}
                                        >
                                            <DeleteIcon fontSize="small" />
                                        </IconButton>
                                    </ListItemSecondaryAction>
                                </ListItem>
                            ))}
                            {educationQualifications.length === 0 && (
                                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                                    No education qualifications added yet.
                                </Typography>
                            )}
                        </List>
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenEduDialog(false)}>Close</Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: "top", horizontal: "center" }}
            >
                <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Container>
    );
};

export default UnifiedLandingPageds;
