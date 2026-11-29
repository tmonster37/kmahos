import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Container,
    Paper,
    Typography,
    Box,
    Grid,
    Card,
    CardContent,
    Checkbox,
    FormControlLabel,
    Chip,
    Button,
    Rating as MuiRating,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    LinearProgress,
    Tabs,
    Tab,
    Divider,
    IconButton,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    Alert,
    CircularProgress,
    Stack
} from "@mui/material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import StarIcon from "@mui/icons-material/Star";
import AddIcon from "@mui/icons-material/Add";
import LocalPharmacyIcon from "@mui/icons-material/LocalPharmacy";
import EventRepeatIcon from "@mui/icons-material/EventRepeat";
import WbSunnyOutlinedIcon from "@mui/icons-material/WbSunnyOutlined";
import Brightness5OutlinedIcon from "@mui/icons-material/Brightness5Outlined";
import WbTwilightOutlinedIcon from "@mui/icons-material/WbTwilightOutlined";
import BedtimeOutlinedIcon from "@mui/icons-material/BedtimeOutlined";
import CloseIcon from "@mui/icons-material/Close";
import axiosInstance from "../../services/AxiosInstance";
import { bookingApi } from "../../services/bookingApi";
import { clinicalApi } from "../../services/clinicalApi";
import { formatDate } from "../../utils/formatters";
import { unwrapApiData } from "../../utils/apiResponse";
import { getUpcomingFollowUps, formatFollowUpDate, getLocalTodayIso } from "../../utils/followUpSchedule";

/**
 * Loads owned profiles and their clinical records, normalizes doctor follow-ups,
 * and separates confirmed bookings from clinical recommendations.
 * Preserves whichever source succeeds if one source errors.
 */
export async function loadFollowUpSchedule({
    bookingApiClient = bookingApi,
    clinicalApiClient = clinicalApi,
    todayIso = getLocalTodayIso()
} = {}) {
    let profiles = [];
    let bookings = [];
    let followUpError = null;
    let bookingError = null;
    const partialErrors = [];

    // Fetch profiles and bookings concurrently
    const [profilesRes, bookingsRes] = await Promise.allSettled([
        bookingApiClient.getMyProfiles(),
        bookingApiClient.getMyBookings()
    ]);

    if (profilesRes.status === "fulfilled") {
        const pData = unwrapApiData(profilesRes.value, []);
        profiles = Array.isArray(pData) ? pData : [];
    } else {
        followUpError = "Không thể tải danh sách hồ sơ bệnh nhân để kiểm tra lịch tái khám.";
    }

    if (bookingsRes.status === "fulfilled") {
        const bData = unwrapApiData(bookingsRes.value, []);
        bookings = Array.isArray(bData) ? bData : [];
    } else {
        bookingError = "Không thể kết nối đến máy chủ để tải danh sách lịch khám đã xác nhận.";
    }

    // Process profiles for doctor follow-ups if profile fetch succeeded
    let doctorFollowUps = [];
    if (!followUpError && profiles.length > 0) {
        const recordsByProfile = [];
        await Promise.allSettled(
            profiles.map(async (prof) => {
                const profileId = prof.patientProfileId || prof.id;
                const fullName = prof.fullName || "";
                try {
                    const recRes = await clinicalApiClient.getRecordsByPatient(profileId);
                    const recData = unwrapApiData(recRes, []);
                    recordsByProfile.push({
                        patientProfileId: profileId,
                        fullName,
                        records: Array.isArray(recData) ? recData : []
                    });
                } catch (err) {
                    partialErrors.push(`Không thể tải bệnh án của hồ sơ "${fullName || profileId}"`);
                }
            })
        );

        if (profiles.length > 0 && recordsByProfile.length === 0) {
            followUpError = "Không thể kết nối đến máy chủ để tải lịch tái khám từ bệnh án.";
        } else {
            doctorFollowUps = getUpcomingFollowUps(recordsByProfile, todayIso);
        }
    }

    // Filter confirmed upcoming bookings: status === "CONFIRMED" && (bookingDate || appointmentDate) >= todayIso
    const confirmedBookings = (bookings || []).filter(b => {
        if (!b || b.status !== "CONFIRMED") return false;
        const bDate = b.bookingDate || b.appointmentDate;
        return bDate && bDate >= todayIso;
    });

    return {
        doctorFollowUps,
        confirmedBookings,
        partialErrors,
        followUpError,
        bookingError,
        error: followUpError || bookingError || null
    };
}

