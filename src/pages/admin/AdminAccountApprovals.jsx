import React, { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost } from "../../lib/api";
import {
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Loader2,
  AlertCircle,
  Users,
  X,
  CheckSquare,
  Square,
  GraduationCap,
  Layers,
  UserRound,
  FileText,
  ExternalLink,
  Eye,
  UserCheck,
  Edit3,
  ArrowRight,
  Calendar,
} from "lucide-react";

const getId = (item) => item?._id || item?.id || "";

const getName = (item) =>
  item?.name ||
  item?.title ||
  item?.full_name ||
  item?.program_name ||
  item?.batch_name ||
  "";

const normalizeList = (res, key) => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.[key])) return res[key];
  if (Array.isArray(res?.items)) return res.items;
  if (Array.isArray(res?.results)) return res.results;
  return [];
};

const getBatchName = (item) =>
  item?.name || item?.title || item?.batch_name || item?.batch || "";

const getBatchProgramId = (item) =>
  item?.program_id ||
  item?.internship_program_id ||
  item?.program?._id ||
  item?.program?.id ||
  "";

const getBatchProgramName = (item) =>
  item?.program_name ||
  item?.internship_program ||
  (typeof item?.program === "string" ? item.program : "") ||
  item?.program?.name ||
  item?.program?.title ||
  "";

const getMentorName = (item) =>
  item?.name ||
  item?.full_name ||
  item?.mentor_name ||
  item?.username ||
  item?.email ||
  "";

const getMentorId = (item) => item?._id || item?.id || item?.mentor_id || "";

const formatDate = (iso) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(iso).slice(0, 10);
  }
};

const EMPTY_APPROVE_FORM = {
  program_id: "",
  internship_program: "",
  batch_id: "",
  batch: "",
  mentor_id: "",
  mentor: "",
  start_date: "",
  end_date: "",
  hours: "",
  admin_note: "",
};

