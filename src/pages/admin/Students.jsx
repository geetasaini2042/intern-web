import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  apiGet,
  apiPost,
  apiPut,
  apiDelete,
  BASE_API
} from "../../lib/api";

import {
  Search,
  Plus,
  Users,
  GraduationCap,
  UserCheck,
  UserX,
  MoreHorizontal,
  Eye,
  Edit,
  KeyRound,
  RefreshCw,
  Download,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  Layers,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Upload,
  Image as ImageIcon,
  Trash2,
  BadgeCheck,
  Clock
} from "lucide-react";

const INITIAL_FORM = {
  full_name: "",
  email: "",
  phone: "",
  enrollment_id: "",
  roll_number: "",
  enrollment_type: "regular",
  college: "",
  college_logo: "",
  department: "",
  program_id: "",
  batch_id: "",
  status: "active",
  payment_status: "pending"
};

const STATUS_CONFIG = {
  active: {
    label: "Active",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
  },
  inactive: {
    label: "Inactive",
    className: "bg-slate-100 text-slate-600 ring-slate-500/20"
  },
  suspended: {
    label: "Suspended",
    className: "bg-red-50 text-red-700 ring-red-600/20"
  },
  completed: {
    label: "Completed",
    className: "bg-blue-50 text-blue-700 ring-blue-600/20"
  },
  pending: {
    label: "Pending",
    className: "bg-amber-50 text-amber-700 ring-amber-600/20"
  }
};

const PAYMENT_CONFIG = {
  paid: {
    label: "Paid",
    verified: true,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
  },
  completed: {
    label: "Paid",
    verified: true,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
  },
  free: {
    label: "Free",
    verified: true,
    className: "bg-blue-50 text-blue-700 ring-blue-600/20"
  },
  partial: {
    label: "Partial",
    verified: false,
    className: "bg-amber-50 text-amber-700 ring-amber-600/20"
  },
  refunded: {
    label: "Refunded",
    verified: false,
    className: "bg-purple-50 text-purple-700 ring-purple-600/20"
  },
  pending: {
    label: "Pending",
    verified: false,
    className: "bg-rose-50 text-rose-700 ring-rose-600/20"
  }
};

function getArray(response, keys = []) {
  if (Array.isArray(response)) return response;

  for (const key of keys) {
    if (Array.isArray(response?.[key])) return response[key];
    if (Array.isArray(response?.data?.[key])) return response.data[key];
  }

  return (
    response?.students ||
    response?.items ||
    response?.data?.students ||
    response?.data?.items ||
    response?.data ||
    []
  );
}

function getItemId(item) {
  return String(
    item?.id ||
    item?._id ||
    item?.program_id ||
    item?.batch_id ||
    ""
  );
}

function getItemName(item) {
  return (
    item?.name ||
    item?.title ||
    item?.program_name ||
    item?.batch_name ||
    "Untitled"
  );
}

function getBatchProgramId(batch) {
  return String(
    batch?.program_id ||
    batch?.program?._id ||
    batch?.program?.id ||
    ""
  );
}

function normalizeEnrollmentType(value) {
  const clean = String(value || "").trim().toLowerCase();
  if (["non-regular", "non regular", "non_regular", "private"].includes(clean)) {
    return "non-regular";
  }
  return "regular";
}

function isPaymentVerified(student) {
  const raw = String(student?.payment_status || "").toLowerCase().trim();
  return (
    student?.payment_complete === true ||
    ["paid", "completed", "success", "successful", "free"].includes(raw)
  );
}