export default function MedicineReminderPage({
    initialTab,
    initialDoctorFollowUps,
    initialConfirmedBookings,
    initialLoading,
    initialFollowUpLoading,
    initialBookingLoading,
    initialFollowUpError,
    initialBookingError,
    initialPartialErrors
} = {}) {
    let navigate;
    try {
        navigate = useNavigate();
    } catch {
        navigate = () => {};
    }

    const [activeTab, setActiveTab] = useState(initialTab !== undefined ? initialTab : 0);
    const [reminders, setReminders] = useState([]);

    // Độc lập trạng thái tải của nhắc thuốc và lịch tái khám
    const [loading, setLoading] = useState(initialLoading !== undefined ? initialLoading : true);
    const [followUpLoading, setFollowUpLoading] = useState(
        initialFollowUpLoading !== undefined
            ? initialFollowUpLoading
            : (initialDoctorFollowUps !== undefined ? false : true)
    );
    const [bookingLoading, setBookingLoading] = useState(
        initialBookingLoading !== undefined
            ? initialBookingLoading
            : (initialConfirmedBookings !== undefined ? false : true)
    );

    const [actionLoading, setActionLoading] = useState(false);

    // Follow-up state
    const [doctorFollowUps, setDoctorFollowUps] = useState(initialDoctorFollowUps || []);
    const [confirmedBookings, setConfirmedBookings] = useState(initialConfirmedBookings || []);
    const [followUpError, setFollowUpError] = useState(initialFollowUpError || "");
    const [bookingError, setBookingError] = useState(initialBookingError || "");
    const [partialErrors, setPartialErrors] = useState(initialPartialErrors || []);

    // Modal Create Reminder
    const [openAddModal, setOpenAddModal] = useState(false);
    const [profiles, setProfiles] = useState([]);
    const [newReminder, setNewReminder] = useState({
        patientProfileId: "",
        medicineName: "",
        dosage: "1",
        unit: "Viên",
        reminderTime: "08:00",
        session: "Sáng",
        instruction: "Uống sau khi ăn",
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
    });
    const [availableBookings, setAvailableBookings] = useState([]);
    const [ratingBookingId, setRatingBookingId] = useState("");

    // Modal Rating Doctor
    const [openRateModal, setOpenRateModal] = useState(false);
    const [ratingStars, setRatingStars] = useState(5);
    const [ratingComment, setRatingComment] = useState("");
    const [submittingRating, setSubmittingRating] = useState(false);
    const [fetchError, setFetchError] = useState("");

    useEffect(() => {
        if (initialDoctorFollowUps === undefined && initialConfirmedBookings === undefined) {
            loadData();
        } else {
            setLoading(false);
        }
    }, []);

    const loadFollowUpData = async () => {
        setFollowUpLoading(true);
        setBookingLoading(true);
        setFollowUpError("");
        setBookingError("");
        try {
            const scheduleResult = await loadFollowUpSchedule();
            setDoctorFollowUps(scheduleResult.doctorFollowUps);
            setConfirmedBookings(scheduleResult.confirmedBookings);
            setFollowUpError(scheduleResult.followUpError || "");
            setBookingError(scheduleResult.bookingError || "");
            setPartialErrors(scheduleResult.partialErrors || []);
        } catch (err) {
            setFollowUpError("Không thể kết nối đến máy chủ để tải lịch tái khám.");
        } finally {
            setFollowUpLoading(false);
            setBookingLoading(false);
        }
    };

    const loadData = async () => {
        setLoading(true);
        setFetchError("");
        try {
            const [res, profRes, bookRes] = await Promise.all([
                axiosInstance.get("/api/utilities/reminders"),
                bookingApi.getMyProfiles().catch(() => null),
                bookingApi.getMyBookings().catch(() => null),
            ]);
            const list = unwrapApiData(res, []);
            if (Array.isArray(list) && list.length > 0) {
                setReminders(list.map((r, idx) => ({
                    id: r.reminderId || idx + 1,
                    reminderId: r.reminderId,
                    medicineName: r.medicineName || "Thuốc điều trị",
                    dosage: r.dosage != null && r.unit ? `${r.dosage} ${r.unit}` : (r.dosage || "1 viên"),
                    time: r.reminderTime || "08:00",
                    session: r.session || (r.reminderTime < "11:30" ? "Sáng" : r.reminderTime < "14:00" ? "Trưa" : r.reminderTime < "18:30" ? "Chiều" : "Tối"),
                    isTaken: Boolean(r.takenToday ?? r.isTakenToday ?? r.isTaken),
                    instruction: r.instruction || "Uống sau khi ăn"
                })));
            } else {
                setReminders([]);
            }

            const profList = unwrapApiData(profRes, []);
            if (Array.isArray(profList) && profList.length > 0) {
                setProfiles(profList);
                setNewReminder(prev => ({
                    ...prev,
                    patientProfileId: prev.patientProfileId || profList[0].patientProfileId || ""
                }));
            }

            const bookList = unwrapApiData(bookRes, []);
            if (Array.isArray(bookList) && bookList.length > 0) {
                setAvailableBookings(bookList);
                setRatingBookingId(prev => prev || bookList[0].bookingId || "");
            }
        } catch (err) {
            console.error("Lỗi tải dữ liệu nhắc thuốc:", err);
            setFetchError(err.message || "Không thể kết nối đến máy chủ để tải lịch nhắc thuốc.");
        } finally {
            setLoading(false);
        }

        // Tải lịch tái khám độc lập với lịch nhắc thuốc
        await loadFollowUpData();
    };

    const handleToggleTake = async (id) => {
        const target = reminders.find(r => r.id === id);
        if (!target) return;
        
        const prevStatus = target.isTaken;
        const newStatus = !prevStatus;
        setReminders(reminders.map((r) => r.id === id ? { ...r, isTaken: newStatus } : r));

        try {
            if (target.reminderId) {
                await axiosInstance.put(`/api/utilities/reminders/${target.reminderId}/take`);
            }
        } catch (e) {
            setReminders(reminders.map((r) => r.id === id ? { ...r, isTaken: prevStatus } : r));
            alert(e?.message || "Không thể cập nhật trạng thái uống thuốc. Vui lòng thử lại.");
        }
    };

    const handleCreateReminder = async (e) => {
        e.preventDefault();
        if (!newReminder.medicineName.trim()) {
            alert("Vui lòng nhập tên thuốc!");
            return;
        }
        const targetProfileId = newReminder.patientProfileId || profiles[0]?.patientProfileId;
        if (!targetProfileId) {
            alert("Vui lòng tạo hoặc chọn hồ sơ bệnh nhân trước khi thêm lịch nhắc thuốc!");
            return;
        }
        const numericDosage = parseFloat(String(newReminder.dosage).replace(",", "."));
        if (!Number.isFinite(numericDosage) || numericDosage <= 0) {
            alert("Liều lượng phải là một số lớn hơn 0 (ví dụ: 1 hoặc 1.5)!");
            return;
        }

        setActionLoading(true);
        try {
            const payload = {
                patientProfileId: targetProfileId,
                medicineName: newReminder.medicineName.trim(),
                dosage: numericDosage,
                unit: (newReminder.unit || "Viên").trim(),
                reminderTime: newReminder.reminderTime.length === 5 ? `${newReminder.reminderTime}:00` : newReminder.reminderTime,
                startDate: newReminder.startDate,
                endDate: newReminder.endDate,
                instruction: newReminder.instruction?.trim() || "Uống sau khi ăn"
            };
            const res = await axiosInstance.post("/api/utilities/reminders", payload);
            const saved = unwrapApiData(res, null);
            const created = {
                id: saved?.reminderId || Date.now(),
                reminderId: saved?.reminderId,
                medicineName: saved?.medicineName || payload.medicineName,
                dosage: `${saved?.dosage ?? payload.dosage} ${saved?.unit ?? payload.unit}`,
                time: saved?.reminderTime || newReminder.reminderTime,
                session: newReminder.session,
                isTaken: Boolean(saved?.takenToday ?? saved?.isTakenToday ?? false),
                instruction: saved?.instruction || payload.instruction
            };
            setReminders(prev => [...prev, created]);
            setOpenAddModal(false);
            setNewReminder({
                patientProfileId: targetProfileId,
                medicineName: "",
                dosage: "1",
                unit: "Viên",
                reminderTime: "08:00",
                session: "Sáng",
                instruction: "Uống sau khi ăn",
                startDate: new Date().toISOString().split("T")[0],
                endDate: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
            });
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || "Không thể thêm lịch nhắc thuốc. Vui lòng kiểm tra lại thông tin!");
        } finally {
            setActionLoading(false);
        }
    };

    const submitRating = async () => {
        const targetBookingId = ratingBookingId || availableBookings[0]?.bookingId;
        if (!targetBookingId) {
            alert("Bạn cần có ít nhất một lượt khám để gửi đánh giá!");
            return;
        }
        setSubmittingRating(true);
        try {
            await axiosInstance.post("/api/utilities/ratings", {
                bookingId: targetBookingId,
                stars: ratingStars,
                comment: ratingComment
            });
            alert("Cảm ơn bạn đã gửi đánh giá dịch vụ y tế!");
            setOpenRateModal(false);
            setRatingComment("");
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || "Không thể gửi đánh giá lúc này. Vui lòng thử lại sau!");
        } finally {
            setSubmittingRating(false);
        }
    };

    const takenCount = reminders.filter(r => r.isTaken).length;
    const progressPercent = reminders.length > 0 ? Math.round((takenCount / reminders.length) * 100) : 0;

    const SESSIONS = [
        { key: "Sáng", title: "Buổi Sáng", timeRange: "06:00 - 11:30", icon: <WbSunnyOutlinedIcon fontSize="small" sx={{ color: "#d97706" }} /> },
        { key: "Trưa", title: "Buổi Trưa", timeRange: "11:30 - 14:00", icon: <Brightness5OutlinedIcon fontSize="small" sx={{ color: "#ea580c" }} /> },
        { key: "Chiều", title: "Buổi Chiều", timeRange: "14:00 - 18:30", icon: <WbTwilightOutlinedIcon fontSize="small" sx={{ color: "#7c3aed" }} /> },
        { key: "Tối", title: "Buổi Tối", timeRange: "18:30 - 22:30", icon: <BedtimeOutlinedIcon fontSize="small" sx={{ color: "#2563eb" }} /> }
    ];

    return (
        <Container maxWidth="md" sx={{ py: 3 }}>
            {/* Header Banner */}
            <Paper
                elevation={0}
                sx={{
                    p: { xs: 2.5, md: 3 },
                    mb: 3,
                    borderRadius: 3.5,
                    bgcolor: "#FFFFFF",
                    border: "1px solid rgba(15, 23, 42, 0.08)",
                    boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 2
                }}
            >
                <Box display="flex" alignItems="center" gap={2}>
                    <Box
                        sx={{
                            width: 54,
                            height: 54,
                            borderRadius: 3,
                            bgcolor: "rgba(0, 136, 214, 0.1)",
                            color: "#0088D6",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            border: "1px solid rgba(0, 136, 214, 0.2)"
                        }}
                    >
                        <LocalPharmacyIcon sx={{ fontSize: 30 }} />
                    </Box>
                    <Box>
                        <Box display="flex" alignItems="center" gap={1.2} mb={0.5} flexWrap="wrap">
                            <Chip
                                label="QUẢN LÝ UỐNG THUỐC • MEDICATION ADHERENCE PRO"
                                size="small"
                                sx={{
                                    height: 22,
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                    letterSpacing: "0.06em",
                                    bgcolor: "#EBF5FF",
                                    color: "#0088D6",
                                    borderRadius: 1.5,
                                    border: "1px solid rgba(0, 136, 214, 0.2)"
                                }}
                            />
                            <Chip
                                label="NHẮC NHỞ TỰ ĐỘNG"
                                size="small"
                                sx={{
                                    height: 22,
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                    bgcolor: "rgba(16, 185, 129, 0.1)",
                                    color: "#059669",
                                    borderRadius: 1.5
                                }}
                            />
                        </Box>
                        <Typography variant="h5" fontWeight={800} color="#0F172A" sx={{ letterSpacing: "-0.02em" }}>
                            Nhắc Thuốc & Lịch Tái Khám Thông Minh
                        </Typography>
                        <Typography variant="body2" color="#64748B" sx={{ mt: 0.25 }}>
                            Theo dõi lịch uống thuốc hàng ngày, liều dùng theo cữ và các cuộc hẹn tái khám.
                        </Typography>
                    </Box>
                </Box>
                <Stack direction="row" spacing={1.5}>
                    <Button
                        size="small"
                        variant="outlined"
                        startIcon={<StarIcon fontSize="small" />}
                        onClick={() => setOpenRateModal(true)}
                        sx={{
                            borderRadius: 2.5,
                            textTransform: "none",
                            fontWeight: 700,
                            borderColor: "rgba(15, 23, 42, 0.12)",
                            color: "#334155",
                            bgcolor: "#FFFFFF",
                            "&:hover": { bgcolor: "#F8FAFC", borderColor: "#CBD5E1" }
                        }}
                    >
                        Đánh Giá Bác Sĩ
                    </Button>
                    <Button
                        size="small"
                        variant="contained"
                        startIcon={<AddIcon fontSize="small" />}
                        onClick={() => setOpenAddModal(true)}
                        sx={{
                            borderRadius: 2.5,
                            textTransform: "none",
                            fontWeight: 700,
                            bgcolor: "#0088D6",
                            "&:hover": { bgcolor: "#0077BE" },
                            px: 2
                        }}
                    >
                        Thêm Cữ Thuốc
                    </Button>
                </Stack>
            </Paper>

            {/* Progress Box */}
            <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, border: "1px solid #e2e8f0", bgcolor: "#f8fafc", mb: 3 }}>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                    <Typography variant="body2" fontWeight="600" color="#334155">
                        Tiến độ uống thuốc hôm nay:
                    </Typography>
                    <Typography variant="body2" fontWeight="bold" color="primary.main">
                        {takenCount} / {reminders.length} cữ ({progressPercent}%)
                    </Typography>
                </Box>
                <LinearProgress
                    variant="determinate"
                    value={progressPercent}
                    sx={{
                        height: 8,
                        borderRadius: 4,
                        bgcolor: "#e2e8f0",
                        "& .MuiLinearProgress-bar": {
                            bgcolor: progressPercent === 100 ? "#16a34a" : "#0284c7",
                            borderRadius: 4
                        }
                    }}
                />
            </Paper>

            {/* Tabs: The tab count represents upcoming/today doctor recommendations, not bookings */}
            <Tabs
                value={activeTab}
                onChange={(e, val) => setActiveTab(val)}
                textColor="primary"
                indicatorColor="primary"
                sx={{ mb: 2.5, borderBottom: 1, borderColor: "divider", minHeight: 40 }}
            >
                <Tab icon={<LocalPharmacyIcon fontSize="small" />} iconPosition="start" label="Lịch Uống Thuốc" sx={{ fontWeight: "600", textTransform: "none", py: 1 }} />
                <Tab icon={<EventRepeatIcon fontSize="small" />} iconPosition="start" label={`Lịch Tái Khám (${doctorFollowUps.length})`} sx={{ fontWeight: "600", textTransform: "none", py: 1 }} />
            </Tabs>

            {/* Alert lỗi nhắc thuốc nếu có */}
            {fetchError && (
                <Alert 
                    severity="error" 
                    sx={{ mb: 2.5, borderRadius: 2 }}
                    action={
                        <Button color="inherit" size="small" onClick={loadData}>
                            Thử lại
                        </Button>
                    }
                >
                    {fetchError}
                </Alert>
            )}

            {/* TAB 0: LỊCH UỐNG THUỐC */}
            {activeTab === 0 && (
                <Box display="flex" flexDirection="column" gap={2}>
                    {reminders.length === 0 && !loading && (
                        <Alert severity="info" sx={{ borderRadius: 2 }}>
                            Hiện tại bạn chưa tạo lịch nhắc uống thuốc nào. Nhấn nút "+ Thêm Cữ Thuốc Mới" ở phía trên để tạo lịch nhắc thuốc cho bản thân và người nhà.
                        </Alert>
                    )}
                    {SESSIONS.map((ses) => {
                        const sessionReminders = reminders.filter(r => r.session === ses.key);
                        if (sessionReminders.length === 0) return null;

                        return (
                            <Box key={ses.key}>
                                <Box display="flex" alignItems="center" gap={1} mb={1}>
                                    {ses.icon}
                                    <Typography variant="subtitle2" fontWeight="bold" color="#1e293b">
                                        {ses.title} ({ses.timeRange})
                                    </Typography>
                                </Box>

                                <Stack spacing={1}>
                                    {sessionReminders.map((r) => (
                                        <Card
                                            key={r.id}
                                            elevation={0}
                                            sx={{
                                                borderRadius: 2,
                                                border: "1px solid",
                                                borderColor: r.isTaken ? "#86efac" : "#e2e8f0",
                                                bgcolor: r.isTaken ? "#f0fdf4" : "white",
                                                transition: "0.15s"
                                            }}
                                        >
                                            <CardContent sx={{ p: "12px 16px !important", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                <Box>
                                                    <Box display="flex" alignItems="center" gap={1} mb={0.3}>
                                                        <Chip
                                                            icon={<AccessTimeIcon sx={{ fontSize: "14px !important" }} />}
                                                            label={r.time}
                                                            size="small"
                                                            color={r.isTaken ? "success" : "default"}
                                                            sx={{ height: 22, fontSize: "0.75rem", fontWeight: "600" }}
                                                        />
                                                        <Typography variant="body1" fontWeight="600" color="#0f172a">
                                                            {r.medicineName}
                                                        </Typography>
                                                    </Box>
                                                    <Typography variant="body2" color="text.secondary">
                                                        Liều dùng: <b>{r.dosage}</b>
                                                        {r.instruction && <span style={{ marginLeft: 8, fontStyle: "italic", color: "#64748b" }}>— {r.instruction}</span>}
                                                    </Typography>
                                                </Box>

                                                <FormControlLabel
                                                    control={
                                                        <Checkbox
                                                            checked={r.isTaken}
                                                            onChange={() => handleToggleTake(r.id)}
                                                            color="success"
                                                            size="small"
                                                        />
                                                    }
                                                    label={
                                                        <Typography variant="body2" fontWeight="600" color={r.isTaken ? "success.main" : "text.secondary"}>
                                                            {r.isTaken ? "Đã uống" : "Chưa uống"}
                                                        </Typography>
                                                    }
                                                    sx={{ mr: 0 }}
                                                />
                                            </CardContent>
                                        </Card>
                                    ))}
                                </Stack>
                            </Box>
                        );
                    })}
                </Box>
            )}

            {/* TAB 1: LỊCH HẸN TÁI KHÁM */}
            {activeTab === 1 && (
                <Box display="flex" flexDirection="column" gap={2}>
                    {/* Cảnh báo nếu một số hồ sơ tải không thành công */}
                    {partialErrors.length > 0 && (
                        <Alert severity="warning" sx={{ borderRadius: 2 }}>
                            Một số hồ sơ không thể tải được lịch tái khám: {partialErrors.join("; ")}
                        </Alert>
                    )}

                    {/* MỤC 1: CHỈ ĐỊNH TÁI KHÁM CỦA BÁC SĨ (KHÁM NGOẠI TRÚ) */}
                    <Box>
                        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1} flexWrap="wrap" gap={1}>
                            <Box>
                                <Typography variant="subtitle1" fontWeight="800" color="#0F172A">
                                    Chỉ Định Tái Khám Của Bác Sĩ
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Các ngày hẹn tái khám được ghi nhận trực tiếp từ bệnh án ngoại trú đã hoàn tất của bác sĩ.
                                </Typography>
                            </Box>
                            <Chip
                                label={`${doctorFollowUps.length} chỉ định`}
                                size="small"
                                color={doctorFollowUps.length > 0 ? "primary" : "default"}
                                sx={{ fontWeight: 700 }}
                            />
                        </Box>

                        {/* Xử lý 4 trạng thái: Loading, Error, Empty, Populated - KHÔNG hiện Empty state khi đang tải hoặc lỗi */}
                        {followUpLoading ? (
                            <Paper elevation={0} sx={{ p: 3, textAlign: "center", bgcolor: "#F8FAFC", border: "1px dashed #CBD5E1", borderRadius: 2.5 }}>
                                <CircularProgress size={28} sx={{ color: "#0284C7", mb: 1 }} />
                                <Typography variant="body2" color="text.secondary">
                                    Đang tải danh sách chỉ định tái khám từ bệnh án...
                                </Typography>
                            </Paper>
                        ) : followUpError ? (
                            <Alert
                                severity="error"
                                sx={{ borderRadius: 2 }}
                                action={
                                    <Button color="inherit" size="small" onClick={loadFollowUpData}>
                                        Thử lại
                                    </Button>
                                }
                            >
                                {followUpError}
                            </Alert>
                        ) : doctorFollowUps.length === 0 ? (
                            <Alert severity="info" sx={{ borderRadius: 2 }}>
                                Hiện tại bạn không có lịch hẹn tái khám nào theo chỉ định của bác sĩ.
                            </Alert>
                        ) : (
                            <Stack spacing={1.5}>
                                {doctorFollowUps.map((item) => (
                                    <Card
                                        key={item.recordId}
                                        elevation={0}
                                        sx={{
                                            p: 2.5,
                                            borderRadius: 2.5,
                                            border: "1px solid #BAE6FD",
                                            bgcolor: "#F0F9FF"
                                        }}
                                    >
                                        <Box display="flex" justifyContent="space-between" alignItems="flex-start" flexWrap="wrap" gap={1.5} mb={1.5}>
                                            <Box>
                                                <Typography variant="caption" color="#0284C7" fontWeight="700" textTransform="uppercase">
                                                    Ngày tái khám được khuyến nghị
                                                </Typography>
                                                <Typography variant="h6" fontWeight="800" color="#0369A1">
                                                    📅 {formatFollowUpDate(item.reExaminationDate)}
                                                </Typography>
                                            </Box>
                                            <Button
                                                variant="outlined"
                                                size="small"
                                                onClick={() => navigate("/booking")}
                                                sx={{
                                                    borderRadius: 2,
                                                    textTransform: "none",
                                                    fontWeight: 700,
                                                    color: "#0284C7",
                                                    borderColor: "#BAE6FD",
                                                    "&:hover": { borderColor: "#0284C7", bgcolor: "#E0F2FE" }
                                                }}
                                            >
                                                Đặt lịch khám &rarr;
                                            </Button>
                                        </Box>

                                        <Grid container spacing={1.5}>
                                            <Grid item xs={12} sm={6}>
                                                <Typography variant="caption" color="text.secondary">Bệnh nhân:</Typography>
                                                <Typography variant="body2" fontWeight="700" color="#0F172A">
                                                    👤 {item.patientName || "Bệnh nhân"}
                                                </Typography>
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <Typography variant="caption" color="text.secondary">Bác sĩ phụ trách:</Typography>
                                                <Typography variant="body2" fontWeight="700" color="#0F172A">
                                                    👨‍⚕️ {item.doctorName ? `BS. ${item.doctorName.replace(/^BS\.?\s*/i, "")}` : "Bác sĩ phụ trách"}
                                                </Typography>
                                            </Grid>
                                            {item.treatmentPlan && (
                                                <Grid item xs={12}>
                                                    <Typography variant="caption" color="text.secondary">Kế hoạch điều trị & Dặn dò:</Typography>
                                                    <Typography variant="body2" color="#334155" sx={{ bgcolor: "#FFFFFF", p: 1, borderRadius: 1.5, border: "1px solid #E2E8F0", mt: 0.5 }}>
                                                        {item.treatmentPlan}
                                                    </Typography>
                                                </Grid>
                                            )}
                                        </Grid>
                                    </Card>
                                ))}
                            </Stack>
                        )}
                    </Box>

                    <Divider sx={{ my: 1 }} />

                    {/* MỤC 2: LỊCH KHÁM ĐÃ XÁC NHẬN */}
                    <Box>
                        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1} flexWrap="wrap" gap={1}>
                            <Box>
                                <Typography variant="subtitle1" fontWeight="800" color="#0F172A">
                                    Lịch khám đã xác nhận
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Các cuộc hẹn đã được xếp lịch hoặc thanh toán thành công trong hệ thống.
                                </Typography>
                            </Box>
                            <Chip
                                label={`${confirmedBookings.length} lịch khám`}
                                size="small"
                                color={confirmedBookings.length > 0 ? "success" : "default"}
                                sx={{ fontWeight: 700 }}
                            />
                        </Box>

                        {/* Xử lý 4 trạng thái cho Booking: Loading, Error, Empty, Populated - KHÔNG hiện Empty state khi đang tải hoặc lỗi */}
                        {bookingLoading ? (
                            <Paper elevation={0} sx={{ p: 3, textAlign: "center", bgcolor: "#F8FAFC", border: "1px dashed #CBD5E1", borderRadius: 2.5 }}>
                                <CircularProgress size={28} sx={{ color: "#16A34A", mb: 1 }} />
                                <Typography variant="body2" color="text.secondary">
                                    Đang tải danh sách lịch khám đã xác nhận...
                                </Typography>
                            </Paper>
                        ) : bookingError ? (
                            <Alert
                                severity="error"
                                sx={{ borderRadius: 2 }}
                                action={
                                    <Button color="inherit" size="small" onClick={loadFollowUpData}>
                                        Thử lại
                                    </Button>
                                }
                            >
                                {bookingError}
                            </Alert>
                        ) : confirmedBookings.length === 0 ? (
                            <Alert severity="info" sx={{ borderRadius: 2 }}>
                                Không có lịch khám đã xác nhận nào sắp tới.
                            </Alert>
                        ) : (
                            <Stack spacing={1.5}>
                                {confirmedBookings.map((item, idx) => (
                                    <Card key={item.bookingId || idx} elevation={0} sx={{ p: 2.5, borderRadius: 2.5, border: "1px solid #E2E8F0", bgcolor: "#FFFFFF" }}>
                                        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                                            <Box>
                                                <Typography variant="subtitle2" fontWeight="700" color="#0F172A">
                                                    Mã phiếu: <b style={{ fontFamily: "monospace", color: "#0088D6" }}>{item.bookingCode}</b>
                                                </Typography>
                                                {item.patientName && (
                                                    <Typography variant="caption" color="text.secondary" display="block">
                                                        Bệnh nhân: <b>{item.patientName}</b>
                                                    </Typography>
                                                )}
                                            </Box>
                                            <Chip label="Đã xác nhận" color="success" size="small" sx={{ fontWeight: 600 }} />
                                        </Box>

                                        <Grid container spacing={1.5}>
                                            <Grid item xs={12} sm={6}>
                                                <Typography variant="caption" color="text.secondary">Thời gian khám:</Typography>
                                                <Typography variant="body2" fontWeight="700" color="#0F172A">
                                                    {formatDate(item.bookingDate || item.appointmentDate)} ({item.timeSlot || item.startTime || "08:00"})
                                                </Typography>
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <Typography variant="caption" color="text.secondary">Bác sĩ phụ trách:</Typography>
                                                <Typography variant="body2" fontWeight="700" color="#0F172A">
                                                    {item.doctorName ? `BS. ${item.doctorName.replace(/^BS\.?\s*/i, "")}` : "Bác sĩ phụ trách"}
                                                </Typography>
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <Typography variant="caption" color="text.secondary">Chuyên khoa & Phòng:</Typography>
                                                <Typography variant="body2">{item.departmentName || "Khám Chuyên Khoa"} - {item.roomName || "Chưa xếp phòng"}</Typography>
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <Typography variant="caption" color="text.secondary">Lý do khám:</Typography>
                                                <Typography variant="body2" color="text.secondary">{item.reason || item.symptoms || "Khám sức khỏe"}</Typography>
                                            </Grid>
                                        </Grid>
                                    </Card>
                                ))}
                            </Stack>
                        )}
                    </Box>
                </Box>
            )}

            {/* MODAL THÊM CỮ THUỐC */}
            <Dialog open={openAddModal} onClose={() => setOpenAddModal(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                <form onSubmit={handleCreateReminder}>
                    <DialogTitle sx={{ py: 2, fontWeight: "bold", color: "#0f172a" }}>
                        Thêm Lịch Nhắc Uống Thuốc
                    </DialogTitle>
                    <DialogContent dividers sx={{ p: 2.5 }}>
                        <Box display="flex" flexDirection="column" gap={2}>
                            {profiles.length > 0 && (
                                <FormControl fullWidth size="small" required>
                                    <InputLabel>Hồ sơ bệnh nhân (*)</InputLabel>
                                    <Select
                                        value={newReminder.patientProfileId}
                                        label="Hồ sơ bệnh nhân (*)"
                                        onChange={(e) => setNewReminder({ ...newReminder, patientProfileId: e.target.value })}
                                    >
                                        {profiles.map((p) => (
                                            <MenuItem key={p.patientProfileId} value={p.patientProfileId}>
                                                {p.fullName}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            )}

                            <TextField
                                fullWidth
                                size="small"
                                label="Tên thuốc (*)"
                                placeholder="Ví dụ: Panadol 500mg"
                                value={newReminder.medicineName}
                                onChange={(e) => setNewReminder({ ...newReminder, medicineName: e.target.value })}
                                required
                            />

                            <Grid container spacing={1.5}>
                                <Grid item xs={4}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="number"
                                        inputProps={{ min: 0.25, step: 0.25 }}
                                        label="Liều (*)"
                                        value={newReminder.dosage}
                                        onChange={(e) => setNewReminder({ ...newReminder, dosage: e.target.value })}
                                        required
                                    />
                                </Grid>
                                <Grid item xs={4}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel>Đơn vị</InputLabel>
                                        <Select
                                            value={newReminder.unit || "Viên"}
                                            label="Đơn vị"
                                            onChange={(e) => setNewReminder({ ...newReminder, unit: e.target.value })}
                                        >
                                            <MenuItem value="Viên">Viên</MenuItem>
                                            <MenuItem value="Gói">Gói</MenuItem>
                                            <MenuItem value="Ống">Ống</MenuItem>
                                            <MenuItem value="Thìa">Thìa</MenuItem>
                                            <MenuItem value="Giọt">Giọt</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid item xs={4}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="time"
                                        label="Giờ uống"
                                        value={newReminder.reminderTime}
                                        onChange={(e) => setNewReminder({ ...newReminder, reminderTime: e.target.value })}
                                        InputLabelProps={{ shrink: true }}
                                    />
                                </Grid>
                            </Grid>

                            <Grid container spacing={1.5}>
                                <Grid item xs={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="date"
                                        label="Từ ngày"
                                        value={newReminder.startDate}
                                        onChange={(e) => setNewReminder({ ...newReminder, startDate: e.target.value })}
                                        InputLabelProps={{ shrink: true }}
                                    />
                                </Grid>
                                <Grid item xs={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="date"
                                        label="Đến ngày"
                                        value={newReminder.endDate}
                                        onChange={(e) => setNewReminder({ ...newReminder, endDate: e.target.value })}
                                        InputLabelProps={{ shrink: true }}
                                    />
                                </Grid>
                            </Grid>

                            <FormControl fullWidth size="small">
                                <InputLabel>Cữ uống</InputLabel>
                                <Select
                                    value={newReminder.session}
                                    label="Cữ uống"
                                    onChange={(e) => setNewReminder({ ...newReminder, session: e.target.value })}
                                >
                                    <MenuItem value="Sáng">Buổi Sáng (06:00 - 11:30)</MenuItem>
                                    <MenuItem value="Trưa">Buổi Trưa (11:30 - 14:00)</MenuItem>
                                    <MenuItem value="Chiều">Buổi Chiều (14:00 - 18:30)</MenuItem>
                                    <MenuItem value="Tối">Buổi Tối (18:30 - 22:30)</MenuItem>
                                </Select>
                            </FormControl>

                            <TextField
                                fullWidth
                                size="small"
                                label="Lời dặn"
                                placeholder="Ví dụ: Uống sau ăn no"
                                value={newReminder.instruction}
                                onChange={(e) => setNewReminder({ ...newReminder, instruction: e.target.value })}
                            />
                        </Box>
                    </DialogContent>
                    <DialogActions sx={{ p: 2 }}>
                        <Button size="small" onClick={() => setOpenAddModal(false)}>Hủy</Button>
                        <Button type="submit" size="small" variant="contained" disabled={actionLoading} sx={{ borderRadius: 2, textTransform: "none", bgcolor: "#0284c7" }}>
                            {actionLoading ? <CircularProgress size={18} color="inherit" /> : "Lưu"}
                        </Button>
                    </DialogActions>
                </form>
            </Dialog>

            {/* MODAL ĐÁNH GIÁ */}
            <Dialog open={openRateModal} onClose={() => setOpenRateModal(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
                <DialogTitle sx={{ fontWeight: "bold", color: "#0f172a", textAlign: "center", pt: 2.5 }}>
                    Đánh Giá Dịch Vụ Khám Bệnh
                </DialogTitle>
                <DialogContent sx={{ textAlign: "center", py: 1.5 }}>
                    <Typography variant="body2" color="text.secondary" mb={1.5}>
                        Mức độ hài lòng của bạn với Bác sĩ & Dịch vụ y tế:
                    </Typography>
                    {availableBookings.length > 0 ? (
                        <FormControl fullWidth size="small" sx={{ mb: 1.5, textAlign: "left" }}>
                            <InputLabel>Lượt khám (*)</InputLabel>
                            <Select
                                value={ratingBookingId}
                                label="Lượt khám (*)"
                                onChange={(e) => setRatingBookingId(e.target.value)}
                            >
                                {availableBookings.map((b) => (
                                    <MenuItem key={b.bookingId} value={b.bookingId}>
                                        {b.bookingCode} - {b.doctorName || b.departmentName || "Khám bệnh"} ({formatDate(b.bookingDate)})
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    ) : (
                        <Alert severity="info" sx={{ mb: 1.5, textAlign: "left" }}>
                            Bạn chưa có lượt khám nào để đánh giá.
                        </Alert>
                    )}
                    <MuiRating
                        size="large"
                        value={ratingStars}
                        onChange={(e, val) => setRatingStars(val)}
                        sx={{ fontSize: "2.2rem", mb: 1 }}
                    />
                    <TextField
                        fullWidth
                        size="small"
                        multiline
                        rows={3}
                        label="Nhận xét của bạn (không bắt buộc)"
                        placeholder="Bác sĩ tận tình, hướng dẫn chu đáo..."
                        margin="normal"
                        value={ratingComment}
                        onChange={(e) => setRatingComment(e.target.value)}
                    />
                </DialogContent>
                <DialogActions sx={{ p: 2, justifyContent: "center" }}>
                    <Button size="small" onClick={() => setOpenRateModal(false)}>Hủy</Button>
                    <Button size="small" variant="contained" onClick={submitRating} disabled={submittingRating} sx={{ borderRadius: 2, px: 3, textTransform: "none", bgcolor: "#0284c7" }}>
                        {submittingRating ? "Đang gửi..." : "Gửi đánh giá"}
                    </Button>
                </DialogActions>
            </Dialog>
        </Container>
    );
}
