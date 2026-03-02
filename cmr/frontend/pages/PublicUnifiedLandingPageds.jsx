import React, { useState, useEffect } from "react";
import {
    Container,
    Box,
    Typography,
    TextField,
    Button,
    Paper,
    Grid,
    Alert,
    Snackbar,
    CircularProgress,
    MenuItem,
    Autocomplete,
} from "@mui/material";
import {
    Phone as PhoneIcon,
    Email as EmailIcon,
    Person as PersonIcon,
    School as SchoolIcon,
    Category as CategoryIcon,
    LocationOn as LocationOnIcon,
    MenuBook as MenuBookIcon,
} from "@mui/icons-material";
import { useParams, useSearchParams } from "react-router-dom";
import { State, City } from "country-state-city";
import ep1 from "../api/ep1";
import { decryptData } from "../utils/encryption";

// ─── Default Education Qualifications (fallback if API returns empty) ────────
const DEFAULT_EDUCATION_QUALIFICATIONS = [
    { _id: "default1", qualification_name: "After 12th (UG)", qualification_label: "After 12th (UG Programs)" },
    { _id: "default2", qualification_name: "After Graduation (PG)", qualification_label: "After Graduation (PG Programs)" },
    { _id: "default3", qualification_name: "Diploma", qualification_label: "Diploma" },
    { _id: "default4", qualification_name: "PhD", qualification_label: "PhD / Doctoral" },
    { _id: "default5", qualification_name: "Certificate", qualification_label: "Certificate Course" },
];
// ─────────────────────────────────────────────────────────────────────────────

// ─── Pre-compute Indian states once at module level (not on every render) ───
const INDIAN_STATES = State.getStatesOfCountry("IN").map(s => ({
    label: s.name,
    isoCode: s.isoCode,
}));
// ─────────────────────────────────────────────────────────────────────────────

