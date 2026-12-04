import React, { useState, useEffect, useMemo, useCallback } from "react";
import axios from "axios";
import Consultations from "./Consultations";
import DocumentWorkspace from "./DocumentWorkspace";
import AccountForm from "./AccountForm";
import { TRANSLATIONS } from "./agronomyEngine";
import {
  LayoutDashboard,
  Bot,
  Sprout,
  FlaskConical,
  Droplets,
  ShieldAlert,
  Landmark,
  FileText,
  Sparkles,
  UserCheck,
  Settings,
  Search,
  Bell,
  Sun,
  CloudSun,
  CloudRain,
  Wind,
  MapPin,
  ChevronDown,
  ArrowRight,
  Send,
  Leaf,
  Bug,
  Building2,
  FileSpreadsheet,
  Check,
  CheckCheck,
  UploadCloud,
  ExternalLink,
  ChevronRight,
  RefreshCw,
  Copy,
  Download,
  Trash2,
  Menu,
  X,
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  Layers,
  Thermometer,
  Percent,
  CheckCircle2,
  Activity,
  Cpu,
  Database
} from "lucide-react";

// Robust API resolution with fallback
const API_BASE = (
  (import.meta.env && import.meta.env.VITE_API_URL) ||
  "/api"
).replace(/\/+$/, "");

function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

export default function App() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem("agriai.session")); } catch { return null; }
  });
  function changeSession(next) {
    try {
      if (next) sessionStorage.setItem("agriai.session", JSON.stringify(next));
      else sessionStorage.removeItem("agriai.session");
    } catch { /* An in-memory session still works. */ }
    setSession(next);
  }
  return <Workspace key={session?.user?.id ?? "demo"} session={session} changeSession={changeSession}/>;
}

