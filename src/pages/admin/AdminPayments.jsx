import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Wallet,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  RefreshCw,
  Loader2,
  Image as ImageIcon,
  BadgeCheck,
  XCircle,
  X,
  ExternalLink,
  Users,
  Edit3,
  IndianRupee,
  Eye
} from "lucide-react";
import { apiGet, apiPut, apiPost } from "../../lib/api";

const STATUS_BADGE = {
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  free: "bg-blue-50 text-blue-700 border-blue-200",
  partial: "bg-amber-50 text-amber-700 border-amber-200",
  pending: "bg-red-50 text-red-700 border-red-200",
  refunded: "bg-purple-50 text-purple-700 border-purple-200"
};

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata"
  });
}

function StatusPill({ status }) {
  const key = String(status || "pending").toLowerCase();
  const label = key.charAt(0).toUpperCase() + key.slice(1);
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        STATUS_BADGE[key] || STATUS_BADGE.pending
      }`}
    >
      {label}
    </span>
  );
}

function SummaryCard({ label, value, subtitle, icon: Icon, color, highlight }) {
  return (
    <div
      className={`rounded-2xl border bg-white p-4 shadow-sm ${
        highlight ? "border-amber-300 ring-2 ring-amber-100" : "border-slate-200"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{value}</p>
          {subtitle && (
            <p className="mt-1 truncate text-[11px] text-slate-400">{subtitle}</p>
          )}
        </div>
        <div className={`shrink-0 rounded-xl p-2.5 ${color}`}>
          <Icon size={19} />
        </div>
      </div>
    </div>
  );
}