const PublicUnifiedLandingPageds = () => {
    const { slug } = useParams();
    const [searchParams] = useSearchParams();
    const [landingPage, setLandingPage] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState("");
    const [programs, setPrograms] = useState([]);
    const [sources, setSources] = useState([]);
    const [decryptedData, setDecryptedData] = useState(null);
    const [availableAreas] = useState([]);
    const [availableCities, setAvailableCities] = useState([]);
    const [phoneError, setPhoneError] = useState("");
    const [educationQualifications, setEducationQualifications] = useState([]);


    const [formData, setFormData] = useState({
        name: "",
        phone: "",
        email: "",
        course_interested: "",
        city: "",
        state: "",
        stateCode: "",
        area: "",
        education_qualification: "",
        source: "",
    });

    useEffect(() => {
        const encryptedData = searchParams.get('data');
        if (encryptedData) {
            const decrypted = decryptData(encryptedData);
            if (decrypted) {
                setDecryptedData(decrypted);
            } else {
                showSnackbar("Invalid link. Please contact support.", "error");
            }
        }
        fetchLandingPage();
    }, [slug]);

    useEffect(() => {
        if (selectedCategory && landingPage) {
            fetchProgramsByCategory(selectedCategory);
        } else {
            setPrograms([]);
        }
    }, [selectedCategory, landingPage]);

    useEffect(() => {
        if (decryptedData?.colid) {
            fetchCategoriesWithColid(decryptedData.colid);
            fetchEducationQualifications(decryptedData.colid);
        }
    }, [decryptedData]);

    // ─── Update cities when state changes ────────────────────────────────────
    useEffect(() => {
        if (formData.stateCode) {
            const cities = City.getCitiesOfState("IN", formData.stateCode).map(c => c.name);
            setAvailableCities(cities);
        } else {
            setAvailableCities([]);
        }
        setFormData(prev => ({ ...prev, city: "", area: "" }));
    }, [formData.stateCode]);

    // ─── Reset area when city changes ────────────────────────────────────────
    useEffect(() => {
        setFormData(prev => ({ ...prev, area: "" }));
    }, [formData.city]);
    // ─────────────────────────────────────────────────────────────────────────

    const fetchLandingPage = async () => {
        setLoading(true);
        try {
            const res = await ep1.get(`/api/v2/getunifiedlandingpagebyslugds/${slug}`);
            setLandingPage(res.data.data);
        } catch (err) {
            console.error("Error fetching landing page:", err);
            showSnackbar("Landing page not found", "error");
        }
        setLoading(false);
    };

    const fetchCategoriesWithColid = async (colid) => {
        try {
            const res = await ep1.get("/api/v2/getallcategoriesds", { params: { colid } });
            setCategories(res.data.data);
            const resSources = await ep1.get("/api/v2/getallsourcesds", { params: { colid } });
            setSources(resSources.data.data);
        } catch (err) {
            console.error("Error fetching categories:", err);
        }
    };

    const fetchEducationQualifications = async (colid) => {
        try {
            const res = await ep1.get("/api/v2/getalleducationqualificationsds", { params: { colid } });
            if (res.data.data && res.data.data.length > 0) {
                setEducationQualifications(res.data.data);
            } else {
                setEducationQualifications(DEFAULT_EDUCATION_QUALIFICATIONS);
            }
        } catch (err) {
            console.error("Error fetching education qualifications:", err);
            setEducationQualifications(DEFAULT_EDUCATION_QUALIFICATIONS);
        }
    };

    const fetchProgramsByCategory = async (category) => {
        try {
            const res = await ep1.get(`/api/v2/getallprogramcounselords`, {
                params: { colid: landingPage.colid, category, is_active: 'Yes' },
            });
            setPrograms(res.data.data);
        } catch (err) {
            console.error("Error fetching programs:", err);
        }
    };

    const handlePhoneChange = (value) => {
        const digits = value.replace(/\D/g, "");
        if (digits.length > 10) return;
        setFormData(prev => ({ ...prev, phone: digits }));
        if (digits.length > 0 && digits.length !== 10) {
            setPhoneError("Mobile number must be exactly 10 digits");
        } else {
            setPhoneError("");
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!decryptedData) {
            showSnackbar("Invalid link. Please contact support.", "error");
            return;
        }
        if (!selectedCategory) {
            showSnackbar("Please select a category", "error");
            return;
        }
        if (formData.phone.length !== 10) {
            showSnackbar("Please enter a valid 10-digit mobile number", "error");
            return;
        }

        setSubmitting(true);
        try {
            const sourceParam = searchParams.get('source');
            const leadSource = sourceParam || `Unified Landing Page - ${landingPage.page_name}`;

            const categoryObj = categories.find(c => c.category_name === selectedCategory);
            const programObj = programs.find(p => p.course_name === formData.course_interested);

            let assignedCounselor = null;
            if (categoryObj?.counsellors?.length > 0) {
                const randomIndex = Math.floor(Math.random() * categoryObj.counsellors.length);
                assignedCounselor = categoryObj.counsellors[randomIndex];
            } else if (programObj?.counsellor_name && programObj?.counsellor_email) {
                assignedCounselor = {
                    counsellor_name: programObj.counsellor_name,
                    counsellor_email: programObj.counsellor_email
                };
            }

            const payload = {
                name: formData.name,
                phone: formData.phone,
                email: formData.email,
                category: selectedCategory,
                course_interested: formData.course_interested,
                source: formData.source || leadSource,
                city: formData.city,
                state: formData.state,
                area: formData.area,
                education_qualification: formData.education_qualification,
                colid: decryptedData.colid,
                user: decryptedData.user,
                landing_page_id: landingPage._id,
                assignedto: assignedCounselor?.counsellor_email || "",
            };

            await ep1.post("/api/v2/createleadds", payload);

            showSnackbar("Thank you! We will contact you soon.", "success");
            setFormData({
                name: "", phone: "", email: "", course_interested: "",
                city: "", state: "", stateCode: "", area: "", education_qualification: "", source: "",
            });
            setSelectedCategory("");
            setPrograms([]);
            setPhoneError("");
        } catch (err) {
            console.error("Error submitting form:", err);
            const errorMessage = err.response?.data?.message || "Failed to submit. Please try again.";
            showSnackbar(errorMessage, "error");
        }
        setSubmitting(false);
    };

    const showSnackbar = (message, severity) => {
        setSnackbar({ open: true, message, severity });
    };

    // ─── Single renderField function handles ALL field types ─────────────────
    const renderField = (field, index) => {
        const getFieldIcon = (fieldName) => {
            switch (fieldName) {
                case 'name': return <PersonIcon sx={{ color: "#64748b", mr: 1 }} />;
                case 'phone': return <PhoneIcon sx={{ color: "#64748b", mr: 1 }} />;
                case 'email': return <EmailIcon sx={{ color: "#64748b", mr: 1 }} />;
                case 'course_interested': return <SchoolIcon sx={{ color: "#64748b", mr: 1 }} />;
                default: return null;
            }
        };

        const gridSize = field.field_type === 'textarea' ? 12 : 6;

        // ── Phone ──
        if (field.field_name === 'phone') {
            return (
                <Grid item xs={12} sm={6} key={`field-${index}-${field.field_name}`}>
                    <TextField
                        fullWidth
                        label={field.field_label}
                        type="tel"
                        required={field.is_required}
                        value={formData.phone}
                        onChange={(e) => handlePhoneChange(e.target.value)}
                        error={!!phoneError}
                        helperText={phoneError || "10-digit mobile number"}
                        inputProps={{ maxLength: 10 }}
                        InputProps={{
                            startAdornment: <PhoneIcon sx={{ color: "#64748b", mr: 1 }} />,
                            sx: { borderRadius: 2 }
                        }}
                    />
                </Grid>
            );
        }

        // ── State ──
        if (field.field_name === 'state') {
            return (
                <Grid item xs={12} sm={6} key={`field-${index}-${field.field_name}`}>
                    <Autocomplete
                        options={INDIAN_STATES}
                        getOptionLabel={(option) => (typeof option === "string" ? option : option.label)}
                        value={INDIAN_STATES.find(s => s.isoCode === formData.stateCode) || null}
                        onChange={(_, newValue) => setFormData(prev => ({
                            ...prev,
                            state: newValue?.label || "",
                            stateCode: newValue?.isoCode || "",
                        }))}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label={field.field_label}
                                required={field.is_required}
                                InputProps={{
                                    ...params.InputProps,
                                    startAdornment: (
                                        <>
                                            <LocationOnIcon sx={{ color: "#64748b", ml: 1, mr: 0.5 }} />
                                            {params.InputProps.startAdornment}
                                        </>
                                    ),
                                    sx: { borderRadius: 2 }
                                }}
                            />
                        )}
                    />
                </Grid>
            );
        }

        // ── City ──
        if (field.field_name === 'city') {
            return (
                <Grid item xs={12} sm={6} key={`field-${index}-${field.field_name}`}>
                    <Autocomplete
                        options={availableCities}
                        value={formData.city || null}
                        disabled={!formData.stateCode}
                        onChange={(_, newValue) => setFormData(prev => ({ ...prev, city: newValue || "" }))}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label={field.field_label}
                                required={field.is_required}
                                helperText={!formData.stateCode ? "Please select a state first" : ""}
                                InputProps={{
                                    ...params.InputProps,
                                    startAdornment: (
                                        <>
                                            <LocationOnIcon sx={{ color: "#64748b", ml: 1, mr: 0.5 }} />
                                            {params.InputProps.startAdornment}
                                        </>
                                    ),
                                    sx: { borderRadius: 2 }
                                }}
                            />
                        )}
                    />
                </Grid>
            );
        }

        // ── Area (depends on city) ──
        if (field.field_name === 'area') {
            return (
                <Grid item xs={12} sm={6} key={`field-${index}-${field.field_name}`}>
                    <Autocomplete
                        options={availableAreas}
                        value={formData.area || null}
                        onChange={(_, newValue) => setFormData(prev => ({ ...prev, area: newValue || "" }))}
                        onInputChange={(_, newInputValue) => setFormData(prev => ({ ...prev, area: newInputValue || "" }))}
                        freeSolo
                        disabled={!formData.city}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label={field.field_label}
                                required={field.is_required}
                                helperText={!formData.city ? "Please select a city first" : "Select or type your area"}
                                InputProps={{
                                    ...params.InputProps,
                                    startAdornment: (
                                        <>
                                            <LocationOnIcon sx={{ color: "#64748b", ml: 1, mr: 0.5 }} />
                                            {params.InputProps.startAdornment}
                                        </>
                                    ),
                                    sx: { borderRadius: 2 }
                                }}
                            />
                        )}
                    />
                </Grid>
            );
        }

        // ── Course Interested ──
        if (field.field_type === 'select' && field.field_name === 'course_interested') {
            return (
                <Grid item xs={12} sm={6} key={`field-${index}-${field.field_name}`}>
                    <TextField
                        fullWidth
                        select
                        label={field.field_label}
                        required={field.is_required}
                        value={formData.course_interested}
                        onChange={(e) => setFormData(prev => ({ ...prev, course_interested: e.target.value }))}
                        disabled={!selectedCategory}
                        helperText={!selectedCategory ? "Please select a category first" : ""}
                        InputProps={{
                            startAdornment: <SchoolIcon sx={{ color: "#64748b", mr: 1 }} />,
                            sx: { borderRadius: 2 }
                        }}
                    >
                        {programs.map((program) => (
                            <MenuItem key={program._id} value={program.course_name}>
                                {program.course_name}
                            </MenuItem>
                        ))}
                    </TextField>
                </Grid>
            );
        }

        // ── Source ──
        if (field.field_type === 'select' && field.field_name === 'source') {
            return (
                <Grid item xs={12} sm={6} key={`field-${index}-${field.field_name}`}>
                    <TextField
                        fullWidth
                        select
                        label={field.field_label}
                        required={field.is_required}
                        value={formData.source || ""}
                        onChange={(e) => setFormData(prev => ({ ...prev, source: e.target.value }))}
                        InputProps={{
                            startAdornment: <CategoryIcon sx={{ color: "#64748b", mr: 1 }} />,
                            sx: { borderRadius: 2 }
                        }}
                    >
                        {sources.filter(s => s.is_active === 'Yes').map((source) => (
                            <MenuItem key={source._id} value={source.source_name}>
                                {source.source_name}
                            </MenuItem>
                        ))}
                    </TextField>
                </Grid>
            );
        }

        // ── Textarea ──
        if (field.field_type === 'textarea') {
            return (
                <Grid item xs={12} key={`field-${index}-${field.field_name}`}>
                    <TextField
                        fullWidth
                        label={field.field_label}
                        required={field.is_required}
                        value={formData[field.field_name] || ""}
                        onChange={(e) => setFormData(prev => ({ ...prev, [field.field_name]: e.target.value }))}
                        multiline
                        rows={3}
                        InputProps={{ sx: { borderRadius: 2 } }}
                    />
                </Grid>
            );
        }

        // ── Default plain text input ──
        return (
            <Grid item xs={12} sm={gridSize} key={`field-${index}-${field.field_name}`}>
                <TextField
                    fullWidth
                    label={field.field_label}
                    type={field.field_type}
                    required={field.is_required}
                    value={formData[field.field_name] || ""}
                    onChange={(e) => setFormData(prev => ({ ...prev, [field.field_name]: e.target.value }))}
                    InputProps={{
                        startAdornment: getFieldIcon(field.field_name),
                        sx: { borderRadius: 2 }
                    }}
                />
            </Grid>
        );
    };
    // ─────────────────────────────────────────────────────────────────────────

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    if (!landingPage) {
        return (
            <Container maxWidth="sm" sx={{ mt: 8, textAlign: 'center' }}>
                <Typography variant="h4" gutterBottom sx={{ fontWeight: 700, color: "#1e293b" }}>
                    Page Not Found
                </Typography>
                <Typography variant="body1" color="text.secondary">
                    The landing page you're looking for doesn't exist.
                </Typography>
            </Container>
        );
    }

    if (!decryptedData) {
        return (
            <Container maxWidth="sm" sx={{ mt: 8, textAlign: 'center' }}>
                <Typography variant="h4" gutterBottom sx={{ fontWeight: 700, color: "#1e293b" }}>
                    Invalid Link
                </Typography>
                <Typography variant="body1" color="text.secondary">
                    This link is invalid or has expired. Please contact support.
                </Typography>
            </Container>
        );
    }

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#f8fafc', py: 6 }}>
            <Container maxWidth="lg">
                {/* Hero Section */}
                <Paper
                    elevation={0}
                    sx={{
                        p: 6,
                        mb: 4,
                        textAlign: 'center',
                        background: 'linear-gradient(135deg, #1565c0 0%, #0d47a1 100%)',
                        color: 'white',
                        borderRadius: 4,
                        boxShadow: "0 10px 30px rgba(21, 101, 192, 0.3)"
                    }}
                >
                    <Typography variant="h3" gutterBottom sx={{ fontWeight: 800 }}>
                        {landingPage.page_content?.headline || "Welcome"}
                    </Typography>
                    <Typography variant="h6" gutterBottom sx={{ fontWeight: 500, opacity: 0.9 }}>
                        {landingPage.page_content?.subheadline || ""}
                    </Typography>
                    <Typography variant="body1" sx={{ mt: 2, maxWidth: 800, mx: "auto", opacity: 0.9 }}>
                        {landingPage.page_content?.description || ""}
                    </Typography>
                    {landingPage.page_content?.image_url && (
                        <Box sx={{ mt: 4 }}>
                            <img
                                src={landingPage.page_content.image_url}
                                alt="Landing"
                                style={{ maxWidth: '100%', borderRadius: '16px', boxShadow: "0 20px 40px rgba(0,0,0,0.2)" }}
                            />
                        </Box>
                    )}
                </Paper>

                {/* Form Section */}
                <Paper
                    elevation={0}
                    sx={{
                        p: 6,
                        borderRadius: 4,
                        boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
                        border: "1px solid rgba(0,0,0,0.05)"
                    }}
                >
                    <Typography variant="h4" gutterBottom sx={{ color: "#1565c0", fontWeight: 700, textAlign: "center" }}>
                        {landingPage.page_content?.cta_button_text || "Apply Now"}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 4, textAlign: "center", fontSize: "1.1rem" }}>
                        Fill in your details and our counsellor will contact you shortly
                    </Typography>

                    <form onSubmit={handleSubmit}>
                        <Grid container spacing={3}>

                            {/* Education Qualification — always first */}
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    fullWidth
                                    select
                                    label="Education Qualification *"
                                    required
                                    value={formData.education_qualification}
                                    onChange={(e) => setFormData(prev => ({ ...prev, education_qualification: e.target.value }))}
                                    InputProps={{
                                        startAdornment: <MenuBookIcon sx={{ color: "#64748b", mr: 1 }} />,
                                        sx: { borderRadius: 2 }
                                    }}
                                >
                                    {educationQualifications.map((opt) => (
                                        <MenuItem key={opt._id} value={opt.qualification_name}>
                                            {opt.qualification_label}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            </Grid>

                            {/* Category — always second */}
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    fullWidth
                                    select
                                    label="Select Category *"
                                    required
                                    value={selectedCategory}
                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                    InputProps={{
                                        startAdornment: <CategoryIcon sx={{ color: "#64748b", mr: 1 }} />,
                                        sx: { borderRadius: 2 }
                                    }}
                                >
                                    {categories.map((cat) => (
                                        <MenuItem key={cat._id} value={cat.category_name}>
                                            {cat.category_name}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            </Grid>

                            {/* Dynamic fields — skip state/city/area (always shown below) */}
                            {landingPage.form_fields
                                ?.filter(f => f.field_name !== 'state' && f.field_name !== 'city' && f.field_name !== 'area')
                                .map((field, index) => renderField(field, index))}

                            {/* State — always shown */}
                            <Grid item xs={12}>
                                <Autocomplete
                                    options={INDIAN_STATES}
                                    getOptionLabel={(option) => (typeof option === "string" ? option : option.label)}
                                    value={INDIAN_STATES.find(s => s.isoCode === formData.stateCode) || null}
                                    onChange={(_, newValue) => setFormData(prev => ({
                                        ...prev,
                                        state: newValue?.label || "",
                                        stateCode: newValue?.isoCode || "",
                                    }))}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="State *"
                                            required
                                            InputProps={{
                                                ...params.InputProps,
                                                startAdornment: (
                                                    <>
                                                        <LocationOnIcon sx={{ color: "#64748b", ml: 1, mr: 0.5 }} />
                                                        {params.InputProps.startAdornment}
                                                    </>
                                                ),
                                                sx: { borderRadius: 2 }
                                            }}
                                        />
                                    )}
                                />
                            </Grid>

                            {/* City — always shown */}
                            <Grid item xs={12}>
                                <Autocomplete
                                    options={availableCities}
                                    value={formData.city || null}
                                    disabled={!formData.stateCode}
                                    onChange={(_, newValue) => setFormData(prev => ({ ...prev, city: newValue || "" }))}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="City *"
                                            required
                                            helperText={!formData.stateCode ? "Please select a state first" : ""}
                                            InputProps={{
                                                ...params.InputProps,
                                                startAdornment: (
                                                    <>
                                                        <LocationOnIcon sx={{ color: "#64748b", ml: 1, mr: 0.5 }} />
                                                        {params.InputProps.startAdornment}
                                                    </>
                                                ),
                                                sx: { borderRadius: 2 }
                                            }}
                                        />
                                    )}
                                />
                            </Grid>

                            {/* Area — always shown */}
                            <Grid item xs={12}>
                                <Autocomplete
                                    options={availableAreas}
                                    value={formData.area || null}
                                    onChange={(_, newValue) => setFormData(prev => ({ ...prev, area: newValue || "" }))}
                                    onInputChange={(_, newInputValue) => setFormData(prev => ({ ...prev, area: newInputValue || "" }))}
                                    freeSolo
                                    disabled={!formData.city}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="Area *"
                                            required
                                            helperText={!formData.city ? "Please select a city first" : "Select or type your area"}
                                            InputProps={{
                                                ...params.InputProps,
                                                startAdornment: (
                                                    <>
                                                        <LocationOnIcon sx={{ color: "#64748b", ml: 1, mr: 0.5 }} />
                                                        {params.InputProps.startAdornment}
                                                    </>
                                                ),
                                                sx: { borderRadius: 2 }
                                            }}
                                        />
                                    )}
                                />
                            </Grid>

                            {/* Submit Button */}
                            <Grid item xs={12}>
                                <Button
                                    type="submit"
                                    variant="contained"
                                    size="large"
                                    fullWidth
                                    disabled={submitting}
                                    sx={{
                                        py: 1.5,
                                        fontSize: "1.1rem",
                                        fontWeight: 700,
                                        borderRadius: 2,
                                        textTransform: "none",
                                        bgcolor: "#ef6c00",
                                        boxShadow: "0 4px 12px rgba(239, 108, 0, 0.3)",
                                        "&:hover": { bgcolor: "#e65100" }
                                    }}
                                >
                                    {submitting ? <CircularProgress size={24} color="inherit" /> : "Submit Application"}
                                </Button>
                            </Grid>
                        </Grid>
                    </form>
                </Paper>

                {/* Features Section */}
                <Grid container spacing={4} sx={{ mt: 4 }}>
                    <Grid item xs={12}>
                        <Typography variant="h5" textAlign="center" gutterBottom sx={{ fontWeight: 700, color: "#1e293b" }}>
                            Why Choose Us?
                        </Typography>
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <Paper elevation={0} sx={{ p: 4, textAlign: 'center', height: '100%', borderRadius: 4, boxShadow: "0 4px 20px rgba(0,0,0,0.05)", border: "1px solid rgba(0,0,0,0.05)", transition: "transform 0.2s", "&:hover": { transform: "translateY(-4px)" } }}>
                            <Typography variant="h6" gutterBottom sx={{ fontWeight: 700, color: "#1565c0" }}>Expert Faculty</Typography>
                            <Typography variant="body2" color="text.secondary">Learn from industry experts with years of experience</Typography>
                        </Paper>
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <Paper elevation={0} sx={{ p: 4, textAlign: 'center', height: '100%', borderRadius: 4, boxShadow: "0 4px 20px rgba(0,0,0,0.05)", border: "1px solid rgba(0,0,0,0.05)", transition: "transform 0.2s", "&:hover": { transform: "translateY(-4px)" } }}>
                            <Typography variant="h6" gutterBottom sx={{ fontWeight: 700, color: "#1565c0" }}>100% Placement</Typography>
                            <Typography variant="body2" color="text.secondary">Guaranteed placement assistance in top companies</Typography>
                        </Paper>
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <Paper elevation={0} sx={{ p: 4, textAlign: 'center', height: '100%', borderRadius: 4, boxShadow: "0 4px 20px rgba(0,0,0,0.05)", border: "1px solid rgba(0,0,0,0.05)", transition: "transform 0.2s", "&:hover": { transform: "translateY(-4px)" } }}>
                            <Typography variant="h6" gutterBottom sx={{ fontWeight: 700, color: "#1565c0" }}>Modern Campus</Typography>
                            <Typography variant="body2" color="text.secondary">State-of-the-art facilities and infrastructure</Typography>
                        </Paper>
                    </Grid>
                </Grid>

                {/* Footer */}
                <Box sx={{ mt: 8, py: 4, textAlign: 'center', borderTop: '1px solid #e2e8f0' }}>
                    <Typography variant="body2" color="text.secondary">
                        © 2025 Career College. All rights reserved.
                    </Typography>
                </Box>
            </Container>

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
        </Box>
    );
};

export default PublicUnifiedLandingPageds;