function Workspace({ session, changeSession }) {
  const api = useMemo(() => axios.create({ baseURL: API_BASE, timeout: 30000,
    headers: session ? { Authorization: `Bearer ${session.access_token}` } : {}
  }), [session]);
  const scope = "agriai." + (session?.user?.id ?? "demo") + ".";

  // Navigation & View State
  const [activeTab, setActiveTab] = useState(session?.user.role === "admin" ? "admin" : session?.user.role === "expert" ? "expert-dashboard" : "dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Topbar & Global Search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("Hyderabad");

  // Farmer User State
  const [user, setUser] = useState(() => {
    const saved = readLocal(scope + "profile", {});
    if (session) {
      return { phone: session.user.phone_number || "", state: "", district: "", village: "", farmSize: "", soilType: "", language: "English",
        ...saved, name: saved.name || session.user.full_name, email: session.user.email,
        role: { admin: "Admin", expert: "Expert", farmer: "Farmer" }[session.user.role] };
    }
    return { name: "Guest farmer", email: "", phone: "", state: "",
      district: "", village: "", farmSize: "", soilType: "", language: "English", ...saved, role: "Farmer" };
  });
  const [preferences, setPreferences] = useState(() => readLocal(scope + "settings", { alerts: [true,true,true], language: user.language }));
  const saveLocal = (key, value) => {
    try { localStorage.setItem(scope + key, JSON.stringify(value)); return true; }
    catch { showToast("This browser could not save your changes."); return false; }
  };

  // Weather State
  const [weather, setWeather] = useState({
    temperature: 28,
    condition: "Partly Cloudy",
    location: "Hyderabad",
    humidity: 68,
    windSpeed: 12,
    rainfall: 0,
  });

  // Market Prices State
  const [marketPrices, setMarketPrices] = useState([
    { crop: "Rice", price: "₹2,100", unit: "/qtl", trend: "+1%", isUp: true, iconColor: "#ef4444" },
    { crop: "Maize", price: "₹2,250", unit: "/qtl", trend: "+2%", isUp: true, iconColor: "#3b82f6" },
    { crop: "Cotton", price: "₹6,400", unit: "/qtl", trend: "-1%", isUp: false, iconColor: "#16a34a" },
  ]);

  // AI Chat & RAG State
  const [chatInput, setChatInput] = useState("");
  const [heroInput, setHeroInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState(preferences.language);
  const t = TRANSLATIONS[selectedLanguage] || TRANSLATIONS.English;
  const [chatMessages, setChatMessages] = useState([]);

  // Interactive Tools State
  // Crop Recommendation
  const [cropInputs, setCropInputs] = useState({
    soilType: "Clay loam",
    soilPh: "6.8",
    season: "Kharif",
    nitrogen: "120",
    phosphorus: "50",
    potassium: "50",
    rainfall: "850",
  });
  const [cropResult, setCropResult] = useState(null);

  // Dynamic Processing & Loading States
  const [isCalculatingFert, setIsCalculatingFert] = useState(false);
  const [isGeneratingIrrig, setIsGeneratingIrrig] = useState(false);
  const [isDiagnosingPest, setIsDiagnosingPest] = useState(false);

  // Fertilizer Guidance
  const [fertInputs, setFertInputs] = useState({
    crop: "Rice (Paddy)",
    variety: "",
    growthStage: "Basal / Planting",
    soilType: "Clay loam",
    soilPh: "6.8",
    cultivationArea: 1,
    areaUnit: "acre",
    farmLocation: "Telangana",
    targets: {n: 120, p: 60, k: 40},
    soilTestN: "Medium",
    soilTestP: "Medium",
    soilTestK: "Medium",
    irrigationMethod: "Drip Irrigation",
    previousFertilizer: "",
  });
  const [fertResult, setFertResult] = useState(null);

  // Irrigation Advice
  const [irrigInputs, setIrrigInputs] = useState({
    crop: "Rice",
    growthStage: "Vegetative Stage",
    soilType: "Loamy",
    waterDepth: 1,
    soilMoisture: "Normal",
    cultivationArea: 1,
    irrigationMethod: "Drip Irrigation (Precision)",
    farmLocation: "Telangana",
    weatherCondition: "Partly Cloudy",
    rainfallInfo: "0 mm (Normal dry spell)",
  });
  const [irrigResult, setIrrigResult] = useState(null);

  // Pest Diagnosis
  const [pestInputs, setPestInputs] = useState({
    crop: "Rice (Paddy)",
    variety: "",
    affectedPart: "Leaves",
    symptoms: "",
    growthStage: "Vegetative Stage",
    location: "Telangana",
  });
  const [pestResult, setPestResult] = useState(null);

  const [documents, setDocuments] = useState([]);
  const [listError, setListError] = useState("");
  const loadDocuments = useCallback(async () => {
    try {
      const {data} = await api.get("/documents", {params: {limit: 100}});
      if (!Array.isArray(data)) throw Error();
      setDocuments(data.map(doc => ({ ...doc, name: doc.document_name,
        size: doc.source_kind === "sample" ? "Sample" : Math.ceil((doc.file_size ?? 0) / 1024) + " KB",
        date: doc.processing_status, pages: doc.meta_info?.total_pages || "—" })));
      setListError("");
    } catch { setDocuments([]); setListError("The document list is unavailable. Please retry."); }
  }, [api]);
  useEffect(() => { loadDocuments(); }, [loadDocuments]);
  const [draft, setDraft] = useState(() => readLocal(scope + "consultationDraft", ""));
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
  const [roster, setRoster] = useState([]);
  const [rosterMessage, setRosterMessage] = useState("");
  useEffect(() => {
    if (!session || !notificationsOpen) return;
    let current = true;
    api.get("/notifications").then(({data}) => {
      if (current) {
        setNotifications(data.items.map(n => ({...n, isRead: n.is_read, time: new Date(n.created_at).toLocaleString()})));
        setNotificationError("");
      }
    }).catch(() => { if (current) setNotificationError("Notifications could not be loaded."); });
    return () => { current = false; };
  }, [api, session, notificationsOpen]);

  useEffect(() => {
    if (session?.user.role !== "admin" || activeTab !== "admin") return;
    let current = true;
    api.get("/admin/experts").then(({data}) => {
      if (current) {
        setRoster(data.items);
        setRosterMessage(data.items.length ? "" : "No specialist accounts listed.");
      }
    }).catch(() => { if (current) setRosterMessage("The specialist list could not be loaded."); });
    return () => { current = false; };
  }, [api, session, activeTab]);

  // Admin RAG Evaluation State
  const [ragEvaluationRunning, setRagEvaluationRunning] = useState(false);
  const [ragEvaluationResults, setRagEvaluationResults] = useState(null);
  const [evalMessage, setEvalMessage] = useState("No benchmark run yet.");

  // Toast Helper
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  // Handler: Farmer Consults Agricultural Expert from AI Response
  const handleConsultExpert = async (aiMsg) => {
    if (session) {
      try {
        await api.post("/farmer/expert-requests", {question: aiMsg.question || "Please review this answer",
          ai_response_snapshot: aiMsg.text, source_references: aiMsg.sources || [], crop_name: "Unspecified", category: "Assistant review"});
        setActiveTab("expert-assistance");
        showToast("Consultation saved.");
      } catch { showToast("Could not create the consultation. Please retry."); }
      return;
    }
    setDraft(aiMsg.question || "");
    setActiveTab("expert-assistance");
  };

  // Handler: Run Automated Live RAG Evaluation
  const handleRunRagEvaluation = async () => {
    if (session?.user.role !== "admin") { setEvalMessage("Sign in with an administrator account to run benchmarks."); return; }
    setRagEvaluationRunning(true);
    setRagEvaluationResults(null);
    try {
      const {data} = await api.get("/admin/rag/evaluate", {timeout: 120000});
      if (!data.metrics || !Number.isInteger(data.benchmarks_tested)) throw Error();
      setRagEvaluationResults(data);
      setEvalMessage("");
    } catch { setEvalMessage("Evaluation could not finish. No score is available."); }
    finally { setRagEvaluationRunning(false); }
  };

  async function handleReprocessDocument(doc) {
    try {
      const { data } = await api.post(`/documents/${doc.id}/process`);
      if (data.document_id !== doc.id) throw Error();
      showToast("Document queued. Refresh the library for its status.");
      await loadDocuments();
    } catch { showToast("Could not reprocess this document. Check your access and connection."); }
  }

  // Keyboard shortcut Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const searchInput = document.getElementById("topbar-search-input");
        if (searchInput) searchInput.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Fetch initial data from backend if live
  useEffect(() => {
    const fetchData = async () => {
      try {
        const weatherRes = await axios.get(`${API_BASE}/farm/weather?location=${selectedLocation}`);
        if (weatherRes.data) {
          setWeather({
            temperature: weatherRes.data.temperature || 28,
            condition: weatherRes.data.condition || "Partly Cloudy",
            location: weatherRes.data.location || selectedLocation,
            humidity: weatherRes.data.humidity || 68,
            windSpeed: weatherRes.data.wind_speed || 12,
            rainfall: weatherRes.data.rainfall || 0,
          });
        }
      } catch (err) {
        // Fallback already pre-set
      }
    };
    fetchData();
  }, [selectedLocation]);

  // Handler: Ask AI Assistant
  const handleSendMessage = async (customQuery = null) => {
    const query = customQuery || chatInput;
    if (!query.trim()) return;

    const userMsg = {
      id: Date.now(),
      sender: "user",
      text: query,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    setIsGenerating(true);

    try {
      const res = await api.post("/assistant/query", {
        question: query,
        language: selectedLanguage,
      });

      if (typeof res.data?.answer !== "string" || !res.data.answer.trim()) throw Error("Invalid response");
      const aiMsg = {
        id: Date.now() + 1,
        sender: "ai",
        text: res.data.answer, question: query,
        sources: Array.isArray(res.data.sources) ? res.data.sources : [],
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setChatMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const offline = {
        English: "The document service is unavailable. Please retry when connected.",
        Telugu: "పత్రాల సేవ అందుబాటులో లేదు. కనెక్షన్ వచ్చిన తర్వాత మళ్లీ అడగండి.",
        Hindi: "दस्तावेज़ सेवा उपलब्ध नहीं है। कनेक्शन आने पर फिर पूछें।",
      };
      const aiMsg = {
        id: Date.now() + 1,
        sender: "ai",
        text: offline[selectedLanguage] || offline.English,
        sources: [],
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setChatMessages((prev) => [...prev, aiMsg]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleHeroSubmit = (e) => {
    e.preventDefault();
    if (!heroInput.trim()) return;
    const q = heroInput;
    setHeroInput("");
    setActiveTab("assistant");
    handleSendMessage(q);
  };

  // Multi-Role Dynamic Navigation Definition (Maintains forest-green theme & layout)
  const navItems = user.role === "Expert" ? [
    { id: "expert-dashboard", label: "Expert Dashboard", icon: LayoutDashboard },
    { id: "expert-cases", label: "Case Queue", icon: FileText },
    { id: "expert-profile", label: "Expert Profile", icon: Award },
    { id: "documents", label: t.documents || "Document Library", icon: BookOpen },
    { id: "settings", label: t.settings || "Settings", icon: Settings },
  ] : user.role === "Admin" ? [
    { id: "admin", label: "Admin Operations", icon: Layers },
    { id: "dashboard", label: t.dashboard || "Farmer View", icon: LayoutDashboard },
    { id: "documents", label: t.documents || "Document Library", icon: FileText },
    { id: "settings", label: t.settings || "Settings", icon: Settings },
  ] : [
    { id: "dashboard", label: t.dashboard || "Dashboard", icon: LayoutDashboard },
    { id: "assistant", label: t.assistant || "AI Assistant", icon: Bot },
    { id: "expert-assistance", label: t.expertAssistance || "Expert Assistance", icon: UserCheck },
    { id: "crops", label: t.crops || "Crop Recommendation", icon: Sprout },
    { id: "fertilizer", label: t.fertilizer || "Fertilizer Guidance", icon: FlaskConical },
    { id: "irrigation", label: t.irrigation || "Irrigation Advice", icon: Droplets },
    { id: "pests", label: t.pests || "Pest & Disease Control", icon: ShieldAlert },
    { id: "schemes", label: t.schemes || "Government Schemes", icon: Landmark },
    { id: "documents", label: t.documents || "Document Library", icon: FileText },
    { id: "summarization", label: t.summarization || "Summarization", icon: Sparkles },
    { id: "profile", label: t.profile || "My Farm Profile", icon: UserCheck },
    { id: "settings", label: t.settings || "Settings", icon: Settings },
  ];

  return (
    <div className="agri-app">
      {/* Toast Notification */}
      {toastMessage && (
        <div style={{
          position: "fixed",
          bottom: 24,
          right: 24,
          background: "#15803d",
          color: "#fff",
          padding: "12px 20px",
          borderRadius: 12,
          boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          gap: 10,
          fontWeight: 600,
          fontSize: 13.5
        }}>
          <CheckCircle2 size={18} />
          {toastMessage}
        </div>
      )}

      {/* LEFT SIDEBAR (Dark Forest Green) */}
      {mobileMenuOpen && <button className="menu-backdrop" aria-label="Close menu" onClick={() => setMobileMenuOpen(false)}/>}
      <aside className={`agri-sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
        {/* Brand Logo & Name */}
        <div className="sidebar-logo">
          <div className="logo-badge">
            <Leaf size={24} strokeWidth={2.5} />
          </div>
          <div className="logo-text">
            <h1>AgriAI</h1>
            <span>Smart Farming Assistant</span>
          </div>
        </div>

        {/* Navigation Items (11 links) */}
        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                className={`nav-item ${isActive ? "active" : ""}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={19} strokeWidth={isActive ? 2.3 : 1.8} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Promotional Card */}
        <div className="sidebar-promo">
          <div className="promo-box">
            <div className="promo-header">
              <div className="promo-icon">
                <Leaf size={16} />
              </div>
              <span className="promo-title">Better Farms Brighter Future</span>
            </div>
            <p className="promo-desc">
              Get expert guidance, document search and sustainable farming solutions with AgriAI.
            </p>
            <button
              className="promo-btn"
              onClick={() => setActiveTab("landing")}
            >
              <span>Learn More</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN VIEW AREA */}
      <main className="agri-main">
        {/* TOPBAR */}
        <header className="agri-topbar">
          {/* Mobile hamburger */}
          <button
            className="action-icon-btn mobile-menu-toggle"
            aria-label="Navigation menu" aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          {/* Search Bar */}
          <div className="topbar-search">
            <div className="search-input-wrapper">
              <Search size={16} color="#94a3b8" />
              <input
                id="topbar-search-input"
                type="text"
                placeholder="Search crops, diseases, fertilizers, schemes, or ask anything..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchQuery.trim()) {
                    setActiveTab("assistant");
                    handleSendMessage(searchQuery);
                    setSearchQuery("");
                  }
                }}
              />
              <span className="search-shortcut">Ctrl + K</span>
            </div>
          </div>

          {/* Right Topbar Actions */}
          <div className="topbar-actions" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {/* Topbar Multilingual Selector */}
            <div style={{ display: "flex", gap: 4, background: "#f1f5f9", padding: "3px 4px", borderRadius: 8, alignItems: "center" }}>
              {["English", "Telugu", "Hindi"].map((lang) => {
                const isSel = selectedLanguage === lang;
                return (
                  <button
                    key={lang}
                    onClick={() => {
                      setSelectedLanguage(lang);
                      setUser(prev => ({ ...prev, language: lang }));
                      showToast(`Language switched to ${lang}`);
                    }}
                    style={{
                      padding: "4px 8px",
                      borderRadius: 6,
                      fontSize: 11.5,
                      fontWeight: isSel ? 700 : 500,
                      background: isSel ? "#16a34a" : "transparent",
                      color: isSel ? "#ffffff" : "#475569",
                      border: "none",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                    title={`Switch UI language to ${lang}`}
                  >
                    {lang === "English" ? "EN" : lang === "Telugu" ? "తెలుగు" : "हिन्दी"}
                  </button>
                );
              })}
            </div>

            {/* Weather Pill */}
            <div
              className="weather-pill"
              onClick={() => {
                const nextLoc = selectedLocation === "Hyderabad" ? "Warangal" : selectedLocation === "Warangal" ? "Guntur" : "Hyderabad";
                setSelectedLocation(nextLoc);
                showToast(`Switched weather region to ${nextLoc}`);
              }}
              title="Click to switch farm location"
            >
              <Sun size={17} color="#f59e0b" />
              <span>{weather.temperature}°C</span>
              <span style={{ color: "#6b7280", fontWeight: 400 }}>Sample · {weather.condition}</span>
              <span className="location-tag">
                <MapPin size={13} color="#22c55e" />
                {selectedLocation}
              </span>
            </div>

            {/* Notification Bell */}
            <button
              className="action-icon-btn"
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              title="View In-App Notifications"
              style={{ position: "relative" }}
            >
              <Bell size={18} />
              {notifications.filter(n => !n.isRead).length > 0 && (
                <span className="notification-badge">{notifications.filter(n => !n.isRead).length}</span>
              )}
            </button>

            {/* User Profile Pill & Role Switcher */}
            <div style={{ position: "relative" }}>
              <button
                className="user-profile-btn"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                style={{
                  border: user.role === "Expert" ? "1.5px solid #6366f1" : user.role === "Admin" ? "1.5px solid #d97706" : "1px solid #e2e8f0"
                }}
              >
                <UserCheck size={22} aria-hidden="true" />
                <div className="user-info">
                  <div className="user-name">{user.name}</div>
                  <div className="user-role" style={{
                    color: user.role === "Expert" ? "#4f46e5" : user.role === "Admin" ? "#b45309" : "#16a34a",
                    fontWeight: 700
                  }}>
                    {user.role}
                  </div>
                </div>
                <ChevronDown size={14} color="#64748b" />
              </button>

              {/* Profile & Role Switcher Dropdown */}
              {userMenuOpen && (
                <div style={{
                  position: "absolute",
                  top: "100%",
                  right: 0,
                  marginTop: 8,
                  width: 250,
                  background: "#ffffff",
                  borderRadius: 14,
                  boxShadow: "0 10px 25px rgba(0,0,0,0.12)",
                  border: "1px solid #e2e8f0",
                  padding: 8,
                  zIndex: 60,
                }}>
                  <div style={{ padding: "8px 12px", borderBottom: "1px solid #f1f5f9" }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{user.name}</div>
                    <div style={{ fontSize: 11, color: "#64748b" }}>{user.email}</div>
                  </div>

                  {!session && <div style={{padding: 8}}>
                    <strong>Preview a role</strong>
                    {[
                      ["Farmer", "Farmer", "dashboard"],
                      ["Expert", "Agricultural Expert", "expert-dashboard"],
                      ["Admin", "System Administrator", "admin"],
                    ].map(([role, label, tab]) =>
                      <button key={role} className="nav-item" style={{color: "#164532"}}
                        onClick={() => {
                          setUser(prev => ({...prev, role}));
                          setActiveTab(tab);
                          setUserMenuOpen(false);
                        }}>{label} (demo)</button>)}
                  </div>}
                  <button
                    style={{ width: "100%", padding: "8px 12px", textAlign: "left", fontSize: 12.5, display: "flex", gap: 8, alignItems: "center", border: "none", background: "transparent", cursor: "pointer" }}
                    onClick={() => { setActiveTab("profile"); setUserMenuOpen(false); }}
                  >
                    <UserCheck size={15} /> My Farm Profile
                  </button>
                  <button
                    style={{ width: "100%", padding: "8px 12px", textAlign: "left", fontSize: 12.5, display: "flex", gap: 8, alignItems: "center", border: "none", background: "transparent", cursor: "pointer" }}
                    onClick={() => { setActiveTab("settings"); setUserMenuOpen(false); }}
                  >
                    <Settings size={15} /> Settings
                  </button>
                  <button
                    style={{ width: "100%", padding: "8px 12px", textAlign: "left", fontSize: 12.5, color: "#ef4444", display: "flex", gap: 8, alignItems: "center", borderTop: "1px solid #f1f5f9", background: "transparent", cursor: "pointer" }}
                    onClick={() => { if (session) changeSession(null); else setAuthModalOpen(true); setUserMenuOpen(false); }}
                  >
                    <Activity size={15} /> {session ? "Sign out" : "Sign in"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Notifications Dropdown Tray (Connected to In-App Notifications) */}
        {notificationsOpen && (
          <div style={{
            position: "absolute",
            top: 76,
            right: 32,
            width: 380,
            background: "#ffffff",
            borderRadius: 16,
            boxShadow: "0 15px 35px rgba(0,0,0,0.15)",
            border: "1px solid #e2e8f0",
            padding: 18,
            zIndex: 60,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 8 }}>
                <Bell size={16} color="#16a34a" /> Farm Alerts & In-App Notifications
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  disabled={!notifications.some(n => !n.isRead)}
                  onClick={async () => {
                    try {
                      await api.post("/notifications/mark-all-read");
                      setNotifications(prev => prev.map(n => ({...n, isRead: true})));
                    } catch { showToast("Could not mark notifications as read."); }
                  }}
                  style={{ fontSize: 11, color: "#16a34a", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}
                >
                  Mark all read
                </button>
                <button onClick={() => setNotificationsOpen(false)} style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer" }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 380, overflowY: "auto" }}>
              {notificationError && <p>{notificationError}</p>}
              {!notificationError && !notifications.length && <p>{session ? "No notifications to display." : "Sign in to see your notifications."}</p>}
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (n.type === "expert_response") {
                      setActiveTab("expert-assistance");
                      setNotificationsOpen(false);
                    }
                  }}
                  style={{
                    background: n.type === "expert_response" ? "#f0fdf4" : n.type === "pest_alert" ? "#fef2f2" : "#fffbeb",
                    border: `1px solid ${n.type === "expert_response" ? "#bbf7d0" : n.type === "pest_alert" ? "#fee2e2" : "#fef3c7"}`,
                    padding: 12,
                    borderRadius: 10,
                    cursor: n.type === "expert_response" ? "pointer" : "default"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div style={{
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: n.type === "expert_response" ? "#166534" : n.type === "pest_alert" ? "#991b1b" : "#92400e"
                    }}>
                      {n.title}
                    </div>
                    {!n.isRead && (
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#16a34a", display: "inline-block" }} />
                    )}
                  </div>
                  <div style={{
                    fontSize: 11.5,
                    color: n.type === "expert_response" ? "#15803d" : n.type === "pest_alert" ? "#b91c1c" : "#b45309",
                    marginTop: 3,
                    lineHeight: 1.4
                  }}>
                    {n.message}
                  </div>
                  <div style={{ fontSize: 10, color: "#64748b", marginTop: 4, display: "flex", justifyContent: "space-between" }}>
                    <span>{n.time}</span>
                    {n.type === "expert_response" && (
                      <span style={{ color: "#16a34a", fontWeight: 700 }}>Click to view guidance →</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* BODY CONTENT CONTAINER */}
        <div className="page-container">
          {/* ================================================================ */}
          {/* PAGE 3: FARMER DASHBOARD (EXACT REFERENCE REPLICA)               */}
          {/* ================================================================ */}
          {activeTab === "dashboard" && (
            <div className="dashboard-grid">
              {/* LEFT / CENTER TWO COLUMNS */}
              <div className="main-column">
                {/* 1. Hero Welcome Section */}
                <section className="hero-banner">
                  <div className="hero-content">
                    <div className="hero-left">
                      <h2>Welcome to AgriAI</h2>
                      <h3>Your Smart Farming Assistant</h3>
                      <p>
                        Get expert advice on crops, soil, weather, fertilizers, pest control and government schemes – all in one place.
                      </p>
                    </div>
                    <div className="hero-right-badge">
                      Healthy Soil<br />
                      Happy Farmers<br />
                      Sustainable Future
                    </div>
                  </div>

                  {/* Integrated Search / Question Input */}
                  <form onSubmit={handleHeroSubmit} className="hero-query-bar">
                    <Leaf size={18} color="#16a34a" />
                    <input
                      type="text"
                      placeholder="Ask anything about farming... (e.g., best crop for black soil, fertilizer dosage, pest control)"
                      value={heroInput}
                      onChange={(e) => setHeroInput(e.target.value)}
                    />
                    <button type="submit" className="hero-send-btn">
                      <Send size={15} />
                    </button>
                  </form>
                </section>

                <section className="stats-row" aria-label="Workspace activity">
                  <div className="stat-card"><div className="stat-title">Questions this session</div>
                    <div className="stat-value">{chatMessages.filter(m => m.sender === "user").length}</div></div>
                  <div className="stat-card"><div className="stat-title">Documents in this view</div>
                    <div className="stat-value">{listError ? "Unavailable" : documents.length}</div></div>
                </section>
                {/* 3. Middle Row: Popular Topics & Recent Queries */}
                <div className="middle-row">
                  {/* Popular Topics Card */}
                  <div className="card-box">
                    <div className="card-header">
                      <h3 className="card-title">Popular Topics</h3>
                      <button className="view-all-link" onClick={() => setActiveTab("crops")}>
                        View All →
                      </button>
                    </div>

                    <div className="topics-grid">
                      {/* Topic 1: Crop Selection */}
                      <div className="topic-item" onClick={() => setActiveTab("crops")}>
                        <div className="topic-icon-wrap" style={{ background: "#dcfce7", color: "#16a34a" }}>
                          <Leaf size={20} />
                        </div>
                        <div>
                          <div className="topic-name">Crop Selection</div>
                          <div className="topic-desc">Best crops for your soil and climate</div>
                        </div>
                      </div>

                      {/* Topic 2: Soil Health */}
                      <div className="topic-item" onClick={() => setActiveTab("crops")}>
                        <div className="topic-icon-wrap" style={{ background: "#fef3c7", color: "#d97706" }}>
                          <Sprout size={20} />
                        </div>
                        <div>
                          <div className="topic-name">Soil Health</div>
                          <div className="topic-desc">Soil testing & management tips</div>
                        </div>
                      </div>

                      {/* Topic 3: Irrigation */}
                      <div className="topic-item" onClick={() => setActiveTab("irrigation")}>
                        <div className="topic-icon-wrap" style={{ background: "#cffafe", color: "#0891b2" }}>
                          <Droplets size={20} />
                        </div>
                        <div>
                          <div className="topic-name">Irrigation</div>
                          <div className="topic-desc">Water management and scheduling</div>
                        </div>
                      </div>

                      {/* Topic 4: Fertilizer */}
                      <div className="topic-item" onClick={() => setActiveTab("fertilizer")}>
                        <div className="topic-icon-wrap" style={{ background: "#d1fae5", color: "#059669" }}>
                          <FlaskConical size={20} />
                        </div>
                        <div>
                          <div className="topic-name">Fertilizer</div>
                          <div className="topic-desc">Right fertilizer & dosage</div>
                        </div>
                      </div>

                      {/* Topic 5: Pest Control */}
                      <div className="topic-item" onClick={() => setActiveTab("pests")}>
                        <div className="topic-icon-wrap" style={{ background: "#fee2e2", color: "#dc2626" }}>
                          <Bug size={20} />
                        </div>
                        <div>
                          <div className="topic-name">Pest Control</div>
                          <div className="topic-desc">Identify and manage pests & diseases</div>
                        </div>
                      </div>

                      {/* Topic 6: Government Schemes */}
                      <div className="topic-item" onClick={() => setActiveTab("schemes")}>
                        <div className="topic-icon-wrap" style={{ background: "#f3e8ff", color: "#7e22ce" }}>
                          <Landmark size={20} />
                        </div>
                        <div>
                          <div className="topic-name">Government Schemes</div>
                          <div className="topic-desc">Subsidies, loans & benefits</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Recent Queries Card */}
                  <div className="card-box">
                    <div className="card-header">
                      <h3 className="card-title">Recent Queries</h3>
                      <button className="view-all-link" onClick={() => setActiveTab("assistant")}>
                        View All →
                      </button>
                    </div>

                    <div className="queries-list">
                      {chatMessages.filter(m => m.sender === "user").slice(-5).reverse().map(m =>
                        <button key={m.id} className="query-item" onClick={() => setActiveTab("assistant")}>{m.text}</button>)}
                      {!chatMessages.some(m => m.sender === "user") && <p>Your questions will appear here.</p>}
                    </div>
                  </div>
                </div>

                {/* 4. Bottom Row: 4 Dashboard Widgets */}
                <div className="bottom-grid">
                  {/* Widget 1: AI Farming Assistant Preview */}
                  <div className="card-box">
                    <div className="card-header">
                      <div className="card-title-group">
                        <div style={{ color: "#16a34a", display: "flex" }}>
                          <Bot size={20} />
                        </div>
                        <h3 className="card-title">AI Farming Assistant</h3>
                        <span className="rag-badge">RAG</span>
                      </div>
                    </div>
                    <div style={{ fontSize: 11.5, color: "#6b7280", marginTop: -12, marginBottom: 14 }}>
                      Search excerpts from project samples and uploaded documents.
                    </div>

                    <div className="chat-preview-box">
                      <p>Try asking which airtight bags the storage guide mentions.</p>

                      {/* Quick input row */}
                      <div className="chat-input-row">
                        <input
                          type="text"
                          placeholder="Type your message..."
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSendMessage();
                          }}
                        />
                        <button
                          className="chat-send-btn"
                          onClick={() => handleSendMessage()}
                          disabled={isGenerating}
                        >
                          <Send size={14} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="card-box">
                    <h3 className="card-title">Crop planning</h3>
                    <p>Compare crop profiles with your field inputs.</p>
                    <button className="view-all-link" onClick={() => setActiveTab("crops")}>Open crop comparison →</button>
                  </div>
                  {/* Widget 4: Document Library Preview */}
                  <div className="card-box">
                    <div className="card-header">
                      <div className="card-title-group">
                        <div style={{ color: "#2563eb", display: "flex" }}>
                          <FileText size={20} />
                        </div>
                        <h3 className="card-title">Document Library</h3>
                      </div>
                      <button className="view-all-link" onClick={() => setActiveTab("documents")}>
                        View All →
                      </button>
                    </div>

                    <div className="docs-list">
                      {documents.map((doc, idx) => (
                        <div key={idx} className="doc-item">
                          <FileText size={16} color="#ef4444" />
                          <div className="doc-name">{doc.name}</div>
                          <div className="doc-meta">{doc.size} • {doc.date}</div>
                        </div>
                      ))}
                    </div>

                    {/* Upload Drop Box */}
                    <div
                      className="doc-upload-box"
                      onClick={() => {
                        setActiveTab("documents");
                      }}
                    >
                      <UploadCloud size={20} color="#16a34a" style={{ margin: "0 auto 4px" }} />
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>Upload more documents</div>
                      <div style={{ fontSize: 10, color: "#94a3b8" }}>PDF, DOCX, TXT or Markdown · 25 MB</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT THIRD COLUMN (Quick Actions, Weather, Market Prices) */}
              <div className="side-column">
                {/* 1. Quick Actions Card */}
                <div className="card-box">
                  <div className="card-header">
                    <h3 className="card-title">Quick Actions</h3>
                    <button className="view-all-link" onClick={() => setActiveTab("assistant")}>
                      View All →
                    </button>
                  </div>

                  <div className="action-cards">
                    {/* Action 1 */}
                    <button className="action-btn-card" onClick={() => setActiveTab("assistant")}>
                      <div className="action-icon" style={{ background: "#22c55e", color: "#ffffff" }}>
                        <Bot size={20} />
                      </div>
                      <div className="action-name">Ask AI Assistant</div>
                      <ChevronRight size={16} color="#94a3b8" />
                    </button>

                    {/* Action 2 */}
                    <button className="action-btn-card" onClick={() => setActiveTab("crops")}>
                      <div className="action-icon" style={{ background: "#4ade80", color: "#ffffff" }}>
                        <Sprout size={20} />
                      </div>
                      <div className="action-name">Get Crop Recommendation</div>
                      <ChevronRight size={16} color="#94a3b8" />
                    </button>

                    {/* Action 3 */}
                    <button className="action-btn-card" onClick={() => setActiveTab("fertilizer")}>
                      <div className="action-icon" style={{ background: "#38bdf8", color: "#ffffff" }}>
                        <FlaskConical size={20} />
                      </div>
                      <div className="action-name">Fertilizer Guidance</div>
                      <ChevronRight size={16} color="#94a3b8" />
                    </button>

                    {/* Action 4 */}
                    <button className="action-btn-card" onClick={() => setActiveTab("schemes")}>
                      <div className="action-icon" style={{ background: "#c084fc", color: "#ffffff" }}>
                        <Landmark size={20} />
                      </div>
                      <div className="action-name">View Government Schemes</div>
                      <ChevronRight size={16} color="#94a3b8" />
                    </button>
                  </div>
                </div>

                {/* 2. Current Weather Card */}
                <div className="card-box">
                  <div className="card-header">
                    <h3 className="card-title">Sample weather</h3>
                    <div style={{ fontSize: 12, color: "#6b7280", display: "flex", alignItems: "center", gap: 3 }}>
                      <MapPin size={13} color="#22c55e" /> {selectedLocation}
                    </div>
                  </div>

                  <div className="weather-hero">
                    <CloudSun size={48} color="#f59e0b" />
                    <div>
                      <div className="weather-temp">{weather.temperature}°C</div>
                      <div className="weather-cond">{weather.condition}</div>
                    </div>
                  </div>

                  <div className="weather-metrics-grid">
                    <div>
                      <div className="metric-label">Humidity</div>
                      <div className="metric-val">{weather.humidity}%</div>
                    </div>
                    <div>
                      <div className="metric-label">Wind Speed</div>
                      <div className="metric-val">{weather.windSpeed} km/h</div>
                    </div>
                    <div>
                      <div className="metric-label">Rainfall</div>
                      <div className="metric-val">{weather.rainfall} mm</div>
                    </div>
                  </div>
                </div>

                {/* 3. Market Prices (Today) Card */}
                <div className="card-box">
                  <div className="card-header">
                    <h3 className="card-title">Market Prices <span style={{ fontSize: 12, fontWeight: 400, color: "#6b7280" }}>(sample)</span></h3>
                    <button className="view-all-link" onClick={() => showToast("Showing sample market prices.")}>
                      View All →
                    </button>
                  </div>

                  <div className="market-list">
                    {marketPrices.map((item, idx) => (
                      <div key={idx} className="market-item">
                        <div className="market-crop">
                          <div style={{ width: 8, height: 8, borderRadius: "50%", background: item.iconColor }}></div>
                          <span>{item.crop}</span>
                        </div>
                        <div className="market-price-group">
                          <div className="market-price">{item.price}<span style={{ fontSize: 11, fontWeight: 400 }}>{item.unit}</span></div>
                          <div className="market-trend" style={{ color: item.isUp ? "#16a34a" : "#ef4444" }}>
                            {item.isUp ? "↑" : "↓"} {item.trend}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* PAGE 4: FULL-SCREEN AI ASSISTANT                                 */}
          {/* ================================================================ */}
          {activeTab === "assistant" && (
            <div className="card-box" style={{ maxWidth: 960, margin: "0 auto", minHeight: 640, display: "flex", flexDirection: "column" }}>
              <div className="card-header" style={{ borderBottom: "1px solid #f1f5f9", paddingBottom: 16 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Bot size={24} color="#16a34a" />
                    <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>AgriAI Conversational Assistant</h2>
                    <span className="rag-badge">Document search</span>
                  </div>
                  <p style={{ fontSize: 12.5, color: "#64748b", margin: "4px 0 0" }}>
                    Search sample passages and uploaded documents. Citations identify the stored passage.
                  </p>
                </div>
                {/* Language Switcher */}
                <div style={{ display: "flex", gap: 6, background: "#f1f5f9", padding: 4, borderRadius: 10 }}>
                  {["English", "Telugu", "Hindi"].map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        setSelectedLanguage(lang);
                        showToast(`Assistant response language set to ${lang}`);
                      }}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 600,
                        background: selectedLanguage === lang ? "#16a34a" : "transparent",
                        color: selectedLanguage === lang ? "#fff" : "#475569",
                      }}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              {/* Chat Messages Log */}
              <div style={{ flex: 1, padding: "20px 0", display: "flex", flexDirection: "column", gap: 16, overflowY: "auto" }}>
                {chatMessages.map((msg) => (
                  <div key={msg.id} style={{ display: "flex", flexDirection: "column", alignItems: msg.sender === "user" ? "flex-end" : "flex-start" }}>
                    <div style={{
                      maxWidth: "80%",
                      padding: "14px 18px",
                      borderRadius: msg.sender === "user" ? "18px 18px 2px 18px" : "18px 18px 18px 2px",
                      background: msg.sender === "user" ? "#16a34a" : "#f8faf6",
                      color: msg.sender === "user" ? "#fff" : "#1f2937",
                      border: msg.sender === "user" ? "none" : "1px solid #e2e8d8",
                      fontSize: 14,
                      lineHeight: 1.6,
                    }}>
                      {msg.text}

                      {msg.sources && msg.sources.length > 0 && (
                        <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid #e2e8d8" }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: "#166534", marginBottom: 4 }}>
                            Sources in the project library
                          </div>
                          {msg.sources.map((src, i) => (
                            <div key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#ffffff", padding: "4px 8px", borderRadius: 6, fontSize: 11, color: "#374151", border: "1px solid #e2e8f0", marginRight: 6, marginTop: 4 }}>
                              <FileText size={12} color="#16a34a" /> {src}
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.sender === "ai" && (
                        <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px dashed #d1d5db", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                          <span style={{ fontSize: 11, color: "#64748b" }}>
                            Would you like an agricultural expert to review this question?
                          </span>
                          <button
                            onClick={() => handleConsultExpert(msg)}
                            style={{
                              background: "#0b3322",
                              color: "#86efac",
                              border: "1px solid #16a34a",
                              padding: "6px 14px",
                              borderRadius: 8,
                              fontSize: 12,
                              fontWeight: 600,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              cursor: "pointer",
                            }}
                            title={session ? "Create a consultation" : "Open a demo case on this device"}
                          >
                            <UserCheck size={14} /> 🌾 Consult an Agricultural Expert
                          </button>
                        </div>
                      )}

                      <div style={{ fontSize: 10, opacity: 0.7, textAlign: "right", marginTop: 4 }}>
                        {msg.time} {msg.sender === "user" && "✓✓"}
                      </div>
                    </div>
                  </div>
                ))}

                {isGenerating && (
                  <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#16a34a", fontSize: 13, fontWeight: 600 }}>
                    <RefreshCw size={16} className="animate-spin" /> Searching the document library…
                  </div>
                )}
              </div>

              {/* Suggestions chips */}
              <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 10 }}>
                {[
                  "Best fertilizer schedule for Paddy",
                  "How to manage stem borer in Rice?",
                  "Water saving tips for Drip irrigation",
                  "Eligibility criteria for PM-KISAN subsidy",
                ].map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => handleSendMessage(prompt)}
                    style={{ whiteSpace: "nowrap", background: "#f1f5f9", border: "1px solid #e2e8f0", padding: "6px 12px", borderRadius: 16, fontSize: 11.5, color: "#334155" }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Input row */}
              <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                <input
                  type="text"
                  className="form-control"
                  style={{ flex: 1, padding: "12px 18px", fontSize: 14 }}
                  placeholder="Ask any agricultural question (e.g. soil fertility, bio-pesticides, drip schedules)..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleSendMessage(); }}
                />
                <button
                  className="btn-primary"
                  onClick={() => handleSendMessage()}
                  disabled={isGenerating}
                >
                  <Send size={16} /> Send
                </button>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* PAGE 5: CROP RECOMMENDATION TOOL                                 */}
          {/* ================================================================ */}
          {activeTab === "crops" && (
            <div>
              <div className="tool-page-header">
                <h2>🌾 Agronomic Crop Recommendation Engine</h2>
                <p>Enter your farm soil parameters and environmental conditions to get scientific crop rankings.</p>
              </div>

              <div className="tool-layout">
                {/* Form */}
                <div className="tool-form-card">
                  <h3 style={{ fontSize: 16, fontWeight: 700 }}>Farm Soil & Region Inputs</h3>

                  <div className="form-group">
                    <label>Soil Type</label>
                    <select
                      className="form-control"
                      value={cropInputs.soilType}
                      onChange={(e) => setCropInputs({ ...cropInputs, soilType: e.target.value })}
                    >
                      <option>Clay loam</option>
                      <option>Black cotton soil (Vertisol)</option>
                      <option>Red sandy loam</option>
                      <option>Alluvial soil</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Soil pH ({cropInputs.soilPh})</label>
                    <input
                      type="range"
                      min="5.0"
                      max="8.5"
                      step="0.1"
                      value={cropInputs.soilPh}
                      onChange={(e) => setCropInputs({ ...cropInputs, soilPh: e.target.value })}
                    />
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#6b7280" }}>
                      <span>Acidic (5.0)</span>
                      <span>Neutral (7.0)</span>
                      <span>Alkaline (8.5)</span>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Growing Season</label>
                    <select
                      className="form-control"
                      value={cropInputs.season}
                      onChange={(e) => setCropInputs({ ...cropInputs, season: e.target.value })}
                    >
                      <option>Kharif (Monsoon)</option>
                      <option>Rabi (Winter)</option>
                      <option>Zaid (Summer)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Average Rainfall (mm/year)</label>
                    <input
                      type="number"
                      className="form-control"
                      value={cropInputs.rainfall}
                      onChange={(e) => setCropInputs({ ...cropInputs, rainfall: e.target.value })}
                    />
                  </div>

                  <button
                    className="btn-primary"
                    style={{ marginTop: 10 }}
                    onClick={async () => {
                      try {
                        const res = await axios.post(`${API_BASE}/farm/recommend-crops`, {
                          soil_type: cropInputs.soilType,
                          soil_ph: cropInputs.soilPh,
                          season: cropInputs.season,
                          rainfall: cropInputs.rainfall,
                        });
                        if (!Array.isArray(res.data?.recommendations)) throw Error("Invalid response");
                        setCropResult(res.data);
                        showToast("Crop recommendations calculated successfully!");
                      } catch (e) {
                        setCropResult(null);
                        showToast("Crop matching is unavailable. Please retry.");
                      }
                    }}
                  >
                    <Sprout size={18} /> Recommend Suitable Crops
                  </button>
                </div>

                {/* Results Card */}
                <div className="tool-results-card">
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 16 }}>Crops matching the sample filters</h3>
                  
                  {cropResult ? (
                    <div>
                      <div style={{ display: "grid", gap: 14 }}>
                        {cropResult.recommendations.map((crop, i) => (
                          <div key={i} style={{ border: "1px solid #e2e8f0", borderRadius: 14, padding: 18, background: "#f8fafc" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                              <h4 style={{ fontSize: 16, fontWeight: 800, color: "#111827", margin: 0 }}>{crop.name}</h4>
                              <span style={{ background: "#dcfce7", color: "#166534", padding: "4px 10px", borderRadius: 8, fontSize: 11, fontWeight: 700 }}>
                                {crop.profitability}
                              </span>
                            </div>
                            <p>{crop.suitability} · {crop.source}</p>
                          </div>
                        ))}
                      </div>

                      {cropResult.rationale && (
                        <div style={{ marginTop: 20, background: "#ecfdf5", border: "1px solid #a7f3d0", padding: 14, borderRadius: 12 }}>
                          <h4 style={{ fontSize: 13, fontWeight: 700, color: "#065f46", margin: "0 0 6px" }}>Agronomic Recommendation Factors:</h4>
                          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: "#047857" }}>
                            {cropResult.rationale.map((r, i) => <li key={i}>{r}</li>)}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>
                      <Sprout size={48} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
                      <p>Adjust your soil parameters on the left and click "Recommend Suitable Crops" to generate agronomic guidance.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* PAGE 6: FERTILIZER GUIDANCE CALCULATOR                           */}
          {/* ================================================================ */}
          {activeTab === "fertilizer" && (
            <div>
              <div className="tool-page-header">
                <h2>🧪 {t.fertTitle || "Balanced Fertilizer & Nutrient Guidance"}</h2>
                <p>Enter nutrient targets (kg per hectare) to calculate fertilizer product quantities for your cultivation area.</p>
              </div>

              <div className="tool-layout">
                <div className="tool-form-card">
                  <h3 style={{ fontSize: 16, fontWeight: 700 }}>{t.cropGrowthStage || "Crop & Soil Parameters"}</h3>
                  
                  <div className="form-group">
                    <label>{t.targetCrop || "Target Crop"}</label>
                    <select
                      className="form-control"
                      value={fertInputs.crop}
                      onChange={(e) => setFertInputs({ ...fertInputs, crop: e.target.value })}
                    >
                      <option>Rice (Paddy)</option>
                      <option>Cotton</option>
                      <option>Chilli / Spices</option>
                      <option>Tomato / Vegetables</option>
                      <option>Maize (Corn)</option>
                      <option>Groundnut (Peanut)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>{t.currentGrowthStage || "Current Growth Stage"}</label>
                    <select
                      className="form-control"
                      value={fertInputs.growthStage}
                      onChange={(e) => setFertInputs({ ...fertInputs, growthStage: e.target.value })}
                    >
                      <option>Basal / Sowing / Planting</option>
                      <option>Active Tillering / Early Vegetative</option>
                      <option>Square / Pegging / Flowering</option>
                      <option>Panicle / Boll / Fruit Development</option>
                    </select>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div className="form-group">
                      <label>{t.soilType || "Soil Type"}</label>
                      <select
                        className="form-control"
                        value={fertInputs.soilType}
                        onChange={(e) => setFertInputs({ ...fertInputs, soilType: e.target.value })}
                      >
                        <option>Clay loam</option>
                        <option>Sandy loam</option>
                        <option>Deep black cotton soil</option>
                        <option>Red sandy loam</option>
                        <option>Alluvial soil</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>{t.cultivationArea || "Cultivation Area (Acres)"}</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="100"
                        className="form-control"
                        value={fertInputs.cultivationArea}
                        onChange={(e) => setFertInputs({ ...fertInputs, cultivationArea: e.target.value })}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div className="form-group">
                      <label>{t.soilPh || "Soil pH"}</label>
                      <input
                        type="number"
                        step="0.1"
                        min="4.0"
                        max="9.5"
                        className="form-control"
                        value={fertInputs.soilPh}
                        onChange={(e) => setFertInputs({ ...fertInputs, soilPh: e.target.value })}
                      />
                    </div>

                    <div className="form-group">
                      <label>Irrigation System</label>
                      <select
                        className="form-control"
                        value={fertInputs.irrigationMethod}
                        onChange={(e) => setFertInputs({ ...fertInputs, irrigationMethod: e.target.value })}
                      >
                        <option>Drip Irrigation (Precision)</option>
                        <option>Sprinkler System</option>
                        <option>Surface / Furrow</option>
                        <option>Alternate Wetting and Drying (AWD)</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: 12, background: "#f8fafc" }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: "#374151", marginBottom: 8 }}>
                      Nutrient Targets (kg per hectare)
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
                      {["n", "p", "k"].map((key, i) => (
                        <div key={key} className="form-group">
                          <label>{["Nitrogen (N)", "P₂O₅", "K₂O"][i]}</label>
                          <input
                            className="form-control"
                            type="number"
                            min="0"
                            step="any"
                            value={fertInputs.targets[key]}
                            onChange={(e) => setFertInputs({ ...fertInputs, targets: { ...fertInputs.targets, [key]: e.target.value } })}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                  <button
                    className="btn-primary"
                    style={{ marginTop: 10 }}
                    disabled={isCalculatingFert}
                    onClick={async () => {
                      setIsCalculatingFert(true);
                      try {
                        const res = await axios.post(`${API_BASE}/farm/fertilizer-guidance`, {
                          ...fertInputs,
                          nutrient_targets: fertInputs.targets,
                          cultivation_area: fertInputs.cultivationArea,
                          growth_stage: fertInputs.growthStage,
                          soil_type: fertInputs.soilType,
                          soil_ph: fertInputs.soilPh,
                          language: selectedLanguage,
                        });
                        if (res.data && res.data.fertilizer_quantity_per_acre) {
                          setFertResult(res.data);
                        } else {
                          throw new Error("Invalid format");
                        }
                        showToast(selectedLanguage === "Telugu" ? "ఎరువుల మోతాదులు విజయవంతంగా లెక్కించబడ్డాయి!" : "Fertilizer dosages calculated dynamically!");
                      } catch (err) {
                        setFertResult(null);
                        showToast("Calculation unavailable. Check the inputs and connection.");
                      } finally {
                        setIsCalculatingFert(false);
                      }
                    }}
                  >
                    <FlaskConical size={18} /> {isCalculatingFert ? "Calculating..." : (t.calcFertBtn || "Calculate Fertilizer Plan")}
                  </button>
                </div>

                <div className="tool-results-card">
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 16 }}>
                    Fertilizer Quantities ({fertResult?.cultivation_area || `${fertInputs.cultivationArea || 2} acres`})
                  </h3>
                  {fertResult ? (
                    <div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20 }}>
                        {Object.entries(fertResult.fertilizer_quantity_per_acre).map(([name, qty], idx) => (
                          <div key={idx} style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: 14, borderRadius: 12, textAlign: "center" }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: "#166534" }}>{name}</div>
                            <div style={{ fontSize: 16, fontWeight: 800, color: "#111827", marginTop: 4 }}>{qty}</div>
                          </div>
                        ))}
                      </div>

                      <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>{t.splitTimeline || "Split Application Timeline:"}</h4>
                      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
                        {fertResult.application_schedule.map((item, idx) => (
                          <div key={idx} style={{ border: "1px solid #e2e8f0", padding: 12, borderRadius: 10, background: "#f8fafc" }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a" }}>{item.timing}</div>
                            <div style={{ fontSize: 12.5, color: "#166534", marginTop: 2 }}>{item.fertilizer}</div>
                          </div>
                        ))}
                      </div>

                      <p>{fertResult.source}</p>
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>
                      <FlaskConical size={48} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
                      <p>{t.selectCropPrompt || "Select your crop and growth stage to generate customized nutrient advice."}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* PAGE 7: IRRIGATION ADVICE                                        */}
          {/* ================================================================ */}
          {activeTab === "irrigation" && (
            <div>
              <div className="tool-page-header">
                <h2>💧 {t.irrigTitle || "Smart Irrigation Scheduling & Water Management"}</h2>
                <p>Calculate irrigation water volume in litres from water depth and cultivation area.</p>
              </div>

              <div className="tool-layout">
                <div className="tool-form-card">
                  <h3 style={{ fontSize: 16, fontWeight: 700 }}>{t.fieldWaterParams || "Field Water Parameters"}</h3>
                  
                  <div className="form-group">
                    <label>{t.crop || "Crop"}</label>
                    <select
                      className="form-control"
                      value={irrigInputs.crop}
                      onChange={(e) => setIrrigInputs({ ...irrigInputs, crop: e.target.value })}
                    >
                      <option>Rice</option>
                      <option>Cotton</option>
                      <option>Chilli</option>
                      <option>Tomato</option>
                      <option>Maize</option>
                      <option>Groundnut</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>{t.irrigSystem || "Irrigation System"}</label>
                    <select
                      className="form-control"
                      value={irrigInputs.irrigationMethod}
                      onChange={(e) => setIrrigInputs({ ...irrigInputs, irrigationMethod: e.target.value })}
                    >
                      <option>Drip Irrigation (Precision)</option>
                      <option>Sprinkler System</option>
                      <option>Alternate Wetting and Drying (AWD)</option>
                      <option>Furrow / Basin Irrigation</option>
                      <option>Flood Irrigation</option>
                    </select>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div className="form-group">
                      <label>{t.currentGrowthStage || "Growth Stage"}</label>
                      <select
                        className="form-control"
                        value={irrigInputs.growthStage}
                        onChange={(e) => setIrrigInputs({ ...irrigInputs, growthStage: e.target.value })}
                      >
                        <option>Initial Vegetative Stage</option>
                        <option>Peak Flowering & Reproductive</option>
                        <option>Fruit / Boll / Grain Filling</option>
                        <option>Maturity & Ripening</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>{t.cultivationArea || "Cultivation Area (Acres)"}</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="100"
                        className="form-control"
                        value={irrigInputs.cultivationArea}
                        onChange={(e) => setIrrigInputs({ ...irrigInputs, cultivationArea: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>{t.soilType || "Soil Type"}</label>
                    <select
                      className="form-control"
                      value={irrigInputs.soilType}
                      onChange={(e) => setIrrigInputs({ ...irrigInputs, soilType: e.target.value })}
                    >
                      <option>Loamy</option>
                      <option>Sandy / Light Soil</option>
                      <option>Black Cotton / Heavy Clay</option>
                      <option>Red Loam</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Water depth (mm)</label>
                    <input className="form-control" type="number" min="0" step="any" value={irrigInputs.waterDepth} onChange={e => setIrrigInputs({...irrigInputs, waterDepth: e.target.value})}/>
                  </div>
                  <button
                    className="btn-primary"
                    style={{ marginTop: 10 }}
                    disabled={isGeneratingIrrig}
                    onClick={async () => {
                      setIsGeneratingIrrig(true);
                      try {
                        const res = await axios.post(`${API_BASE}/farm/irrigation-advice`, {
                          ...irrigInputs,
                          water_depth_mm: irrigInputs.waterDepth,
                          cultivation_area: irrigInputs.cultivationArea,
                          irrigation_method: irrigInputs.irrigationMethod,
                          soil_type: irrigInputs.soilType,
                          language: selectedLanguage,
                        });
                        if (res.data && res.data.daily_water_need) {
                          setIrrigResult(res.data);
                        } else {
                          throw new Error("Invalid format");
                        }
                        showToast(selectedLanguage === "Telugu" ? "నీటిపారుదల షెడ్యూల్ విజయవంతంగా రూపొందించబడింది!" : "Irrigation schedule generated dynamically!");
                      } catch (err) {
                        setIrrigResult(null);
                        showToast("Calculation unavailable. Check the inputs and connection.");
                      } finally {
                        setIsGeneratingIrrig(false);
                      }
                    }}
                  >
                    <Droplets size={18} /> {isGeneratingIrrig ? "Generating..." : (t.genIrrigBtn || "Generate Irrigation Schedule")}
                  </button>
                </div>

                <div className="tool-results-card">
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 16 }}>Volume calculation</h3>
                  {irrigResult ? (
                    <div>
                      <div style={{ background: "#ecfeff", border: "1px solid #a5f3fc", padding: 16, borderRadius: 12, marginBottom: 16 }}>
                        <div style={{ fontSize: 13, color: "#0e7490", fontWeight: 700 }}>Water volume</div>
                        <div style={{ fontSize: 20, fontWeight: 800, color: "#155e75", marginTop: 2 }}>{irrigResult.daily_water_need}</div>
                      </div>
                      <p>{irrigResult.source}</p>
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>
                      <Droplets size={48} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
                      <p>{t.selectCropPrompt || "Select your crop and irrigation method to see water requirements."}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* PAGE 8: PEST & DISEASE CONTROL                                   */}
          {/* ================================================================ */}
          {activeTab === "pests" && (
            <div>
              <div className="tool-page-header">
                <h2>🛡️ {t.pestTitle || "Pest & Disease Diagnostic Hub"}</h2>
                <p>{t.pestSubtitle || "Describe field observations to look for a possible symptom match."}</p>
              </div>

              <div className="tool-layout">
                <div className="tool-form-card">
                  <h3 style={{ fontSize: 16, fontWeight: 700 }}>{t.observedSymptoms || "Observed Symptoms & Plant Part"}</h3>
                  
                  <div className="form-group">
                    <label>{t.crop || "Crop"}</label>
                    <select
                      className="form-control"
                      value={pestInputs.crop}
                      onChange={(e) => setPestInputs({ ...pestInputs, crop: e.target.value })}
                    >
                      <option>Rice (Paddy)</option>
                      <option>Chilli</option>
                      <option>Cotton</option>
                      <option>Tomato</option>
                      <option>Maize</option>
                      <option>Groundnut</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>{t.affectedPlantPart || "Affected Plant Part"}</label>
                    <select
                      className="form-control"
                      value={pestInputs.affectedPart}
                      onChange={(e) => setPestInputs({ ...pestInputs, affectedPart: e.target.value })}
                    >
                      <option>Leaves</option>
                      <option>Roots</option>
                      <option>Stem</option>
                      <option>Fruits / Pods</option>
                      <option>Flowers / Panicle</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>{t.describeSymptoms || "Observed Symptoms"}</label>
                    <textarea
                      className="form-control"
                      rows="3"
                      value={pestInputs.symptoms}
                      onChange={(e) => setPestInputs({ ...pestInputs, symptoms: e.target.value })}
                      placeholder={t.symptomsPlaceholder || "e.g. Yellow leaves with folding, holes in stem, wilting roots, white powdery spots..."}
                    />
                  </div>

                  <button
                    className="btn-primary"
                    style={{ marginTop: 10 }}
                    disabled={isDiagnosingPest}
                    onClick={async () => {
                      setIsDiagnosingPest(true);
                      try {
                        const res = await axios.post(`${API_BASE}/farm/pest-control`, {
                          ...pestInputs,
                          affected_part: pestInputs.affectedPart,
                          language: selectedLanguage,
                        });
                        if (!["possible_match", "insufficient_evidence"].includes(res.data?.status)) throw Error("Invalid response");
                        setPestResult(res.data);
                      } catch {
                        setPestResult({ status: "unavailable", symptoms: "The symptom checker is unavailable. Please retry when connected." });
                      } finally {
                        setIsDiagnosingPest(false);
                      }
                    }}
                  >
                    <Bug size={18} /> {isDiagnosingPest ? "Diagnosing..." : (t.diagnoseBtn || "Diagnose Pest & Disease")}
                  </button>
                </div>

                <div className="tool-results-card">
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 16 }}>{t.findingsHeader || "Symptom observations"}</h3>
                  {pestResult ? (
                    <div>
                      <h4>{pestResult.status === "possible_match" ? "Possible symptom match" : pestResult.status === "unavailable" ? "Service unavailable" : "More information needed"}</h4>
                      {pestResult.identified_pest_or_disease && <p><strong>{pestResult.identified_pest_or_disease}</strong></p>}
                      <p>{pestResult.symptoms}</p>
                      {pestResult.status === "possible_match" && <p>An agricultural expert can confirm the cause from a field inspection.</p>}
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", padding: 40, color: "#94a3b8" }}>
                      <Bug size={48} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
                      <p>{t.symptomsPlaceholder || "Describe observed symptoms to run diagnostic matching."}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* PAGE 9: GOVERNMENT SCHEMES DIRECTORY                             */}
          {/* ================================================================ */}
          {activeTab === "schemes" && <section className="card-box document-workspace"><h2>Government scheme directory</h2>
            <p>Open the official portal for current eligibility, benefits and application requirements.</p>
            <ul>{[
  [
    "PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)",
    "Income Support",
    "https://pmkisan.gov.in"
  ],
  [
    "PMFBY (Pradhan Mantri Fasal Bima Yojana)",
    "Crop Insurance",
    "https://pmfby.gov.in"
  ],
  [
    "PMKSY (Per Drop More Crop - Micro Irrigation)",
    "Irrigation Subsidy",
    "https://pmksy.gov.in"
  ],
  [
    "Soil Health Card Scheme",
    "Soil Health",
    "https://soilhealth.dac.gov.in"
  ],
  [
    "SMAM (Sub-Mission on Agricultural Mechanization)",
    "Farm Machinery",
    "https://agrimachinery.nic.in"
  ],
  [
    "PKVY (Paramparagat Krishi Vikas Yojana)",
    "Organic Farming",
    "https://pgsindia-ncof.gov.in"
  ]
].map(([name, category, url]) => <li key={url}><span>{name} · {category}</span>
              <a href={url} target="_blank" rel="noopener noreferrer">Official portal</a></li>)}</ul></section>}

          {/* ================================================================ */}
          {/* PAGE 10: DOCUMENT LIBRARY MANAGER                                */}
          {/* ================================================================ */}
          {(activeTab === "documents" || activeTab === "summarization") && <DocumentWorkspace
            key={activeTab} docs={documents} listError={listError} api={api} reload={loadDocuments}
            signedIn={!!session} signIn={() => setAuthModalOpen(true)} summary={activeTab === "summarization"} />}

          {/* ================================================================ */}
          {/* PAGE 12: MY FARM PROFILE                                         */}
          {/* ================================================================ */}
          {activeTab === "profile" && (
            <div>
              <div className="tool-page-header">
                <h2>🧑‍🌾 Farmer Profile & Field Registry</h2>
                <p>Manage your land records, soil characteristics, and primary crops to receive personalized advisory.</p>
              </div>

              <div className="card-box" style={{ maxWidth: 760, margin: "0 auto" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
                  <div className="form-group">
                    <label>Farmer Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={user.name}
                      onChange={(e) => setUser({ ...user, name: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>Mobile Number</label>
                    <input
                      type="text"
                      className="form-control"
                      value={user.phone}
                      onChange={(e) => setUser({ ...user, phone: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>State</label>
                    <input
                      type="text"
                      className="form-control"
                      value={user.state}
                      onChange={(e) => setUser({ ...user, state: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>District</label>
                    <input
                      type="text"
                      className="form-control"
                      value={user.district}
                      onChange={(e) => setUser({ ...user, district: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>Total Land Size</label>
                    <input
                      type="text"
                      className="form-control"
                      value={user.farmSize}
                      onChange={(e) => setUser({ ...user, farmSize: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>Primary Soil Type</label>
                    <select
                      className="form-control"
                      value={user.soilType}
                      onChange={(e) => setUser({ ...user, soilType: e.target.value })}
                    >
                      <option>Clay Loam</option>
                      <option>Black Cotton Soil</option>
                      <option>Red Sandy Loam</option>
                      <option>Alluvial Soil</option>
                    </select>
                  </div>
                </div>

                <button
                  className="btn-primary"
                  style={{ marginTop: 24 }}
                  onClick={() => saveLocal("profile", user) && showToast("Profile saved on this device.")}
                >
                  <Check size={16} /> Save Profile Changes
                </button>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* PAGE 13: SETTINGS                                                */}
          {/* ================================================================ */}
          {activeTab === "settings" && (
            <div>
              <div className="tool-page-header">
                <h2>⚙️ Application Settings & Preferences</h2>
                <p>Configure language preferences, alert thresholds, and system connectivity.</p>
              </div>

              <div className="card-box" style={{ maxWidth: 760, margin: "0 auto" }}>
                <h3 className="card-title" style={{ marginBottom: 14 }}>Preferences for this device</h3>

                <div className="form-group" style={{ marginBottom: 16 }}>
                  <label>Preferred Language</label>
                  <select
                    className="form-control"
                    value={selectedLanguage}
                    onChange={(e) => {
                      setUser({ ...user, language: e.target.value });
                      setSelectedLanguage(e.target.value);
                      showToast(`Language set to ${e.target.value}`);
                    }}
                  >
                    <option>English</option>
                    <option>Telugu</option>
                    <option>Hindi</option>
                  </select>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 24 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, cursor: "pointer" }}>
                    <input type="checkbox" checked={preferences.alerts[0]} onChange={e => setPreferences({ ...preferences, alerts: preferences.alerts.map((v, i) => i === 0 ? e.target.checked : v) })} /> Pest updates (demo preference)
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, cursor: "pointer" }}>
                    <input type="checkbox" checked={preferences.alerts[1]} onChange={e => setPreferences({ ...preferences, alerts: preferences.alerts.map((v, i) => i === 1 ? e.target.checked : v) })} /> Daily weather and irrigation forecast notifications
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, cursor: "pointer" }}>
                    <input type="checkbox" checked={preferences.alerts[2]} onChange={e => setPreferences({ ...preferences, alerts: preferences.alerts.map((v, i) => i === 2 ? e.target.checked : v) })} /> Government scheme application deadline reminders
                  </label>
                </div>

                <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: 14, borderRadius: 12, marginBottom: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>System Architecture & Status</div>
                  <div style={{ fontSize: 11.5, color: "#64748b" }}>
                    FastAPI serves search requests. Embeddings use all-MiniLM-L6-v2. The database depends on the server configuration.
                  </div>
                </div>

                <button
                  className="btn-primary"
                  onClick={() => saveLocal("settings", {...preferences, language: selectedLanguage}) && showToast("Preferences saved on this device.")}
                >
                  Save Settings
                </button>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* PAGE 1: LANDING PAGE SHOWCASE                                    */}
          {/* ================================================================ */}
          {activeTab === "landing" && (
            <div style={{ maxWidth: 1080, margin: "0 auto" }}>
              <div style={{ textAlign: "center", padding: "40px 20px 60px" }}>
                <span style={{ background: "#dcfce7", color: "#166534", padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>
                  🌱 SMART AGRICULTURE FOR A SUSTAINABLE FUTURE
                </span>
                <h1 style={{ fontFamily: "var(--font-heading)", fontSize: 44, fontWeight: 800, color: "#0f172a", margin: "16px 0 12px" }}>
                  AI Smart Farming Assistant – AgriAI
                </h1>
                <p style={{ fontSize: 16, color: "#64748b", maxWidth: 680, margin: "0 auto 28px", lineHeight: 1.6 }}>
                  Search example passages and uploaded documents using retrieval-augmented generation.
                </p>
                <button
                  className="btn-primary"
                  style={{ margin: "0 auto", padding: "14px 28px", fontSize: 15 }}
                  onClick={() => setActiveTab("dashboard")}
                >
                  <LayoutDashboard size={18} /> Open Farmer Dashboard
                </button>
              </div>

              {/* RAG Workflow Infographic */}
              <div className="card-box" style={{ marginBottom: 40, textAlign: "center" }}>
                <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 10 }}>How AgriAI RAG Pipeline Works</h3>
                <p style={{ fontSize: 13, color: "#64748b", maxWidth: 600, margin: "0 auto 24px" }}>
                  The assistant searches stored passages and checks relevance before answering.
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, textAlign: "left" }}>
                  <div style={{ background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                    <div style={{ background: "#dbeafe", color: "#2563eb", width: 32, height: 32, borderRadius: 8, display: "grid", placeItems: "center", fontWeight: 800, marginBottom: 10 }}>1</div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>Ingestion</div>
                    <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>Pages from uploaded documents are split into passages.</div>
                  </div>
                  <div style={{ background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                    <div style={{ background: "#fef3c7", color: "#d97706", width: 32, height: 32, borderRadius: 8, display: "grid", placeItems: "center", fontWeight: 800, marginBottom: 10 }}>2</div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>Vector Indexing</div>
                    <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>SQLite supports the local demo. PostgreSQL with pgvector and Qdrant are supported by the backend.</div>
                  </div>
                  <div style={{ background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                    <div style={{ background: "#cffafe", color: "#0891b2", width: 32, height: 32, borderRadius: 8, display: "grid", placeItems: "center", fontWeight: 800, marginBottom: 10 }}>3</div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>Semantic Match</div>
                    <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>Farmer queries retrieve top-k most relevant agricultural passages.</div>
                  </div>
                  <div style={{ background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                    <div style={{ background: "#dcfce7", color: "#16a34a", width: 32, height: 32, borderRadius: 8, display: "grid", placeItems: "center", fontWeight: 800, marginBottom: 10 }}>4</div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>Grounded Answer</div>
                    <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>The app shows source excerpts, or uses a configured generation service to compose an answer.</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* ADMIN DASHBOARD VIEW                                             */}
          {/* ================================================================ */}
          {activeTab === "admin" && (
            <div>
              <div className="tool-page-header">
                <h2>📊 AgriAI System Administrator & Knowledge Operations</h2>
                <p>Document processing and retrieval benchmarks.</p>
              </div>

              <div className="card-box" style={{ marginBottom: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <div>
                    <h3 className="card-title" style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                      <Activity size={18} color="#16a34a" /> Automated RAG Evaluation & Groundedness Verification
                    </h3>
                    <p style={{ fontSize: 12, color: "#64748b", margin: "4px 0 0" }}>
                      Checks five project examples against their expected documents and page numbers.
                    </p>
                  </div>
                  <button
                    className="btn-primary"
                    onClick={handleRunRagEvaluation}
                    disabled={ragEvaluationRunning}
                    style={{ padding: "8px 16px", fontSize: 12.5 }}
                  >
                    {ragEvaluationRunning ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" /> Running Benchmarks...
                      </>
                    ) : (
                      <>
                        <CheckCheck size={15} /> Run Live RAG Evaluation
                      </>
                    )}
                  </button>
                </div>

                {evalMessage && <p role="status">{evalMessage}</p>}
                {ragEvaluationResults && <div>
                  <strong>{ragEvaluationResults.benchmarks_passed} of {ragEvaluationResults.benchmarks_tested} sample cases passed</strong>
                  <p>Expected document and page cited on {ragEvaluationResults.metrics.source_correctness}% of questions.</p>
                </div>}
              </div>

              <section className="card-box" style={{marginBottom: 24}}>
                <h3 className="card-title">Specialist accounts</h3>
                {session?.user.role === "admin" ? <>
                  <p>{rosterMessage}</p>
                  {roster.map(expert => <p key={expert.id}>{expert.full_name} · {expert.approval_status}</p>)}
                </> : <p>Sign in with an administrator account to view the directory.</p>}
              </section>
              {/* DOCUMENT MANAGEMENT & REPROCESSING */}
              <div className="card-box">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <div>
                    <h3 className="card-title" style={{ margin: 0 }}>Agricultural Document Ingestion History & Reprocessing</h3>
                    <p style={{ fontSize: 12, color: "#64748b", margin: "4px 0 0" }}>
                      Verify provenance, chunking parameters, and trigger background re-indexing.
                    </p>
                  </div>
                  <button
                    className="btn-primary"
                    style={{ padding: "6px 12px", fontSize: 12 }}
                    onClick={() => setActiveTab("documents")}
                  >
                    <UploadCloud size={14} /> Add Document
                  </button>
                </div>

                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", textAlign: "left", borderBottom: "2px solid #e2e8f0" }}>
                        <th style={{ padding: "10px 12px" }}>Document Name</th>
                        <th style={{ padding: "10px 12px" }}>Pages</th>
                        <th style={{ padding: "10px 12px" }}>Size</th>
                        <th style={{ padding: "10px 12px" }}>Processing Status</th>
                        <th style={{ padding: "10px 12px", textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {documents.map((doc, idx) => (
                        <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                          <td style={{ padding: "10px 12px", fontWeight: 600 }}>{doc.name}</td>
                          <td style={{ padding: "10px 12px", color: "#64748b" }}>{doc.pages}</td>
                          <td style={{ padding: "10px 12px", color: "#64748b" }}>{doc.size}</td>
                          <td style={{ padding: "10px 12px" }}>
                            <span style={{ background: "#dcfce7", color: "#166534", padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700 }}>
                              {doc.processing_status}
                            </span>
                          </td>
                          <td style={{ padding: "10px 12px", textAlign: "right" }}>
                            <button
                              disabled={!session || doc.source_kind === "sample"} onClick={() => handleReprocessDocument(doc)}
                              style={{ background: "#f1f5f9", color: "#334155", border: "1px solid #cbd5e1", padding: "4px 10px", borderRadius: 6, fontSize: 11, cursor: "pointer", fontWeight: 600 }}
                            >
                              Reprocess
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* FARMER EXPERT ASSISTANCE VIEW (Consultation History & Follow-ups) */}
          {/* ================================================================ */}
          {session && ["expert-assistance", "expert-cases", "expert-dashboard"].includes(activeTab) &&
            <Consultations api={api} expert={session.user.role === "expert"}/>}
          {activeTab === "expert-profile" && session && <section className="card-box">
            <h2>Expert account</h2><p>{session.user.full_name}</p><p>{session.user.email}</p>
          </section>}
          {!session && ["expert-dashboard", "expert-cases", "expert-profile", "expert-assistance"].includes(activeTab) && (
            <div>
              <div className="tool-page-header">
                <h2>
                  {activeTab === "expert-assistance"
                    ? "🌾 Agricultural Specialist Consultations"
                    : "👨‍🔬 Agricultural Specialist Operations Workspace"}
                </h2>
                <p>
                  {activeTab === "expert-assistance"
                    ? "Direct two-way consultation with verified ICAR/KVK agronomists for field pest outbreaks, deficiency diagnosis, and chemical dosage prescriptions."
                    : "Sign in with an expert account to open your queue and review farmer consultation cases."}
                </p>
              </div>
              <section className="card-box" style={{ display: "grid", gap: 14 }}>
                {activeTab === "expert-assistance" && (
                  <>
                    <div className="form-group">
                      <label>Your Symptom Description / Question</label>
                      <textarea
                        className="form-control"
                        rows={3}
                        placeholder="Describe your crop symptoms or farming question..."
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                      />
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => {
                          if (saveLocal("consultationDraft", draft)) showToast("Draft saved on this device.");
                        }}
                      >
                        Save draft on this device
                      </button>
                      <button type="button" className="btn-primary" onClick={() => setAuthModalOpen(true)}>
                        Sign in to Submit &amp; View Cases
                      </button>
                    </div>
                  </>
                )}
                {activeTab !== "expert-assistance" && (
                  <div>
                    <p style={{ fontSize: 13.5, color: "#475569", marginBottom: 12 }}>
                      Sign in with an expert account to open your queue and review cases.
                    </p>
                    <button type="button" className="btn-primary" onClick={() => setAuthModalOpen(true)}>
                      Sign in
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </main>

      {/* AUTHENTICATION MODAL */}
      {authModalOpen && <AccountForm api={api} onSuccess={changeSession} close={() => setAuthModalOpen(false)}/>}
    </div>
  );
}