function normalizeStudent(student) {
  const rawPay = String(student.payment_status || "").toLowerCase().trim();
  const normalizedPayStatus = rawPay
    ? rawPay
    : student.payment_complete
    ? "paid"
    : "pending";

  return {
    ...student,
    id:
      student.id ||
      student._id ||
      student.student_id ||
      student.user_id ||
      "",
    full_name:
      student.full_name ||
      student.name ||
      student.student_name ||
      student.username ||
      "Unnamed Student",
    email: student.email || student.student_email || "",
    phone: student.phone || student.mobile || student.mobile_number || "",
    enrollment_id:
      student.enrollment_id ||
      student.enrollment_number ||
      student.enrollment ||
      student.registration_number ||
      "",
    roll_number:
      student.roll_number ||
      student.roll_no ||
      "",
    enrollment_type: normalizeEnrollmentType(student.enrollment_type),
    college:
      student.college ||
      student.college_name ||
      student.university ||
      "",
    college_logo:
      student.college_logo ||
      student.university_logo ||
      student.logo ||
      "",
    department:
      student.department ||
      student.branch ||
      student.course ||
      "",
    program_id: String(
      student.program_id ||
      student.program?._id ||
      student.program?.id ||
      ""
    ),
    batch_id: String(
      student.batch_id ||
      student.batch?._id ||
      student.batch?.id ||
      ""
    ),
    internship_program:
      student.internship_program ||
      student.program_name ||
      student.program?.name ||
      (typeof student.program === "string" ? student.program : "") ||
      "",
    batch:
      student.batch_name ||
      student.batch?.name ||
      (typeof student.batch === "string" ? student.batch : "") ||
      "",
    status: String(student.status || student.account_status || "active")
      .toLowerCase(),
    payment_status: normalizedPayStatus,
    payment_complete: Boolean(
      student.payment_complete ||
      ["paid", "completed", "success", "successful", "free"].includes(normalizedPayStatus)
    ),
    created_at:
      student.created_at ||
      student.joined_at ||
      student.registration_date ||
      "",
    profile_photo:
      student.profile_photo ||
      student.profile_image ||
      student.photo_url ||
      student.photo ||
      student.avatar ||
      ""
  };
}

function Avatar({ student, size = "md" }) {
  const sizes = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-14 w-14 text-lg"
  };

  const initials = student.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-50 font-semibold text-blue-700 ${sizes[size]}`}
    >
      {student.profile_photo ? (
        <img
          src={student.profile_photo}
          alt={student.full_name}
          className="h-full w-full object-cover"
        />
      ) : (
        initials || "ST"
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  const config =
    STATUS_CONFIG[status] || STATUS_CONFIG.pending;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${config.className}`}
    >
      {config.label}
    </span>
  );
}