function ScreenshotModal({ row, onClose, onApprove, onReject, processing }) {
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => {
    setRejectMode(false);
    setReason("");
  }, [row]);

  if (!row) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 pr-2">
            <h2 className="truncate text-base font-bold text-slate-900">
              Payment Proof — {row.full_name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {row.batch_name || row.program_name || row.email}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {row.proof_screenshot ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950/5 p-2 text-center">
              <img
                src={row.proof_screenshot}
                alt="Payment Screenshot"
                className="mx-auto max-h-[360px] rounded-xl object-contain"
              />
              <a
                href={row.proof_screenshot}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                <ExternalLink size={13} />
                Open Full Image
              </a>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
              No screenshot image attached.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
            <div>
              <p className="text-slate-400">UTR / Transaction ID</p>
              <p className="mt-0.5 font-mono font-bold text-slate-800">
                {row.payment_reference || "—"}
              </p>
            </div>

            <div>
              <p className="text-slate-400">Amount</p>
              <p className="mt-0.5 font-bold text-slate-900">
                {row.payment_amount != null ? `₹${row.payment_amount}` : "—"}
              </p>
            </div>

            <div>
              <p className="text-slate-400">Submitted At</p>
              <p className="mt-0.5 font-medium text-slate-700">
                {formatDate(row.proof_submitted_at)}
              </p>
            </div>

            <div>
              <p className="text-slate-400">Current Status</p>
              <div className="mt-0.5">
                <StatusPill status={row.payment_status} />
              </div>
            </div>

            {row.payment_note && (
              <div className="col-span-2">
                <p className="text-slate-400">Student Note</p>
                <p className="mt-0.5 text-slate-700">{row.payment_note}</p>
              </div>
            )}
          </div>

          {rejectMode && (
            <div className="rounded-xl border border-red-200 bg-red-50/60 p-3.5">
              <label className="mb-1.5 block text-xs font-semibold text-red-800">
                Rejection Reason (Optional)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Blur screenshot or UTR mismatch"
                className="w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-xs outline-none focus:border-red-400"
              />
              <div className="mt-2.5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectMode(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => onReject(row, reason)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {processing && <Loader2 size={13} className="animate-spin" />}
                  Confirm Reject
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          {!row.payment_complete && !rejectMode && (
            <button
              type="button"
              disabled={processing}
              onClick={() => setRejectMode(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              <XCircle size={15} />
              Reject Proof
            </button>
          )}

          {!row.payment_complete && (
            <button
              type="button"
              disabled={processing}
              onClick={() => onApprove(row)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {processing ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <BadgeCheck size={15} />
              )}
              Approve & Mark Paid
            </button>
          )}

          {row.payment_complete && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function EditPaymentModal({ row, onClose, onSave, saving }) {
  const [statusVal, setStatusVal] = useState("paid");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!row) return;
    setStatusVal(row.payment_status || "pending");
    setAmount(row.payment_amount != null ? String(row.payment_amount) : "");
    setReference(row.payment_reference || "");
    setNote(row.payment_note || "");
    setError("");
  }, [row]);

  if (!row) return null;

  const options = [
    { value: "paid", label: "Paid (Verified)" },
    { value: "free", label: "Free / Exempted" },
    { value: "partial", label: "Partially Paid" },
    { value: "pending", label: "Pending / Unpaid" },
    { value: "refunded", label: "Refunded" }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const isComplete = ["paid", "free"].includes(statusVal);

    try {
      await onSave(row.student_id, {
        payment_status: statusVal,
        payment_complete: isComplete,
        payment_amount: amount !== "" ? Number(amount) : null,
        payment_reference: reference.trim(),
        payment_note: note.trim()
      });
    } catch (err) {
      setError(err.message || "Unable to update payment.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 className="font-bold text-slate-900">Update Payment Status</h2>
            <p className="mt-0.5 text-xs text-slate-500">{row.full_name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 p-5">
            {error && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Payment Status
              </label>
              <select
                value={statusVal}
                onChange={(e) => setStatusVal(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                {options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Amount (INR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 499"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  UTR / Reference
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Transaction ID"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Remark
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional verification note..."
                className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t bg-slate-50 p-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border bg-white px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              Save Status
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminPayments() {
  const navigate = useNavigate();

  const [payments, setPayments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [summary, setSummary] = useState({
    total_students: 0,
    paid_count: 0,
    unpaid_count: 0,
    under_review_count: 0,
    total_collected: 0
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [activeTab, setActiveTab] = useState("all");
  const [selectedBatch, setSelectedBatch] = useState("");
  const [search, setSearch] = useState("");

  const [proofModalRow, setProofModalRow] = useState(null);
  const [editModalRow, setEditModalRow] = useState(null);
  const [processingId, setProcessingId] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const fetchPayments = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const data = await apiGet("/admin/payments");
      setPayments(Array.isArray(data?.payments) ? data.payments : []);
      setBatches(Array.isArray(data?.batches) ? data.batches : []);
      if (data?.summary) {
        setSummary(data.summary);
      }
    } catch (err) {
      setError(err.message || "Unable to load payments.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const filteredRows = useMemo(() => {
    let list = payments;

    if (activeTab === "under_review") {
      list = list.filter((r) => r.proof_status === "under_review" && !r.payment_complete);
    } else if (activeTab === "unpaid") {
      list = list.filter((r) => !r.payment_complete);
    } else if (activeTab === "paid") {
      list = list.filter((r) => r.payment_complete);
    }

    if (selectedBatch) {
      list = list.filter((r) => r.batch_id === selectedBatch);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          r.full_name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q) ||
          r.payment_reference.toLowerCase().includes(q) ||
          r.enrollment_id.toLowerCase().includes(q) ||
          r.batch_name.toLowerCase().includes(q)
      );
    }

    return list;
  }, [payments, activeTab, selectedBatch, search]);

  const handleQuickApprove = async (row) => {
    setProcessingId(row.student_id);
    try {
      await apiPost(`/admin/payments/${row.student_id}/quick-verify`, {});
      setProofModalRow(null);
      await fetchPayments(true);
      showToast(`${row.full_name} marked as Paid.`);
    } catch (err) {
      setError(err.message || "Quick verification failed.");
    } finally {
      setProcessingId("");
    }
  };

  const handleRejectProof = async (row, reason) => {
    setProcessingId(row.student_id);
    try {
      await apiPut(`/admin/payments/${row.student_id}`, {
        payment_status: "pending",
        payment_complete: false,
        proof_status: "rejected",
        rejection_reason: reason.trim()
      });
      setProofModalRow(null);
      await fetchPayments(true);
      showToast(`Screenshot rejected for ${row.full_name}.`);
    } catch (err) {
      setError(err.message || "Unable to reject proof.");
    } finally {
      setProcessingId("");
    }
  };

  const handleSavePayment = async (studentId, payload) => {
    setProcessingId(studentId);
    try {
      await apiPut(`/admin/payments/${studentId}`, payload);
      setEditModalRow(null);
      await fetchPayments(true);
      showToast("Payment status updated successfully.");
    } finally {
      setProcessingId("");
    }
  };

  const tabs = [
    { id: "all", label: "All Students", count: summary.total_students },
    { id: "under_review", label: "Screenshots Pending", count: summary.under_review_count },
    { id: "unpaid", label: "Unpaid", count: summary.unpaid_count },
    { id: "paid", label: "Paid", count: summary.paid_count }
  ];

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed right-4 top-20 z-[130] flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">
          <CheckCircle2 size={17} className="text-emerald-400" />
          {toast}
        </div>
      )}

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Student Payments
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Verify submitted payment screenshots and manage student fee statuses.
          </p>
        </div>

        <button
          onClick={() => fetchPayments(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:text-sm"
        >
          <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 sm:text-sm">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div className="flex-1">{error}</div>
          <button onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <SummaryCard
          label="Total Students"
          value={summary.total_students}
          subtitle="All enrolled interns"
          icon={Users}
          color="bg-blue-50 text-blue-600"
        />

        <SummaryCard
          label="Paid / Verified"
          value={summary.paid_count}
          subtitle={`Collected: ₹${summary.total_collected.toLocaleString("en-IN")}`}
          icon={IndianRupee}
          color="bg-emerald-50 text-emerald-600"
        />

        <SummaryCard
          label="Unpaid / Pending"
          value={summary.unpaid_count}
          subtitle="Fee verification pending"
          icon={Wallet}
          color="bg-red-50 text-red-600"
        />

        <SummaryCard
          label="Under Review"
          value={summary.under_review_count}
          subtitle="Screenshots awaiting check"
          icon={Clock}
          color="bg-amber-50 text-amber-600"
          highlight={summary.under_review_count > 0}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-3 pt-2 sm:px-5">
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-xs font-semibold transition sm:px-4 ${
                    active
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active
                        ? "bg-blue-50 text-blue-700"
                        : tab.id === "under_review" && tab.count > 0
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:px-5">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, email, phone, or UTR..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:text-sm"
            />
          </div>

          <select
            value={selectedBatch}
            onChange={(e) => setSelectedBatch(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-500 sm:w-56 sm:text-sm"
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-3">
            <Loader2 size={26} className="animate-spin text-blue-600" />
            <p className="text-xs text-slate-500">Loading payment records...</p>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-16 text-center">
            <Wallet size={28} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              No payment records found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try changing your filter or search query.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-3">Student</th>
                    <th className="px-4 py-3">Batch / Program</th>
                    <th className="px-4 py-3">Amount & UTR</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Screenshot Proof</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.student_id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/students/${row.student_id}`)}
                          className="text-left group"
                        >
                          <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-600">
                            {row.full_name}
                          </p>
                          <p className="text-xs text-slate-500">{row.email}</p>
                        </button>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-slate-800">
                          {row.batch_name || "—"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {row.program_name || "—"}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="text-sm font-bold text-slate-900">
                          {row.payment_amount != null ? `₹${row.payment_amount}` : "—"}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {row.payment_reference || "No UTR"}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <StatusPill status={row.payment_status} />
                          {row.proof_status === "under_review" && !row.payment_complete && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              <Clock size={10} />
                              Proof Submitted
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        {row.proof_screenshot ? (
                          <button
                            type="button"
                            onClick={() => setProofModalRow(row)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            <Eye size={14} />
                            View Screenshot
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {!row.payment_complete && (
                            <button
                              type="button"
                              disabled={processingId === row.student_id}
                              onClick={() => handleQuickApprove(row)}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              {processingId === row.student_id ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <BadgeCheck size={14} />
                              )}
                              Verify Paid
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setEditModalRow(row)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 size={13} />
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 lg:hidden">
              {filteredRows.map((row) => (
                <div key={row.student_id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/students/${row.student_id}`)}
                        className="truncate text-sm font-bold text-slate-900 hover:text-blue-600"
                      >
                        {row.full_name}
                      </button>
                      <p className="truncate text-xs text-slate-500">{row.email}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {row.batch_name || row.program_name || "No batch"}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <StatusPill status={row.payment_status} />
                      {row.proof_status === "under_review" && !row.payment_complete && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          Proof Ready
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <div>
                      <span className="text-slate-400">Amount: </span>
                      <span className="font-bold text-slate-900">
                        {row.payment_amount != null ? `₹${row.payment_amount}` : "—"}
                      </span>
                    </div>
                    <div className="truncate pl-2 font-mono text-[11px] text-slate-600">
                      {row.payment_reference || "No UTR"}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {row.proof_screenshot && (
                      <button
                        type="button"
                        onClick={() => setProofModalRow(row)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700"
                      >
                        <ImageIcon size={14} />
                        Screenshot
                      </button>
                    )}

                    {!row.payment_complete && (
                      <button
                        type="button"
                        disabled={processingId === row.student_id}
                        onClick={() => handleQuickApprove(row)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {processingId === row.student_id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <BadgeCheck size={14} />
                        )}
                        Verify Paid
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setEditModalRow(row)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
                    >
                      <Edit3 size={13} />
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <ScreenshotModal
        row={proofModalRow}
        onClose={() => setProofModalRow(null)}
        onApprove={handleQuickApprove}
        onReject={handleRejectProof}
        processing={Boolean(proofModalRow && processingId === proofModalRow.student_id)}
      />

      <EditPaymentModal
        row={editModalRow}
        onClose={() => setEditModalRow(null)}
        onSave={handleSavePayment}
        saving={Boolean(editModalRow && processingId === editModalRow.student_id)}
      />
    </div>
  );
}