export default function AdminApprovals() {
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    pending_registrations: 0,
    pending_profile_updates: 0,
  });

  const [programs, setPrograms] = useState([]);
  const [batches, setBatches] = useState([]);
  const [mentors, setMentors] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [typeFilter, setTypeFilter] = useState("all");

  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState([]);
  const [reviewItem, setReviewItem] = useState(null);
  const [rejectItem, setRejectItem] = useState(null);
  const [bulkModal, setBulkModal] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(EMPTY_APPROVE_FORM);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectNote, setRejectNote] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3500);
  };

  const loadApprovals = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        status: statusFilter,
        type: typeFilter,
        limit: "100",
      });
      if (search.trim()) params.set("q", search.trim());

      const [listRes, statsRes] = await Promise.all([
        apiGet(`/api/admin/approvals?${params.toString()}`),
        apiGet("/api/admin/approvals/stats").catch(() => null),
      ]);

      setRequests(normalizeList(listRes, "requests"));
      if (statsRes?.stats) {
        setStats(statsRes.stats);
      }
      setSelectedIds([]);
    } catch (err) {
      console.error("Approvals loading error:", err);
      setError(err?.message || "Failed to load approval requests.");
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  const loadOptions = async () => {
    setLoadingOptions(true);
    try {
      const [programRes, batchRes, mentorRes] = await Promise.all([
        apiGet("/admin/programs").catch(() => []),
        apiGet("/admin/batches").catch(() => []),
        apiGet("/admin/mentors").catch(() => null),
      ]);

      const loadedPrograms = normalizeList(programRes, "programs");
      const loadedBatches = normalizeList(batchRes, "batches");
      let loadedMentors = normalizeList(mentorRes, "mentors");

      if (!loadedMentors.length && !mentorRes) {
        try {
          const staffRes = await apiGet("/admin/staff");
          loadedMentors = normalizeList(staffRes, "staff");
        } catch {
          // ignore if unavailable
        }
      }

      if (!loadedMentors.length) {
        const batchMentors = loadedBatches
          .map((b) => {
            const mentor = b.mentor || b.mentor_name || b.assigned_mentor;
            if (!mentor) return null;
            if (typeof mentor === "object") {
              return {
                id: getMentorId(mentor) || getMentorName(mentor),
                name: getMentorName(mentor),
              };
            }
            return { id: String(mentor), name: String(mentor) };
          })
          .filter(Boolean);

        loadedMentors = [
          ...new Map(batchMentors.map((m) => [m.id, m])).values(),
        ];
      }

      setPrograms(loadedPrograms);
      setBatches(loadedBatches);
      setMentors(loadedMentors);
    } catch (err) {
      console.error("Options loading error:", err);
    } finally {
      setLoadingOptions(false);
    }
  };

  const loadAll = async () => {
    setLoading(true);
    setError("");
    await Promise.all([loadApprovals(false), loadOptions()]);
    setLoading(false);
  };

  useEffect(() => {
    loadOptions();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadApprovals(true);
    }, 250);
    return () => clearTimeout(timer);
  }, [statusFilter, typeFilter, search]);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === "pending"),
    [requests]
  );

  const visibleSelectableIds = pendingRequests.map((r) => getId(r));

  const allVisibleSelected =
    visibleSelectableIds.length > 0 &&
    visibleSelectableIds.every((id) => selectedIds.includes(id));

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !visibleSelectableIds.includes(id))
      );
    } else {
      setSelectedIds((prev) => [
        ...new Set([...prev, ...visibleSelectableIds]),
      ]);
    }
  };

  const batchesForProgram = useMemo(() => {
    if (!form.program_id) return batches;
    const selectedProgram = programs.find((p) => getId(p) === form.program_id);
    const selectedProgramName = getName(selectedProgram).toLowerCase().trim();

    return batches.filter((batch) => {
      const batchProgramId = getBatchProgramId(batch);
      const batchProgramName = getBatchProgramName(batch).toLowerCase().trim();
      if (batchProgramId) return batchProgramId === form.program_id;
      if (batchProgramName) return batchProgramName === selectedProgramName;
      return true;
    });
  }, [form.program_id, programs, batches]);

  const selectProgram = (programId) => {
    const program = programs.find((p) => getId(p) === programId);
    setForm((prev) => ({
      ...prev,
      program_id: programId,
      internship_program: getName(program),
      batch_id: "",
      batch: "",
    }));
  };

  const selectBatch = (batchId) => {
    const batch = batchesForProgram.find((b) => getId(b) === batchId);
    setForm((prev) => ({
      ...prev,
      batch_id: batchId,
      batch: getBatchName(batch),
      hours: batch?.duration_hours ? String(batch.duration_hours) : prev.hours,
    }));
  };

  const selectMentor = (mentorId) => {
    const mentor = mentors.find((m) => getMentorId(m) === mentorId);
    setForm((prev) => ({
      ...prev,
      mentor_id: mentorId,
      mentor: getMentorName(mentor),
    }));
  };

  const openReviewModal = (item) => {
    setReviewItem(item);
    setRejectItem(null);
    setBulkModal(false);
    setError("");

    const matchingProgram = programs.find(
      (p) =>
        getName(p).toLowerCase().trim() ===
        (item.domain || "").toLowerCase().trim()
    );

    setForm({
      ...EMPTY_APPROVE_FORM,
      program_id: matchingProgram ? getId(matchingProgram) : "",
      internship_program: matchingProgram ? getName(matchingProgram) : "",
    });
  };

  const openRejectModal = (item) => {
    setRejectItem(item);
    setReviewItem(null);
    setBulkModal(false);
    setRejectReason("");
    setRejectNote("");
    setError("");
  };

  const openBulkModal = () => {
    setBulkModal(true);
    setReviewItem(null);
    setRejectItem(null);
    setForm({ ...EMPTY_APPROVE_FORM });
    setError("");
  };

  const closeModals = () => {
    if (submitting) return;
    setReviewItem(null);
    setRejectItem(null);
    setBulkModal(false);
    setForm({ ...EMPTY_APPROVE_FORM });
    setRejectReason("");
    setRejectNote("");
    setError("");
  };

  const handleApproveSingle = async (e) => {
    e.preventDefault();
    if (!reviewItem || submitting) return;

    const isRegistration = reviewItem.request_type === "registration";
    if (isRegistration && (!form.program_id || !form.batch_id)) {
      setError("Please select both Internship Program and Batch to approve.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const reqId = getId(reviewItem);
      const payload = {
        program_id: form.program_id || undefined,
        batch_id: form.batch_id || undefined,
        mentor_id: form.mentor_id || undefined,
        mentor: form.mentor || undefined,
        start_date: form.start_date || undefined,
        end_date: form.end_date || undefined,
        hours: form.hours || undefined,
        admin_note: form.admin_note.trim() || undefined,
      };

      const res = await apiPost(`/api/admin/approvals/${reqId}/approve`, payload);

      setReviewItem(null);
      setForm({ ...EMPTY_APPROVE_FORM });
      showToast(
        res?.message ||
          `${reviewItem.full_name || "Application"} approved successfully.`
      );
      await loadApprovals(false);
    } catch (err) {
      console.error("Approval error:", err);
      setError(err?.message || "Failed to approve request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectSingle = async (e) => {
    e.preventDefault();
    if (!rejectItem || submitting) return;

    if (!rejectReason.trim()) {
      setError("Please enter a clear rejection reason for the student.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const reqId = getId(rejectItem);
      const res = await apiPost(`/api/admin/approvals/${reqId}/reject`, {
        reason: rejectReason.trim(),
        admin_note: rejectNote.trim() || undefined,
      });

      setRejectItem(null);
      setRejectReason("");
      setRejectNote("");
      showToast(res?.message || "Application rejected.");
      await loadApprovals(false);
    } catch (err) {
      console.error("Reject error:", err);
      setError(err?.message || "Failed to reject request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkApprove = async (e) => {
    e.preventDefault();
    if (!selectedIds.length || submitting) return;

    if (!form.program_id || !form.batch_id) {
      setError("Please select Program and Batch for bulk approval.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const res = await apiPost("/api/admin/approvals/bulk-approve", {
        request_ids: selectedIds,
        program_id: form.program_id,
        batch_id: form.batch_id,
        admin_note: form.admin_note.trim() || undefined,
      });

      setBulkModal(false);
      setForm({ ...EMPTY_APPROVE_FORM });
      setSelectedIds([]);
      showToast(res?.message || "Selected requests approved.");
      await loadApprovals(false);
    } catch (err) {
      console.error("Bulk approve error:", err);
      setError(err?.message || "Bulk approval failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (status) => {
    if (status === "approved") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          <CheckCircle2 size={13} />
          Approved
        </span>
      );
    }
    if (status === "rejected") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
          <XCircle size={13} />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
        <Clock size={13} />
        Pending
      </span>
    );
  };

  const renderTypeBadge = (type) => {
    if (type === "profile") {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700">
          <Edit3 size={11} />
          Profile Update
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
        <UserCheck size={11} />
        New Registration
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed right-4 top-20 z-[120] flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">
          <CheckCircle2 size={17} className="text-emerald-400" />
          {toast}
        </div>
      )}

      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Student Approvals Portal
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review new internship registrations, inspect profile update diffs,
            and assign batches.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {selectedIds.length > 0 && (
            <button
              onClick={openBulkModal}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 size={16} />
              Approve Selected ({selectedIds.length})
            </button>
          )}

          <button
            onClick={loadAll}
            disabled={loading || loadingOptions}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              className={loading || loadingOptions ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {error && !reviewItem && !rejectItem && !bulkModal && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* STATS CARDS */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Users size={15} />
            Total Applications
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.total}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Clock size={15} className="text-amber-500" />
            Pending Review
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {stats.pending}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {stats.pending_registrations} Reg · {stats.pending_profile_updates}{" "}
            Updates
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <CheckCircle2 size={15} className="text-emerald-500" />
            Approved
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {stats.approved}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <XCircle size={15} className="text-red-500" />
            Rejected
          </div>
          <p className="mt-2 text-2xl font-bold text-red-600">
            {stats.rejected}
          </p>
        </div>
      </div>

      {/* FILTER BAR & LIST */}
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, mobile, email, college, roll no..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="all">All Types</option>
              <option value="registration">New Registrations</option>
              <option value="profile">Profile Updates</option>
            </select>

            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {["pending", "approved", "rejected", "all"].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    statusFilter === st
                      ? "bg-white text-blue-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* BULK SELECT BAR */}
        {!loading && visibleSelectableIds.length > 0 && (
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
            <button
              onClick={toggleSelectAll}
              className="flex items-center gap-2 text-xs font-semibold text-blue-700"
            >
              {allVisibleSelected ? (
                <CheckSquare size={16} />
              ) : (
                <Square size={16} />
              )}
              {allVisibleSelected
                ? "Deselect all pending"
                : "Select all pending"}
            </button>
            <span className="text-xs text-slate-500">
              {selectedIds.length} selected
            </span>
          </div>
        )}

        {/* LIST CONTENT */}
        {loading ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Loader2 size={26} className="animate-spin text-blue-600" />
          </div>
        ) : requests.length === 0 ? (
          <div className="py-16 text-center">
            <Users size={28} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              No approval requests found
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Try switching status tabs or clearing your search query.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {requests.map((item) => {
              const id = getId(item);
              const isPending = item.status === "pending";
              const checked = selectedIds.includes(id);

              return (
                <div
                  key={id}
                  className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    {isPending && (
                      <button
                        onClick={() => toggleSelect(id)}
                        className="mt-1 text-slate-400 hover:text-blue-600"
                      >
                        {checked ? (
                          <CheckSquare size={18} className="text-blue-600" />
                        ) : (
                          <Square size={18} />
                        )}
                      </button>
                    )}

                    {item.photo_url ? (
                      <img
                        src={item.photo_url}
                        alt={item.full_name}
                        className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-500">
                        {(item.full_name || "S").charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">
                          {item.full_name || "Unnamed Applicant"}
                        </p>
                        {renderTypeBadge(item.request_type)}
                        {renderStatusBadge(item.status)}
                        {item.generated_reg_no && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {item.generated_reg_no}
                          </span>
                        )}
                      </div>

                      <p className="mt-1 break-all text-xs text-slate-600">
                        {item.email || "No email"} ·{" "}
                        {item.mobile_number || "No mobile"}
                      </p>

                      <p className="mt-0.5 text-xs text-slate-400">
                        {item.college_name || "—"}
                        {item.course ? ` · ${item.course}` : ""}
                        {item.domain ? ` · Domain: ${item.domain}` : ""}
                        {" · "}Submitted {formatDate(item.created_at)}
                      </p>

                      {item.request_type === "profile" &&
                        Array.isArray(item.changes_diff) &&
                        item.changes_diff.length > 0 && (
                          <p className="mt-1 text-xs font-medium text-purple-700">
                            Modified:{" "}
                            {item.changes_diff.map((d) => d.label).join(", ")}
                          </p>
                        )}

                      {item.status === "rejected" && item.rejection_reason && (
                        <p className="mt-1 text-xs text-red-600">
                          Reason: {item.rejection_reason}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* ACTION BUTTONS */}
                  <div className="flex flex-wrap items-center gap-2 pl-7 sm:pl-0">
                    <button
                      onClick={() => openReviewModal(item)}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye size={14} />
                      {isPending ? "Review & Approve" : "View Details"}
                    </button>

                    {isPending && (
                      <button
                        onClick={() => openRejectModal(item)}
                        className="flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        <XCircle size={14} />
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ============================================================
          MODAL 1: REVIEW & APPROVE (SINGLE)
      ============================================================ */}
      {reviewItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {reviewItem.full_name || "Application Details"}
                  </h2>
                  {renderTypeBadge(reviewItem.request_type)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Mobile: {reviewItem.mobile_number} · Email:{" "}
                  {reviewItem.email || "N/A"}
                </p>
              </div>

              <button
                onClick={closeModals}
                disabled={submitting}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* PROFILE UPDATE DIFF VIEWER */}
            {reviewItem.request_type === "profile" && (
              <div className="mb-5 rounded-xl border border-purple-200 bg-purple-50/50 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-purple-800">
                  Requested Profile Changes
                </h3>
                {Array.isArray(reviewItem.changes_diff) &&
                reviewItem.changes_diff.length > 0 ? (
                  <div className="mt-3 space-y-2.5">
                    {reviewItem.changes_diff.map((diff) => (
                      <div
                        key={diff.field}
                        className="rounded-lg bg-white p-2.5 text-xs shadow-sm"
                      >
                        <span className="font-semibold text-slate-700">
                          {diff.label}:
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="rounded bg-red-50 px-2 py-0.5 text-red-700 line-through">
                            {diff.old_value || "Empty"}
                          </span>
                          <ArrowRight size={13} className="text-slate-400" />
                          <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                            {diff.new_value || "Empty"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-600">
                    Submitted fields match existing records.
                  </p>
                )}
              </div>
            )}

            {/* STUDENT DETAILS GRID */}
            <div className="mb-5 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="text-slate-400">Father&apos;s Name:</span>
                <p className="font-semibold text-slate-800">
                  {reviewItem.father_name || "—"}
                </p>
              </div>
              <div>
                <span className="text-slate-400">DOB / Gender:</span>
                <p className="font-semibold text-slate-800">
                  {reviewItem.date_of_birth || "—"} · {reviewItem.gender || "—"}
                </p>
              </div>
              <div>
                <span className="text-slate-400">College:</span>
                <p className="font-semibold text-slate-800">
                  {reviewItem.college_name || "—"}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Course & Year:</span>
                <p className="font-semibold text-slate-800">
                  {reviewItem.course || "—"} ({reviewItem.year_semester || "—"})
                </p>
              </div>
              <div>
                <span className="text-slate-400">Roll / Enrollment No:</span>
                <p className="font-semibold text-slate-800">
                  {reviewItem.roll_number || "—"} /{" "}
                  {reviewItem.enrollment_number || "—"}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Applied Domain:</span>
                <p className="font-semibold text-slate-800">
                  {reviewItem.domain || "—"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-400">Address:</span>
                <p className="font-semibold text-slate-800">
                  {reviewItem.address || "—"}
                </p>
              </div>
            </div>

            {/* UPLOADED DOCUMENTS LINKS */}
            {(reviewItem.photo_url ||
              reviewItem.fee_receipt_url ||
              reviewItem.result_document_url) && (
              <div className="mb-5">
                <h4 className="mb-2 text-xs font-bold text-slate-700">
                  Attached Documents
                </h4>
                <div className="flex flex-wrap gap-2">
                  {reviewItem.photo_url && (
                    <a
                      href={reviewItem.photo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      <FileText size={13} />
                      Profile Photo
                      <ExternalLink size={12} />
                    </a>
                  )}
                  {reviewItem.fee_receipt_url && (
                    <a
                      href={reviewItem.fee_receipt_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      <FileText size={13} />
                      Fee Receipt
                      <ExternalLink size={12} />
                    </a>
                  )}
                  {reviewItem.result_document_url && (
                    <a
                      href={reviewItem.result_document_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      <FileText size={13} />
                      Result ({reviewItem.result_year_semester || "Marksheet"})
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* APPROVAL ASSIGNMENT FORM */}
            {reviewItem.status === "pending" ? (
              <form onSubmit={handleApproveSingle} className="space-y-4">
                {reviewItem.request_type === "registration" && (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                          <GraduationCap size={14} />
                          Assign Program *
                        </label>
                        <select
                          required
                          value={form.program_id}
                          onChange={(e) => selectProgram(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                        >
                          <option value="">Select program</option>
                          {programs.map((p) => (
                            <option key={getId(p)} value={getId(p)}>
                              {getName(p)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                          <Layers size={14} />
                          Assign Batch *
                        </label>
                        <select
                          required
                          disabled={!form.program_id}
                          value={form.batch_id}
                          onChange={(e) => selectBatch(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 disabled:bg-slate-100"
                        >
                          <option value="">
                            {form.program_id
                              ? "Select batch"
                              : "Select program first"}
                          </option>
                          {batchesForProgram.map((b) => (
                            <option key={getId(b)} value={getId(b)}>
                              {getBatchName(b)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                          <UserRound size={14} />
                          Mentor (Optional)
                        </label>
                        <select
                          value={form.mentor_id}
                          onChange={(e) => selectMentor(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                        >
                          <option value="">Auto / Batch Default</option>
                          {mentors.map((m) => (
                            <option key={getMentorId(m)} value={getMentorId(m)}>
                              {getMentorName(m)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                          <Calendar size={14} />
                          Duration Hours (Optional)
                        </label>
                        <input
                          type="text"
                          value={form.hours}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, hours: e.target.value }))
                          }
                          placeholder="e.g. 120"
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Admin Note (Included in Notification Email - Optional)
                  </label>
                  <input
                    type="text"
                    value={form.admin_note}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, admin_note: e.target.value }))
                    }
                    placeholder="Welcome message or remarks..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => openRejectModal(reviewItem)}
                    disabled={submitting}
                    className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100"
                  >
                    Reject
                  </button>

                  <button
                    type="button"
                    onClick={closeModals}
                    disabled={submitting}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {submitting && (
                      <Loader2 size={15} className="animate-spin" />
                    )}
                    {submitting ? "Approving..." : "Confirm & Approve"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex justify-end">
                <button
                  onClick={closeModals}
                  className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL 2: REJECT WITH REASON
      ============================================================ */}
      {rejectItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Reject Application
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {rejectItem.full_name} · {rejectItem.email}
                </p>
              </div>
              <button
                onClick={closeModals}
                disabled={submitting}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleRejectSingle} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Rejection Reason (Sent to Student) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Uploaded fee receipt is blurry. Please re-upload a clear copy."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Internal Admin Note (Optional)
                </label>
                <input
                  type="text"
                  value={rejectNote}
                  onChange={(e) => setRejectNote(e.target.value)}
                  placeholder="Optional note..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-slate-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModals}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {submitting && <Loader2 size={15} className="animate-spin" />}
                  {submitting ? "Rejecting..." : "Confirm Reject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL 3: BULK APPROVE
      ============================================================ */}
      {bulkModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Bulk Approve ({selectedIds.length} Requests)
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Assign program and batch for selected registrations.
                </p>
              </div>
              <button
                onClick={closeModals}
                disabled={submitting}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleBulkApprove} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Internship Program *
                </label>
                <select
                  required
                  value={form.program_id}
                  onChange={(e) => selectProgram(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
                >
                  <option value="">Select program</option>
                  {programs.map((p) => (
                    <option key={getId(p)} value={getId(p)}>
                      {getName(p)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Batch *
                </label>
                <select
                  required
                  disabled={!form.program_id}
                  value={form.batch_id}
                  onChange={(e) => selectBatch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-100"
                >
                  <option value="">
                    {form.program_id ? "Select batch" : "Select program first"}
                  </option>
                  {batchesForProgram.map((b) => (
                    <option key={getId(b)} value={getId(b)}>
                      {getBatchName(b)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Admin Note (Optional)
                </label>
                <input
                  type="text"
                  value={form.admin_note}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, admin_note: e.target.value }))
                  }
                  placeholder="Optional remarks..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModals}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !form.program_id || !form.batch_id}
                  className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting && <Loader2 size={15} className="animate-spin" />}
                  {submitting ? "Approving..." : "Approve All"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