function PaymentBadge({ student }) {
  const verified = isPaymentVerified(student);
  const raw = String(student?.payment_status || "pending").toLowerCase();
  const config =
    PAYMENT_CONFIG[raw] ||
    (verified ? PAYMENT_CONFIG.paid : PAYMENT_CONFIG.pending);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${config.className}`}
    >
      {verified ? <BadgeCheck size={12} /> : <Clock size={11} />}
      {config.label}
    </span>
  );
}

function StatCard({ title, value, subtitle, icon: Icon, color }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <h3 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </h3>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>

        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

function StudentModal({
  open,
  onClose,
  onSave,
  saving,
  student
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [programs, setPrograms] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    setForm(
      student
        ? {
            full_name: student.full_name || "",
            email: student.email || "",
            phone: student.phone || "",
            enrollment_id: student.enrollment_id || "",
            roll_number: student.roll_number || "",
            enrollment_type: normalizeEnrollmentType(student.enrollment_type),
            college: student.college || "",
            college_logo: student.college_logo || "",
            department: student.department || "",
            program_id: student.program_id || "",
            batch_id: student.batch_id || "",
            status: student.status || "active",
            payment_status: student.payment_status || "pending"
          }
        : INITIAL_FORM
    );

    setLogoFile(null);
    setUploadingLogo(false);
    setError("");
  }, [open, student]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    const loadOptions = async () => {
      setLoadingOptions(true);

      try {
        const [programResponse, batchResponse] = await Promise.all([
          apiGet("/admin/programs"),
          apiGet("/admin/batches")
        ]);

        if (cancelled) return;

        const programList = getArray(programResponse, [
          "programs",
          "items",
          "results"
        ]);

        const batchList = getArray(batchResponse, [
          "batches",
          "items",
          "results"
        ]);

        setPrograms(programList);
        setBatches(batchList);
      } catch (err) {
        console.error("Program and Batch loading failed:", err);
        if (!cancelled) {
          setError("Unable to load Programs and Batches. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoadingOptions(false);
        }
      }
    };

    loadOptions();

    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const update = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value
    }));
  };

  const handleLogoUpload = async () => {
    if (!logoFile) {
      setError("Please select a logo image first.");
      return;
    }

    setUploadingLogo(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("image", logoFile);

      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("admin_token") ||
        localStorage.getItem("access_token") ||
        "";

      const headers = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const baseUrl = String(BASE_API || "").replace(/\/$/, "");
      const response = await fetch(`${baseUrl}/files/upload-hdimage`, {
        method: "POST",
        headers,
        body: formData
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result?.detail || result?.message || "Logo upload failed."
        );
      }

      const uploadedUrl =
        result?.public_url ||
        result?.url ||
        result?.data?.public_url ||
        result?.data?.url ||
        "";

      if (!uploadedUrl) {
        throw new Error("Server did not return image URL.");
      }

      update("college_logo", uploadedUrl);
      setLogoFile(null);
    } catch (err) {
      console.error("Logo upload failed:", err);
      setError(err?.message || "Unable to upload logo.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const selectedBatches = batches.filter(
    (batch) => getBatchProgramId(batch) === String(form.program_id || "")
  );

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.full_name.trim()) {
      setError("Student name is required.");
      return;
    }

    if (!form.email.trim()) {
      setError("Email address is required.");
      return;
    }

    if (!form.program_id) {
      setError("Please select a Program.");
      return;
    }

    if (!form.batch_id) {
      setError("Please select a Batch.");
      return;
    }

    const selectedProgram = programs.find(
      (item) => getItemId(item) === String(form.program_id)
    );

    const selectedBatch = batches.find(
      (item) => getItemId(item) === String(form.batch_id)
    );

    if (!selectedProgram || !selectedBatch) {
      setError("Invalid Program or Batch selection.");
      return;
    }

    if (getBatchProgramId(selectedBatch) !== String(form.program_id)) {
      setError("Selected Batch does not belong to this Program.");
      return;
    }

    const payStatus = String(form.payment_status || "pending").toLowerCase();

    try {
      await onSave({
        full_name: form.full_name,
        email: form.email,
        phone: form.phone,
        mobile_number: form.phone,
        enrollment_id: form.enrollment_id,
        enrollment_number: form.enrollment_id,
        roll_number: form.roll_number,
        enrollment_type: normalizeEnrollmentType(form.enrollment_type),
        college: form.college,
        college_name: form.college,
        college_logo: form.college_logo,
        university_logo: form.college_logo,
        department: form.department,
        course: form.department,
        program_id: form.program_id,
        batch_id: form.batch_id,
        internship_program: getItemName(selectedProgram),
        domain: getItemName(selectedProgram),
        batch: getItemName(selectedBatch),
        batch_name: getItemName(selectedBatch),
        status: form.status,
        payment_status: payStatus,
        payment_complete: ["paid", "free", "completed"].includes(payStatus)
      });
    } catch (err) {
      setError(err?.message || "Unable to save student.");
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-50";

  const labelClass =
    "mb-1.5 block text-xs font-semibold text-slate-600";

  const fields = [
    ["full_name", "Full Name *", "text", "Enter student's full name", true],
    ["email", "Email Address *", "email", "student@example.com", true],
    ["phone", "Phone Number", "tel", "+91", false],
    ["enrollment_id", "Enrollment No.", "text", "Enrollment number", false],
    ["roll_number", "Roll Number", "text", "Roll number", false],
    ["college", "College / University", "text", "College name", false],
    ["department", "Department / Course", "text", "B.Sc., BCA, etc.", false]
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {student ? "Edit Student" : "Add New Student"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Student account and internship information
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="max-h-[calc(92vh-140px)] overflow-y-auto p-5 sm:p-6">
            {error && (
              <div className="mb-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={16} className="shrink-0" />
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {fields.map(([key, label, type, placeholder, isRequired]) => (
                <div key={key}>
                  <label className={labelClass}>{label}</label>
                  <input
                    type={type}
                    className={inputClass}
                    value={form[key] || ""}
                    onChange={(e) => update(key, e.target.value)}
                    placeholder={placeholder}
                    required={isRequired}
                  />
                </div>
              ))}

              <div>
                <label className={labelClass}>Enrollment Type</label>
                <select
                  className={inputClass}
                  value={form.enrollment_type || "regular"}
                  onChange={(e) => update("enrollment_type", e.target.value)}
                >
                  <option value="regular">Regular</option>
                  <option value="non-regular">Non-Regular</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>
                  University / College Logo (PNG)
                </label>

                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="url"
                      value={form.college_logo || ""}
                      onChange={(e) => update("college_logo", e.target.value)}
                      placeholder="Paste logo URL directly or upload PNG below"
                      className={inputClass}
                    />

                    {form.college_logo && (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1">
                        <img
                          src={form.college_logo}
                          alt="College Logo"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                      <ImageIcon size={15} className="text-blue-600" />
                      <span>
                        {logoFile ? logoFile.name : "Select Logo PNG"}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setLogoFile(file);
                          setError("");
                        }}
                        className="hidden"
                      />
                    </label>

                    {logoFile && (
                      <button
                        type="button"
                        onClick={handleLogoUpload}
                        disabled={uploadingLogo}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {uploadingLogo ? (
                          <>
                            <Loader2 size={14} className="animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Upload size={14} />
                            Upload
                          </>
                        )}
                      </button>
                    )}

                    {logoFile && !uploadingLogo && (
                      <button
                        type="button"
                        onClick={() => setLogoFile(null)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600"
                        title="Remove selected file"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className={labelClass}>Internship Program *</label>
                <select
                  value={form.program_id || ""}
                  disabled={loadingOptions}
                  onChange={(e) => {
                    const programId = e.target.value;
                    setForm((previous) => ({
                      ...previous,
                      program_id: programId,
                      batch_id: ""
                    }));
                  }}
                  className={inputClass}
                >
                  <option value="">
                    {loadingOptions
                      ? "Loading Programs..."
                      : "Select Program"}
                  </option>

                  {programs.map((program) => (
                    <option
                      key={getItemId(program)}
                      value={getItemId(program)}
                    >
                      {getItemName(program)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Batch *</label>
                <select
                  value={form.batch_id || ""}
                  disabled={!form.program_id || loadingOptions}
                  onChange={(e) => update("batch_id", e.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    {!form.program_id
                      ? "Select Program First"
                      : loadingOptions
                      ? "Loading Batches..."
                      : "Select Batch"}
                  </option>

                  {selectedBatches.map((batch) => (
                    <option
                      key={getItemId(batch)}
                      value={getItemId(batch)}
                    >
                      {getItemName(batch)}
                    </option>
                  ))}
                </select>

                {form.program_id &&
                  !loadingOptions &&
                  selectedBatches.length === 0 && (
                    <p className="mt-1.5 text-xs text-amber-600">
                      No batches available for this Program.
                    </p>
                  )}
              </div>

              <div>
                <label className={labelClass}>Account Status</label>
                <select
                  className={inputClass}
                  value={form.status || "active"}
                  onChange={(e) => update("status", e.target.value)}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Payment Status</label>
                <select
                  className={inputClass}
                  value={form.payment_status || "pending"}
                  onChange={(e) => update("payment_status", e.target.value)}
                >
                  <option value="paid">Paid (Verified)</option>
                  <option value="free">Free / Exempted</option>
                  <option value="partial">Partially Paid</option>
                  <option value="pending">Pending</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || loadingOptions || uploadingLogo}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              {student ? "Save Changes" : "Create Student"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ResetPasswordModal({
  student,
  onClose,
  onReset,
  saving
}) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  if (!student) return null;

  const submit = async (event) => {
    event.preventDefault();

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setError("");

    try {
      await onReset(password);
    } catch (err) {
      setError(err?.message || "Password reset failed.");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Reset Password
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {student.full_name}
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={submit}>
          <label className="mb-1.5 block text-xs font-semibold text-slate-600">
            New Password
          </label>

          <div className="relative">
            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-3 pr-16 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              placeholder="Enter new password"
            />

            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-blue-600"
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>

          {error && (
            <p className="mt-2 text-xs text-red-600">{error}</p>
          )}

          <p className="mt-2 text-xs text-slate-400">
            Minimum 8 characters.
          </p>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving && <Loader2 size={15} className="animate-spin" />}
              Reset Password
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteStudentModal({
  student,
  onClose,
  onConfirm,
  deleting
}) {
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
  }, [student]);

  if (!student) return null;

  const handleConfirm = async () => {
    setError("");
    try {
      await onConfirm(student);
    } catch (err) {
      setError(err?.message || "Failed to delete student.");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <Trash2 size={20} />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-slate-900">
              Delete Student
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-900">
                {student.full_name}
              </span>
              ?
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              This will permanently remove the student record
              {student.email ? ` (${student.email})` : ""}. This action cannot be undone.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={deleting}
            className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {deleting ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Trash2 size={15} />
            )}
            {deleting ? "Deleting..." : "Delete Student"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ActionMenu({ student, onView, onEdit, onReset, onDelete }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
      >
        <MoreHorizontal size={18} />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-20"
            onClick={() => setOpen(false)}
          />

          <div className="absolute right-0 top-10 z-30 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
            <button
              onClick={() => {
                setOpen(false);
                onView(student);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
            >
              <Eye size={15} />
              View Details
            </button>

            <button
              onClick={() => {
                setOpen(false);
                onEdit(student);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
            >
              <Edit size={15} />
              Edit Student
            </button>

            <button
              onClick={() => {
                setOpen(false);
                onReset(student);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
            >
              <KeyRound size={15} />
              Reset Password
            </button>

            <div className="my-1 border-t border-slate-100" />

            <button
              onClick={() => {
                setOpen(false);
                onDelete(student);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 size={15} />
              Delete Student
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function Students() {
  const navigate = useNavigate();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [programFilter, setProgramFilter] = useState("all");
  const [batchFilter, setBatchFilter] = useState("all");

  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [saving, setSaving] = useState(false);

  const [resetStudent, setResetStudent] = useState(null);
  const [resetSaving, setResetSaving] = useState(false);

  const [deleteStudent, setDeleteStudent] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState("");

  const loadStudents = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setLoadError("");

    try {
      const response = await apiGet("/admin/students");
      const result = getArray(response);

      if (!Array.isArray(result)) {
        throw new Error("Invalid students API response.");
      }

      setStudents(result.map(normalizeStudent));
    } catch (error) {
      console.error("Students loading failed:", error);
      setLoadError(error.message || "Failed to load students.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const programs = useMemo(() => {
    return [...new Set(
      students
        .map((student) => student.internship_program)
        .filter(Boolean)
    )];
  }, [students]);

  const batches = useMemo(() => {
    return [...new Set(
      students
        .map((student) => student.batch)
        .filter(Boolean)
    )];
  }, [students]);

  const filteredStudents = useMemo(() => {
    const query = search.toLowerCase().trim();

    return students.filter((student) => {
      const searchable = [
        student.full_name,
        student.email,
        student.phone,
        student.enrollment_id,
        student.roll_number,
        student.college,
        student.department,
        student.internship_program,
        student.batch
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = !query || searchable.includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        student.status === statusFilter;

      const verified = isPaymentVerified(student);
      const matchesPayment =
        paymentFilter === "all" ||
        (paymentFilter === "verified" && verified) ||
        (paymentFilter === "unpaid" && !verified);

      const matchesProgram =
        programFilter === "all" ||
        student.internship_program === programFilter;

      const matchesBatch =
        batchFilter === "all" ||
        student.batch === batchFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPayment &&
        matchesProgram &&
        matchesBatch
      );
    });
  }, [
    students,
    search,
    statusFilter,
    paymentFilter,
    programFilter,
    batchFilter
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);

  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, paymentFilter, programFilter, batchFilter]);

  const stats = useMemo(() => {
    const active = students.filter(
      (s) => s.status === "active"
    ).length;

    const inactive = students.filter(
      (s) => s.status === "inactive"
    ).length;

    const completed = students.filter(
      (s) => s.status === "completed"
    ).length;

    return {
      total: students.length,
      active,
      inactive,
      completed
    };
  }, [students]);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 3500);
  };

  const handleSave = async (form) => {
    setSaving(true);

    try {
      if (editingStudent) {
        await apiPut(
          `/admin/students/${editingStudent.id}`,
          form
        );

        showToast("Student updated successfully.");
      } else {
        await apiPost("/admin/students", form);

        showToast("Student created successfully.");
      }

      setModalOpen(false);
      setEditingStudent(null);
      await loadStudents(true);
    } catch (error) {
      console.error("Student save failed:", error);
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (password) => {
    if (!resetStudent) return;

    setResetSaving(true);

    try {
      await apiPost(
        `/admin/students/${resetStudent.id}/reset-password`,
        {
          new_password: password
        }
      );

      setResetStudent(null);
      showToast("Password reset successfully.");
    } catch (error) {
      console.error("Password reset failed:", error);
      throw error;
    } finally {
      setResetSaving(false);
    }
  };

  const handleDeleteStudent = async (targetStudent) => {
    if (!targetStudent?.id) return;

    setDeleting(true);

    try {
      await apiDelete(`/admin/students/${targetStudent.id}`);
      setStudents((prev) => prev.filter((item) => item.id !== targetStudent.id));
      setDeleteStudent(null);
      showToast(`${targetStudent.full_name} deleted successfully.`);
    } catch (error) {
      console.error("Student deletion failed:", error);
      throw error;
    } finally {
      setDeleting(false);
    }
  };

  const openEdit = (student) => {
    setEditingStudent(student);
    setModalOpen(true);
  };

  const openAdd = () => {
    setEditingStudent(null);
    setModalOpen(true);
  };

  const exportCSV = () => {
    const headers = [
      "Name",
      "Email",
      "Phone",
      "Enrollment No.",
      "Roll Number",
      "Enrollment Type",
      "College",
      "Department",
      "Program",
      "Batch",
      "Payment Status",
      "Status"
    ];

    const rows = filteredStudents.map((student) => [
      student.full_name,
      student.email,
      student.phone,
      student.enrollment_id,
      student.roll_number,
      student.enrollment_type,
      student.college,
      student.department,
      student.internship_program,
      student.batch,
      student.payment_status,
      student.status
    ]);

    const escapeCell = (value) =>
      `"${String(value || "").replace(/"/g, '""')}"`;

    const csv = [
      headers.map(escapeCell).join(","),
      ...rows.map((row) => row.map(escapeCell).join(","))
    ].join("\n");

    const blob = new Blob(
      ["\uFEFF", csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "students.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed right-4 top-20 z-[120] flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">
          <CheckCircle2 size={17} className="text-emerald-400" />
          {toast}
        </div>
      )}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Students
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage student accounts, internship enrollment and batches.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportCSV}
            disabled={!filteredStudents.length}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Download size={16} />
            Export
          </button>

          <button
            onClick={openAdd}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus size={17} />
            Add Student
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Students"
          value={stats.total}
          subtitle="All registered students"
          icon={Users}
          color="bg-blue-50 text-blue-600"
        />

        <StatCard
          title="Active Students"
          value={stats.active}
          subtitle="Currently active accounts"
          icon={UserCheck}
          color="bg-emerald-50 text-emerald-600"
        />

        <StatCard
          title="Inactive Students"
          value={stats.inactive}
          subtitle="Inactive accounts"
          icon={UserX}
          color="bg-amber-50 text-amber-600"
        />

        <StatCard
          title="Completed"
          value={stats.completed}
          subtitle="Completed internship"
          icon={GraduationCap}
          color="bg-violet-50 text-violet-600"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search students, email, enrollment, roll no, college..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-w-[130px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-blue-500"
              >
                <option value="active">Active Only</option>
                <option value="all">All Status</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
                <option value="completed">Completed</option>
                <option value="pending">Pending</option>
              </select>

              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="min-w-[140px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-blue-500"
              >
                <option value="all">All Payments</option>
                <option value="verified">Paid / Verified</option>
                <option value="unpaid">Unpaid / Pending</option>
              </select>

              <select
                value={programFilter}
                onChange={(e) => setProgramFilter(e.target.value)}
                className="min-w-[145px] max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-blue-500"
              >
                <option value="all">All Programs</option>
                {programs.map((program) => (
                  <option key={program} value={program}>
                    {program}
                  </option>
                ))}
              </select>

              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                className="min-w-[125px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-blue-500"
              >
                <option value="all">All Batches</option>
                {batches.map((batch) => (
                  <option key={batch} value={batch}>
                    {batch}
                  </option>
                ))}
              </select>

              <button
                onClick={() => loadStudents(true)}
                disabled={refreshing}
                className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:bg-slate-50"
                title="Refresh"
              >
                <RefreshCw
                  size={17}
                  className={refreshing ? "animate-spin" : ""}
                />
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <p className="text-xs text-slate-500">
              <Filter size={13} className="mr-1 inline" />
              {filteredStudents.length} students found
            </p>

            {(search ||
              statusFilter !== "active" ||
              paymentFilter !== "all" ||
              programFilter !== "all" ||
              batchFilter !== "all") && (
              <button
                onClick={() => {
                  setSearch("");
                  setStatusFilter("active");
                  setPaymentFilter("all");
                  setProgramFilter("all");
                  setBatchFilter("all");
                }}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {loadError && (
          <div className="m-4 flex flex-col gap-3 rounded-xl border border-red-100 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-sm text-red-700">
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Unable to load students</p>
                <p className="mt-1 text-xs">{loadError}</p>
              </div>
            </div>

            <button
              onClick={() => loadStudents()}
              className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-3">
            <Loader2 size={28} className="animate-spin text-blue-600" />
            <p className="text-sm text-slate-500">Loading students...</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[1040px]">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70">
                    <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Student
                    </th>

                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Enrollment / Roll No.
                    </th>

                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Program / Batch
                    </th>

                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      College
                    </th>

                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Payment
                    </th>

                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Status
                    </th>

                    <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedStudents.map((student) => (
                    <tr
                      key={student.id}
                      className="border-b border-slate-50 transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar student={student} />

                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {student.full_name}
                            </p>

                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {student.email || "No email"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <p className="text-xs font-medium text-slate-700">
                          Enroll: {student.enrollment_id || "—"}
                        </p>

                        <p className="mt-0.5 text-xs font-medium text-slate-600">
                          Roll: {student.roll_number || "—"}
                        </p>

                        <p className="mt-0.5 text-xs text-slate-400">
                          {student.phone || "No phone"}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <p className="max-w-[200px] truncate text-xs font-medium text-slate-700">
                          {student.internship_program || "—"}
                        </p>

                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                          <Layers size={12} />
                          {student.batch || "No batch"}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          {student.college_logo && (
                            <img
                              src={student.college_logo}
                              alt={student.college || "College Logo"}
                              className="h-5 w-5 shrink-0 rounded object-contain"
                            />
                          )}
                          <p className="max-w-[160px] truncate text-xs text-slate-600">
                            {student.college || "—"}
                          </p>
                        </div>

                        <p className="mt-1 text-xs text-slate-400">
                          {student.department || ""}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <PaymentBadge student={student} />
                      </td>

                      <td className="px-4 py-4">
                        <StatusBadge status={student.status} />
                      </td>

                      <td className="px-4 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() =>
                              navigate(`/admin/students/${student.id}`)
                            }
                            className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                            title="View student"
                          >
                            <Eye size={16} />
                          </button>

                          <button
                            onClick={() => openEdit(student)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Edit student"
                          >
                            <Edit size={16} />
                          </button>

                          <button
                            onClick={() => setDeleteStudent(student)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            title="Delete student"
                          >
                            <Trash2 size={16} />
                          </button>

                          <ActionMenu
                            student={student}
                            onView={(s) =>
                              navigate(`/admin/students/${s.id}`)
                            }
                            onEdit={openEdit}
                            onReset={setResetStudent}
                            onDelete={setDeleteStudent}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 lg:hidden">
              {paginatedStudents.map((student) => (
                <div key={student.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar student={student} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {student.full_name}
                          </p>

                          <p className="mt-1 truncate text-xs text-slate-500">
                            {student.email}
                          </p>
                        </div>

                        <ActionMenu
                          student={student}
                          onView={(s) =>
                            navigate(`/admin/students/${s.id}`)
                          }
                          onEdit={openEdit}
                          onReset={setResetStudent}
                          onDelete={setDeleteStudent}
                        />
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={student.status} />
                        <PaymentBadge student={student} />
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="text-[10px] font-medium text-slate-400">
                        Enrollment No.
                      </p>
                      <p className="mt-1 truncate text-xs font-medium text-slate-700">
                        {student.enrollment_id || "—"}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="text-[10px] font-medium text-slate-400">
                        Roll Number
                      </p>
                      <p className="mt-1 truncate text-xs font-medium text-slate-700">
                        {student.roll_number || "—"}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="text-[10px] font-medium text-slate-400">
                        Batch
                      </p>
                      <p className="mt-1 truncate text-xs font-medium text-slate-700">
                        {student.batch || "—"}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <p className="text-[10px] font-medium text-slate-400">
                        Internship Program
                      </p>
                      <p className="mt-1 truncate text-xs font-medium text-slate-700">
                        {student.internship_program || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() =>
                        navigate(`/admin/students/${student.id}`)
                      }
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-600"
                    >
                      <Eye size={15} />
                      View Details
                    </button>

                    <button
                      onClick={() => openEdit(student)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-50 py-2.5 text-xs font-semibold text-blue-700"
                    >
                      <Edit size={15} />
                      Edit
                    </button>

                    <button
                      onClick={() => setDeleteStudent(student)}
                      className="flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-600"
                      title="Delete student"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {!loadError && filteredStudents.length === 0 && (
              <div className="flex min-h-[250px] flex-col items-center justify-center px-5 text-center">
                <div className="rounded-2xl bg-slate-100 p-4">
                  <Users size={25} className="text-slate-400" />
                </div>

                <h3 className="mt-4 text-sm font-semibold text-slate-800">
                  No students found
                </h3>

                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Try changing your search or filters, or add a new student.
                </p>

                <button
                  onClick={openAdd}
                  className="mt-4 flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus size={16} />
                  Add Student
                </button>
              </div>
            )}

            {filteredStudents.length > 0 && (
              <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-xs text-slate-500">
                  Showing{" "}
                  <span className="font-medium text-slate-700">
                    {(currentPage - 1) * pageSize + 1}
                  </span>
                  {" - "}
                  <span className="font-medium text-slate-700">
                    {Math.min(currentPage * pageSize, filteredStudents.length)}
                  </span>
                  {" of "}
                  <span className="font-medium text-slate-700">
                    {filteredStudents.length}
                  </span>
                  {" students"}
                </p>

                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 disabled:opacity-40"
                  >
                    <ChevronLeft size={15} />
                    Previous
                  </button>

                  <span className="px-2 text-xs text-slate-500">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <StudentModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingStudent(null);
        }}
        onSave={handleSave}
        saving={saving}
        student={editingStudent}
      />

      {resetStudent && (
        <ResetPasswordModal
          student={resetStudent}
          onClose={() => setResetStudent(null)}
          onReset={handleResetPassword}
          saving={resetSaving}
        />
      )}

      {deleteStudent && (
        <DeleteStudentModal
          student={deleteStudent}
          onClose={() => setDeleteStudent(null)}
          onConfirm={handleDeleteStudent}
          deleting={deleting}
        />
      )}
    </div>
  );
}
