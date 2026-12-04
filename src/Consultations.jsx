import React, { useCallback, useEffect, useState } from "react";
import { Send, Plus, RefreshCw, UserCheck } from "lucide-react";

function formatTimestamp(ts) {
  if (!ts) return "Just now";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toList(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((item) => String(item).trim()).filter(Boolean);
  if (typeof val === "string") {
    return val
      .split(/\r?\n/)
      .map((s) => s.replace(/^\d+\.\s*/, "").trim())
      .filter(Boolean);
  }
  return [String(val)];
}

function statusBadgeStyle(status) {
  const s = (status || "pending").toLowerCase();
  if (s === "resolved" || s === "answered" || s === "closed") {
    return { background: "#dcfce7", color: "#166534", label: s.toUpperCase() };
  }
  if (s === "in_progress" || s === "assigned") {
    return { background: "#e0e7ff", color: "#3730a3", label: s.toUpperCase() };
  }
  return { background: "#fef3c7", color: "#92400e", label: s.toUpperCase() };
}

function priorityBadgeStyle(priority) {
  const p = (priority || "medium").toLowerCase();
  if (p === "urgent" || p === "high") {
    return { background: "#fee2e2", color: "#991b1b" };
  }
  if (p === "medium") {
    return { background: "#fef3c7", color: "#92400e" };
  }
  return { background: "#f1f5f9", color: "#475569" };
}

export default function Consultations({ api, expert }) {
  const path = expert ? "/expert/cases" : "/farmer/expert-requests";
  const [cases, setCases] = useState([]);
  const [detailsById, setDetailsById] = useState({});
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyCaseId, setBusyCaseId] = useState(null);

  // Follow-up text per case
  const [followupDrafts, setFollowupDrafts] = useState({});

  // New farmer question form state
  const [showNewForm, setShowNewForm] = useState(false);
  const [newCase, setNewCase] = useState({
    crop_name: "Paddy (Rice)",
    category: "Pest & Disease Control",
    priority: "urgent",
    question: "",
  });
  const [submittingNew, setSubmittingNew] = useState(false);

  // Expert response form state per case
  const [expertForms, setExpertForms] = useState({});

  const loadDetailsForCases = useCallback(
    async (items) => {
      if (!items || items.length === 0) return;
      const entries = await Promise.all(
        items.slice(0, 15).map(async (item) => {
          try {
            const { data } = await api.get(`${path}/${item.id}`);
            return [item.id, data];
          } catch {
            return [item.id, null];
          }
        })
      );
      setDetailsById((prev) => {
        const next = { ...prev };
        for (const [id, detail] of entries) {
          if (detail) next[id] = detail;
        }
        return next;
      });
    },
    [api, path]
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(path);
      const items = data.items || [];
      setCases(items);
      setMessage("");
      await loadDetailsForCases(items);
    } catch {
      setMessage("Case list unavailable. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, [api, path, loadDetailsForCases]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function refreshSingleCase(caseId) {
    try {
      const { data } = await api.get(`${path}/${caseId}`);
      setDetailsById((prev) => ({ ...prev, [caseId]: data }));
    } catch {
      // ignore single refresh error; full refresh handles status
    }
  }

  async function handleCreateCase(e) {
    e.preventDefault();
    if (!newCase.question.trim() || newCase.question.trim().length < 5) {
      setMessage("Please enter at least 5 characters describing your symptom or question.");
      return;
    }
    setSubmittingNew(true);
    try {
      await api.post(path, {
        crop_name: newCase.crop_name,
        category: newCase.category,
        priority: newCase.priority,
        question: newCase.question.trim(),
      });
      setNewCase((prev) => ({ ...prev, question: "" }));
      setShowNewForm(false);
      setMessage("");
      await refresh();
    } catch {
      setMessage("Could not submit your consultation request. Please retry.");
    } finally {
      setSubmittingNew(false);
    }
  }

  async function handleSendFollowup(caseId) {
    const text = (followupDrafts[caseId] || "").trim();
    if (text.length < 2) {
      setMessage("Follow-up message must be at least 2 characters.");
      return;
    }
    setBusyCaseId(caseId);
    try {
      await api.post(`${path}/${caseId}/follow-up`, { message: text });
      setFollowupDrafts((prev) => ({ ...prev, [caseId]: "" }));
      setMessage("");
      await refreshSingleCase(caseId);
    } catch {
      setMessage("Could not send your follow-up message. Please retry.");
    } finally {
      setBusyCaseId(null);
    }
  }

  async function handleExpertRespond(e, caseId) {
    e.preventDefault();
    const form = expertForms[caseId] || {};
    const diagnosis = (form.diagnosis || "").trim();
    const actionsList = toList(form.actions);
    const precautionsList = toList(form.precautions);
    const refsList = (form.references || "")
      .split(/[\n,]/)
      .map((r) => r.trim())
      .filter(Boolean);
    const summaryText =
      (form.summary || "").trim() ||
      actionsList[0] ||
      diagnosis ||
      "Specialist agronomic prescription provided.";

    if (summaryText.length < 5) {
      setMessage("Please enter a diagnosis or recommended intervention (at least 5 characters).");
      return;
    }

    setBusyCaseId(caseId);
    try {
      await api.post(`/expert/cases/${caseId}/response`, {
        expert_response: summaryText,
        diagnosis: diagnosis || undefined,
        recommended_actions: actionsList.length ? actionsList : undefined,
        precautions: precautionsList.length ? precautionsList : undefined,
        supporting_references: refsList.length ? refsList : undefined,
        mark_resolved: true,
        status: "resolved",
      });
      setMessage("");
      await refresh();
    } catch {
      setMessage("Could not submit specialist response. Please retry.");
    } finally {
      setBusyCaseId(null);
    }
  }

  return (
    <div>
      <div className="tool-page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h2>
            {expert
              ? "👨‍🔬 Agricultural Specialist Operations Workspace"
              : "🌾 Agricultural Specialist Consultations"}
          </h2>
          <p>
            {expert
              ? "Review assigned farmer consultation cases, formulate verified treatment regimens, and follow up directly with farmers."
              : "Direct two-way consultation with verified ICAR/KVK agronomists for field pest outbreaks, deficiency diagnosis, and chemical dosage prescriptions."}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {!expert && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => setShowNewForm((prev) => !prev)}
            >
              <Plus size={16} /> {showNewForm ? "Close Form" : "New Consultation"}
            </button>
          )}
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            style={{
              background: "#ffffff",
              color: "#1e293b",
              border: "1px solid #cbd5e1",
              padding: "10px 14px",
              borderRadius: 10,
              fontSize: 13.5,
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={15} /> {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {message && (
        <div
          role="status"
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            padding: "10px 14px",
            borderRadius: 10,
            fontSize: 13,
            marginBottom: 16,
          }}
        >
          {message}
        </div>
      )}

      {!expert && (showNewForm || (!loading && cases.length === 0)) && (
        <form onSubmit={handleCreateCase} className="card-box" style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", marginBottom: 14 }}>
            Submit a New Specialist Consultation
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 12 }}>
            <div className="form-group">
              <label>Target Crop</label>
              <select
                className="form-control"
                value={newCase.crop_name}
                onChange={(e) => setNewCase({ ...newCase, crop_name: e.target.value })}
              >
                <option>Paddy (Rice)</option>
                <option>Chilli</option>
                <option>Cotton</option>
                <option>Tomato</option>
                <option>Maize</option>
                <option>Groundnut</option>
                <option>General</option>
              </select>
            </div>
            <div className="form-group">
              <label>Category</label>
              <select
                className="form-control"
                value={newCase.category}
                onChange={(e) => setNewCase({ ...newCase, category: e.target.value })}
              >
                <option>Pest &amp; Disease Control</option>
                <option>Fertilizer &amp; Nutrient Guidance</option>
                <option>Irrigation &amp; Water Advice</option>
                <option>Soil Health</option>
                <option>General Consultation</option>
              </select>
            </div>
            <div className="form-group">
              <label>Priority</label>
              <select
                className="form-control"
                value={newCase.priority}
                onChange={(e) => setNewCase({ ...newCase, priority: e.target.value })}
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 12 }}>
            <label>Describe Field Symptoms or Question</label>
            <textarea
              className="form-control"
              rows={3}
              required
              minLength={5}
              maxLength={5000}
              placeholder="Describe leaf symptoms, crop stage, soil conditions, or specific dosage questions..."
              value={newCase.question}
              onChange={(e) => setNewCase({ ...newCase, question: e.target.value })}
            />
          </div>
          <button type="submit" className="btn-primary" disabled={submittingNew}>
            <Send size={15} /> {submittingNew ? "Submitting..." : "Submit to Specialist"}
          </button>
        </form>
      )}

      {!loading && cases.length === 0 && (
        <div className="card-box" style={{ textAlign: "center", padding: 36, color: "#64748b" }}>
          <p style={{ fontSize: 14 }}>
            No consultation cases yet. Submit your first question above to connect with an agricultural specialist.
          </p>
        </div>
      )}

      {cases.map((summary) => {
        const c = detailsById[summary.id] || summary;
        const statusInfo = statusBadgeStyle(c.status);
        const priorityInfo = priorityBadgeStyle(c.priority);
        const responses = c.responses || [];
        const latestResponse = responses.length > 0 ? responses[responses.length - 1] : null;
        const followups = c.followups || [];
        const cropLabel =
          c.crop_name && c.crop_name !== "Unspecified"
            ? c.crop_name
            : c.category || "Agronomy";
        const expertName =
          latestResponse?.expert_name || c.expert_name || "Dr. Sunita Rao";
        const diagnosisText = latestResponse?.diagnosis;
        const actionsList = toList(
          latestResponse?.recommended_actions || c.recommendations || latestResponse?.response || c.expert_response
        );
        const precautionsList = toList(latestResponse?.precautions);
        const referencesList = toList(
          latestResponse?.supporting_references || c.source_references
        );
        const hasExpertReply = Boolean(latestResponse || c.expert_response);
        const expertForm = expertForms[c.id] || {};

        return (
          <div key={c.id} className="card-box" style={{ marginBottom: 24 }}>
            {/* Case Header */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                borderBottom: "1px solid #e2e8f0",
                paddingBottom: 14,
                marginBottom: 14,
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 16, fontWeight: 800, color: "#0f172a" }}>
                    Case #{c.id}: {cropLabel} Specialist Consultation
                  </span>
                  <span
                    style={{
                      padding: "3px 10px",
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 800,
                      background: statusInfo.background,
                      color: statusInfo.color,
                    }}
                  >
                    {statusInfo.label}
                  </span>
                  <span
                    style={{
                      background: priorityInfo.background,
                      color: priorityInfo.color,
                      padding: "3px 8px",
                      borderRadius: 6,
                      fontSize: 10.5,
                      fontWeight: 700,
                    }}
                  >
                    PRIORITY: {(c.priority || "medium").toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                  Submitted {formatTimestamp(c.created_at)} • Category: {c.category || "General Consultation"}
                </div>
              </div>
            </div>

            {/* Farmer Original Query & AI Snapshot */}
            <div
              style={{
                background: "#f8fafc",
                padding: 14,
                borderRadius: 10,
                border: "1px solid #e2e8f0",
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 4 }}>
                Farmer Symptom Description:
              </div>
              <div style={{ fontSize: 13.5, color: "#0f172a", fontWeight: 500 }}>
                &ldquo;{c.question}&rdquo;
              </div>
              {c.ai_response_snapshot && (
                <div style={{ marginTop: 8, fontSize: 11.5, color: "#64748b" }}>
                  <strong>Initial AI Screening Snapshot:</strong> {c.ai_response_snapshot}
                </div>
              )}
            </div>

            {/* Specialist Response Box */}
            <div
              style={{
                border: "1.5px solid #86efac",
                background: "#f0fdf4",
                borderRadius: 12,
                padding: 18,
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                  borderBottom: "1px solid #bbf7d0",
                  paddingBottom: 10,
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: "50%",
                      background: "#dcfce7",
                      border: "2px solid #16a34a",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#166534",
                      flexShrink: 0,
                    }}
                  >
                    <UserCheck size={20} />
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 800,
                        color: "#166534",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "wrap",
                      }}
                    >
                      {expertName}
                      <span
                        style={{
                          background: "#16a34a",
                          color: "#fff",
                          fontSize: 9.5,
                          fontWeight: 700,
                          padding: "1px 6px",
                          borderRadius: 4,
                        }}
                      >
                        VERIFIED SCIENTIST
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "#15803d" }}>
                      Senior Agronomist, ICAR-CRIDA • 14 Years
                    </div>
                  </div>
                </div>
                <span style={{ fontSize: 11, color: "#15803d", fontWeight: 600 }}>
                  {hasExpertReply
                    ? `Submitted ${formatTimestamp(latestResponse?.created_at || c.resolved_at || c.updated_at)}`
                    : "Awaiting Specialist Review"}
                </span>
              </div>

              {hasExpertReply ? (
                <>
                  {diagnosisText && (
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>
                        Clinical Agronomic Diagnosis
                      </div>
                      <div style={{ fontSize: 13.5, color: "#0f172a", marginTop: 2, fontWeight: 600 }}>
                        {diagnosisText}
                      </div>
                    </div>
                  )}

                  {actionsList.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>
                        Recommended Immediate Interventions
                      </div>
                      <ul
                        style={{
                          margin: "4px 0 0",
                          paddingLeft: 18,
                          fontSize: 13,
                          color: "#1e293b",
                          lineHeight: 1.6,
                          listStyle: "disc",
                        }}
                      >
                        {actionsList.map((act, i) => (
                          <li key={i}>{act}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {precautionsList.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#991b1b", textTransform: "uppercase" }}>
                        Critical Precautions &amp; Application Guidelines
                      </div>
                      <ul
                        style={{
                          margin: "4px 0 0",
                          paddingLeft: 18,
                          fontSize: 12.5,
                          color: "#7f1d1d",
                          lineHeight: 1.5,
                          listStyle: "disc",
                        }}
                      >
                        {precautionsList.map((prec, i) => (
                          <li key={i}>{prec}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {referencesList.length > 0 && (
                    <div
                      style={{
                        fontSize: 11,
                        color: "#15803d",
                        borderTop: "1px dashed #86efac",
                        paddingTop: 8,
                        marginTop: 10,
                      }}
                    >
                      <strong>Supporting Agronomic References:</strong> {referencesList.join(" • ")}
                    </div>
                  )}
                </>
              ) : expert ? (
                <form onSubmit={(e) => handleExpertRespond(e, c.id)} style={{ display: "grid", gap: 10 }}>
                  <div className="form-group">
                    <label>Clinical Agronomic Diagnosis</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g., Nutrient imbalance / Thrips infestation..."
                      value={expertForm.diagnosis || ""}
                      onChange={(e) =>
                        setExpertForms((prev) => ({
                          ...prev,
                          [c.id]: { ...expertForm, diagnosis: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Recommended Immediate Interventions (one per line)</label>
                    <textarea
                      className="form-control"
                      rows={3}
                      required
                      placeholder="Enter recommended dosage, spray schedule, or fertilizer allocation..."
                      value={expertForm.actions || ""}
                      onChange={(e) =>
                        setExpertForms((prev) => ({
                          ...prev,
                          [c.id]: { ...expertForm, actions: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Critical Precautions &amp; Guidelines (one per line)</label>
                    <textarea
                      className="form-control"
                      rows={2}
                      placeholder="Enter spray timing, incompatibility warnings, or waiting period..."
                      value={expertForm.precautions || ""}
                      onChange={(e) =>
                        setExpertForms((prev) => ({
                          ...prev,
                          [c.id]: { ...expertForm, precautions: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Supporting Agronomic References (comma separated)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g., ICAR Package of Practices, ANGRAU Bulletin #18"
                      value={expertForm.references || ""}
                      onChange={(e) =>
                        setExpertForms((prev) => ({
                          ...prev,
                          [c.id]: { ...expertForm, references: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <button type="submit" className="btn-primary" disabled={busyCaseId === c.id}>
                    <Send size={15} /> {busyCaseId === c.id ? "Submitting..." : "Submit Verified Prescription"}
                  </button>
                </form>
              ) : (
                <div style={{ fontSize: 13, color: "#1e293b", lineHeight: 1.6 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#166534", textTransform: "uppercase", marginBottom: 4 }}>
                    Clinical Agronomic Review
                  </div>
                  Case is queued for specialist review. Verified diagnosis, recommended dosage interventions, and application precautions will appear here once submitted.
                </div>
              )}
            </div>

            {/* Follow-up Messages Thread */}
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: 10,
                padding: 14,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 10 }}>
                Consultation Messaging Thread ({followups.length} messages)
              </div>

              {followups.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
                  {followups.map((f, idx) => {
                    const isFarmerMsg = (f.sender_role || "").toLowerCase() === "farmer";
                    return (
                      <div
                        key={f.id || idx}
                        style={{
                          alignSelf: isFarmerMsg ? "flex-end" : "flex-start",
                          maxWidth: "80%",
                          padding: "8px 12px",
                          borderRadius: 10,
                          background: isFarmerMsg ? "#dcfce7" : "#f1f5f9",
                          color: isFarmerMsg ? "#166534" : "#1e293b",
                          fontSize: 12.5,
                        }}
                      >
                        <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.8, marginBottom: 2 }}>
                          {f.sender_name || (isFarmerMsg ? "Farmer" : expertName)} • {formatTimestamp(f.created_at)}
                        </div>
                        {f.message}
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="text"
                  className="form-control"
                  disabled={busyCaseId === c.id}
                  placeholder={
                    expert
                      ? "Send follow-up message to farmer..."
                      : `Ask follow-up question to ${expertName}...`
                  }
                  value={followupDrafts[c.id] || ""}
                  onChange={(e) =>
                    setFollowupDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSendFollowup(c.id);
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn-primary"
                  disabled={busyCaseId === c.id}
                  onClick={() => handleSendFollowup(c.id)}
                  style={{ whiteSpace: "nowrap" }}
                >
                  <Send size={15} /> Send
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
