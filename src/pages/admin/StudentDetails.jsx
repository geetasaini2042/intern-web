import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  apiGet,
  apiPut,
  apiPost,
  BASE_API
} from "../../lib/api";

import {
  ArrowLeft,
  Phone,
  GraduationCap,
  Building2,
  Layers,
  CalendarDays,
  Clock,
  ClipboardList,
  BookOpen,
  FolderKanban,
  NotebookPen,
  Award,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Edit,
  KeyRound,
  ChevronRight,
  Loader2,
  Download,
  ShieldCheck,
  Activity,
  FileText,
  Upload,
  Image as ImageIcon,
  X,
  Camera,
  Wallet,
  BadgeCheck,
  Trash2
} from "lucide-react";

const TABS = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "attendance", label: "Attendance", icon: CalendarDays },
  { id: "tasks", label: "Tasks", icon: ClipboardList },
  { id: "learn", label: "Learn", icon: BookOpen },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "logbook", label: "Logbook", icon: NotebookPen },
  { id: "certificates", label: "Certificates", icon: Award }
];

const STATUS = {
  active: "bg-emerald-50 text-emerald-700",
  inactive: "bg-slate-100 text-slate-600",
  suspended: "bg-red-50 text-red-700",
  completed: "bg-blue-50 text-blue-700",
  pending: "bg-amber-50 text-amber-700",
  approved: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  submitted: "bg-blue-50 text-blue-700",
  under_review: "bg-amber-50 text-amber-700",
  in_progress: "bg-blue-50 text-blue-700",
  paid: "bg-emerald-50 text-emerald-700",
  free: "bg-blue-50 text-blue-700",
  partial: "bg-amber-50 text-amber-700",
  refunded: "bg-purple-50 text-purple-700",
  unknown: "bg-slate-100 text-slate-600"
};

function getObject(response) {
  return (
    response?.student ||
    response?.data?.student ||
    response?.data ||
    response ||
    {}
  );
}

function getArray(response, keys = []) {
  if (Array.isArray(response)) return response;

  for (const key of keys) {
    if (Array.isArray(response?.[key])) return response[key];
    if (Array.isArray(response?.data?.[key])) return response.data[key];
  }

  if (Array.isArray(response?.data)) return response.data;

  return [];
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

function formatEnrollmentType(value) {
  return normalizeEnrollmentType(value) === "non-regular"
    ? "Non-Regular"
    : "Regular";
}

async function uploadImageToServer(file) {
  const formData = new FormData();
  formData.append("image", file);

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
      result?.detail || result?.message || "Image upload failed."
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

  return uploadedUrl;
}

function isPaymentVerified(student) {
  const raw = String(student?.payment_status || "").toLowerCase().trim();
  return (
    student?.payment_complete === true ||
    ["paid", "completed", "success", "successful", "free"].includes(raw)
  );
}

function normalizeStudent(data) {
  return {
    ...data,

    id: data.id || data._id || data.student_id || "",

    full_name:
      data.full_name ||
      data.name ||
      data.student_name ||
      "Student",

    email: data.email || "",

    phone: data.phone || data.mobile || data.mobile_number || "",

    enrollment_id:
      data.enrollment_id ||
      data.enrollment_number ||
      data.enrollment ||
      data.registration_number ||
      "",

    roll_number:
      data.roll_number ||
      data.roll_no ||
      "",

    enrollment_type: normalizeEnrollmentType(data.enrollment_type),

    college:
      data.college ||
      data.college_name ||
      data.university ||
      "",

    college_logo:
      data.college_logo ||
      data.university_logo ||
      data.logo ||
      "",

    department:
      data.department ||
      data.course ||
      data.branch ||
      "",

    program_id: String(
      data.program_id ||
      data.program?._id ||
      data.program?.id ||
      ""
    ),

    batch_id: String(
      data.batch_id ||
      data.batch?._id ||
      data.batch?.id ||
      ""
    ),

    internship_program:
      data.internship_program ||
      data.program_name ||
      data.program?.name ||
      (typeof data.program === "string" ? data.program : "") ||
      "",

    batch:
      data.batch_name ||
      data.batch?.name ||
      (typeof data.batch === "string" ? data.batch : "") ||
      "",

    status: String(data.status || "active").toLowerCase(),

    profile_photo:
      data.profile_photo ||
      data.profile_image ||
      data.photo_url ||
      data.photo ||
      data.avatar ||
      "",

    created_at:
      data.created_at ||
      data.joined_at ||
      "",

    internship_start:
      data.internship_start ||
      data.start_date ||
      "",

    internship_end:
      data.internship_end ||
      data.end_date ||
      "",

    required_hours: Number(
      data.required_hours ||
      data.total_required_hours ||
      data.internship_hours ||
      data.hours ||
      120
    ),

    completed_hours: Number(
      data.completed_hours ||
      data.total_hours ||
      data.hours_completed ||
      0
    ),

    payment_status: String(data.payment_status || "pending").toLowerCase(),
    payment_complete: Boolean(data.payment_complete),
    payment_amount: data.payment_amount ?? "",
    payment_reference: data.payment_reference || data.transaction_id || "",
    payment_note: data.payment_note || "",
    payment_verified_at: data.payment_verified_at || ""
  };
}

function formatDate(value) {
  if (!value) return "—";

  try {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  } catch {
    return value;
  }
}

function getStatus(status) {
  const normalized = String(status || "pending")
    .toLowerCase()
    .replaceAll(" ", "_");

  return STATUS[normalized] || "bg-slate-100 text-slate-600";
}

function Status({ value }) {
  const text = String(value || "Pending")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${getStatus(value)}`}
    >
      {text}
    </span>
  );
}

function Avatar({ student, size = "lg" }) {
  const dimensions =
    size === "lg"
      ? "h-20 w-20 text-2xl sm:h-24 sm:w-24"
      : "h-10 w-10 text-sm";

  const initials = String(student.full_name || "Student")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blue-100 font-bold text-blue-700 ${dimensions}`}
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

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 rounded-lg bg-slate-100 p-2 text-slate-500">
        <Icon size={16} />
      </div>

      <div className="min-w-0">
        <p className="text-[11px] font-medium text-slate-400">
          {label}
        </p>

        <div className="mt-1 break-words text-sm font-medium text-slate-700">
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon: Icon,
  color,
  description
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {label}
          </p>

          <p className="mt-2 text-2xl font-bold text-slate-900">
            {value}
          </p>

          {description && (
            <p className="mt-1 text-xs text-slate-400">
              {description}
            </p>
          )}
        </div>

        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={19} />
        </div>
      </div>
    </div>
  );
}

function PaymentVerifyModal({ student, onClose, onSave, saving }) {
  const [statusValue, setStatusValue] = useState("paid");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!student) return;
    setStatusValue(
      student.payment_status && student.payment_status !== "unknown"
        ? student.payment_status
        : "paid"
    );
    setAmount(student.payment_amount !== undefined && student.payment_amount !== null ? String(student.payment_amount) : "");
    setReference(student.payment_reference || "");
    setNote(student.payment_note || "");
    setError("");
  }, [student]);

  if (!student) return null;

  const statusOptions = [
    { value: "paid", label: "Paid (Verified)", desc: "Full fee received and verified" },
    { value: "free", label: "Free / Exempted", desc: "Fee waived by admin" },
    { value: "partial", label: "Partially Paid", desc: "Remaining balance pending" },
    { value: "pending", label: "Pending", desc: "Payment not verified yet" },
    { value: "refunded", label: "Refunded", desc: "Payment refunded to student" }
  ];

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const isComplete = ["paid", "free", "completed"].includes(statusValue);

    try {
      await onSave({
        payment_status: statusValue,
        payment_complete: isComplete,
        payment_amount: amount !== "" ? Number(amount) : null,
        payment_reference: reference.trim(),
        payment_note: note.trim(),
        payment_verified_at: isComplete ? new Date().toISOString() : ""
      });
    } catch (err) {
      setError(err.message || "Unable to update payment status.");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Wallet size={20} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">
                Payment Verification
              </h2>
              <p className="text-xs text-slate-500">
                {student.full_name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="max-h-[65vh] space-y-4 overflow-y-auto p-5">
            {error && (
              <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-600">
                Verification Status
              </label>

              <div className="grid gap-2 sm:grid-cols-2">
                {statusOptions.map((option) => {
                  const selected = statusValue === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setStatusValue(option.value)}
                      className={`rounded-xl border p-3 text-left transition ${
                        selected
                          ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/15"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-800">
                        {option.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {option.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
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
                  placeholder="e.g. 999"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Transaction / UTR ID
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Optional reference number"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Verification Remark
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note (e.g. UPI verified on PhonePe)"
                className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            {student.payment_verified_at && (
              <p className="text-[11px] text-slate-400">
                Last verified: {formatDate(student.payment_verified_at)}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t bg-slate-50 p-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border bg-white px-4 py-2.5 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <BadgeCheck size={16} />
              )}
              Save Payment Status
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ProfilePhotoModal({ student, onClose, onSave, saving }) {
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!student) return;
    setPhotoUrl(student.profile_photo || "");
    setPhotoFile(null);
    setPreviewUrl("");
    setUploading(false);
    setError("");
  }, [student]);

  useEffect(() => {
    if (!photoFile) {
      setPreviewUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(photoFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photoFile]);

  if (!student) return null;

  const activePreview = previewUrl || photoUrl;

  const handleUploadAndSave = async (event) => {
    event.preventDefault();
    setError("");

    try {
      let finalUrl = photoUrl.trim();

      if (photoFile) {
        setUploading(true);
        finalUrl = await uploadImageToServer(photoFile);
        setPhotoUrl(finalUrl);
        setPhotoFile(null);
        setUploading(false);
      }

      await onSave(finalUrl);
    } catch (err) {
      setUploading(false);
      setError(err.message || "Unable to update profile photo.");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 className="font-bold text-slate-900">
              Update Profile Photo
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {student.full_name}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleUploadAndSave}>
          <div className="space-y-4 p-5">
            {error && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="flex flex-col items-center gap-3">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-2 border-slate-200 bg-blue-50 text-2xl font-bold text-blue-700">
                {activePreview ? (
                  <img
                    src={activePreview}
                    alt={student.full_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  String(student.full_name || "ST")
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Camera size={14} className="text-blue-600" />
                  <span>{photoFile ? photoFile.name : "Choose Photo"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setPhotoFile(file);
                      setError("");
                    }}
                    className="hidden"
                  />
                </label>

                {(photoUrl || photoFile) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoFile(null);
                      setPhotoUrl("");
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-100"
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Or Paste Photo URL
              </label>
              <input
                type="url"
                value={photoUrl}
                onChange={(e) => {
                  setPhotoFile(null);
                  setPhotoUrl(e.target.value);
                }}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t bg-slate-50 p-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border bg-white px-4 py-2.5 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={uploading || saving}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {(uploading || saving) && (
                <Loader2 size={15} className="animate-spin" />
              )}
              {uploading ? "Uploading..." : saving ? "Saving..." : "Save Photo"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditStudentModal({
  student,
  onClose,
  onSave,
  saving
}) {
  const [form, setForm] = useState({});
  const [programs, setPrograms] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!student) return;

    setForm({
      full_name: student.full_name || "",
      email: student.email || "",
      phone: student.phone || "",
      enrollment_id: student.enrollment_id || "",
      roll_number: student.roll_number || "",
      enrollment_type: normalizeEnrollmentType(student.enrollment_type),
      college: student.college || "",
      college_logo: student.college_logo || "",
      profile_photo: student.profile_photo || "",
      department: student.department || "",
      program_id: student.program_id || "",
      batch_id: student.batch_id || "",
      status: student.status || "active",
      payment_status:
        student.payment_status && student.payment_status !== "unknown"
          ? student.payment_status
          : "pending"
    });

    setLogoFile(null);
    setUploadingLogo(false);
    setPhotoFile(null);
    setUploadingPhoto(false);
    setError("");
  }, [student]);

  useEffect(() => {
    if (!student) return;

    let cancelled = false;

    const loadOptions = async () => {
      setLoadingOptions(true);
      setError("");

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
        if (!cancelled) {
          setError(
            "Unable to load Programs and Batches. Please try again."
          );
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
  }, [student]);

  if (!student) return null;

  const change = (key, value) => {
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
      const uploadedUrl = await uploadImageToServer(logoFile);
      change("college_logo", uploadedUrl);
      setLogoFile(null);
    } catch (err) {
      setError(err.message || "Unable to upload logo.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleProfilePhotoUpload = async () => {
    if (!photoFile) {
      setError("Please select a profile photo first.");
      return;
    }

    setUploadingPhoto(true);
    setError("");

    try {
      const uploadedUrl = await uploadImageToServer(photoFile);
      change("profile_photo", uploadedUrl);
      setPhotoFile(null);
    } catch (err) {
      setError(err.message || "Unable to upload profile photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const selectedBatches = batches.filter(
    (batch) =>
      getBatchProgramId(batch) === String(form.program_id || "")
  );

  const fieldClass =
    "w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-50";

  const fields = [
    ["full_name", "Full Name", "text"],
    ["email", "Email", "email"],
    ["phone", "Phone", "tel"],
    ["enrollment_id", "Enrollment No.", "text"],
    ["roll_number", "Roll Number", "text"],
    ["college", "College / University", "text"],
    ["department", "Department / Course", "text"]
  ];

  const submit = async (event) => {
    event.preventDefault();
    setError("");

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

    if (
      getBatchProgramId(selectedBatch) !== String(form.program_id)
    ) {
      setError("Selected Batch does not belong to this Program.");
      return;
    }

    const payStatus = String(form.payment_status || "pending").toLowerCase();

    try {
      await onSave({
        ...form,
        enrollment_type: normalizeEnrollmentType(form.enrollment_type),
        program_id: form.program_id,
        batch_id: form.batch_id,
        internship_program: getItemName(selectedProgram),
        batch_name: getItemName(selectedBatch),
        payment_status: payStatus,
        payment_complete: ["paid", "free", "completed"].includes(payStatus)
      });
    } catch (err) {
      setError(err.message || "Unable to update student.");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">

        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 className="font-bold text-slate-900">
              Edit Student
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Update student information
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="max-h-[65vh] overflow-y-auto p-5">

            {error && (
              <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">

              {fields.map(([key, label, type]) => (
                <div key={key}>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                    {label}
                  </label>

                  <input
                    type={type}
                    value={form[key] || ""}
                    onChange={(event) =>
                      change(key, event.target.value)
                    }
                    className={fieldClass}
                  />
                </div>
              ))}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Enrollment Type
                </label>

                <select
                  value={form.enrollment_type || "regular"}
                  onChange={(event) =>
                    change("enrollment_type", event.target.value)
                  }
                  className={fieldClass}
                >
                  <option value="regular">Regular</option>
                  <option value="non-regular">Non-Regular</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Student Profile Photo
                </label>

                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="url"
                      value={form.profile_photo || ""}
                      onChange={(event) =>
                        change("profile_photo", event.target.value)
                      }
                      placeholder="Paste profile photo URL or upload below"
                      className={`${fieldClass} bg-white`}
                    />

                    {form.profile_photo && (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <img
                          src={form.profile_photo}
                          alt="Profile"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                      <Camera size={15} className="text-blue-600" />
                      <span>
                        {photoFile ? photoFile.name : "Select Profile Photo"}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(event) => {
                          const file = event.target.files?.[0] || null;
                          setPhotoFile(file);
                          setError("");
                        }}
                        className="hidden"
                      />
                    </label>

                    {photoFile && (
                      <button
                        type="button"
                        onClick={handleProfilePhotoUpload}
                        disabled={uploadingPhoto}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {uploadingPhoto ? (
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

                    {photoFile && !uploadingPhoto && (
                      <button
                        type="button"
                        onClick={() => setPhotoFile(null)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600"
                        title="Remove selected file"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  University / College Logo (PNG)
                </label>

                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="url"
                      value={form.college_logo || ""}
                      onChange={(event) =>
                        change("college_logo", event.target.value)
                      }
                      placeholder="Paste logo URL directly or upload PNG below"
                      className={`${fieldClass} bg-white`}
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
                        onChange={(event) => {
                          const file = event.target.files?.[0] || null;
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
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Internship Program
                </label>

                <select
                  value={form.program_id || ""}
                  disabled={loadingOptions}
                  onChange={(event) => {
                    const programId = event.target.value;

                    setForm((previous) => ({
                      ...previous,
                      program_id: programId,
                      batch_id: ""
                    }));
                  }}
                  className={fieldClass}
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
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Batch
                </label>

                <select
                  value={form.batch_id || ""}
                  disabled={!form.program_id || loadingOptions}
                  onChange={(event) =>
                    change("batch_id", event.target.value)
                  }
                  className={fieldClass}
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
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Account Status
                </label>

                <select
                  value={form.status || "active"}
                  onChange={(event) =>
                    change("status", event.target.value)
                  }
                  className={fieldClass}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Payment Status
                </label>

                <select
                  value={form.payment_status || "pending"}
                  onChange={(event) =>
                    change("payment_status", event.target.value)
                  }
                  className={fieldClass}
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

          <div className="flex justify-end gap-2 border-t bg-slate-50 p-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border bg-white px-4 py-2.5 text-sm font-medium"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || loadingOptions || uploadingLogo || uploadingPhoto}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving && (
                <Loader2 size={15} className="animate-spin" />
              )}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PasswordModal({
  student,
  onClose,
  onSave,
  saving
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setPassword("");
    setError("");
  }, [student]);

  if (!student) return null;

  const submit = async (event) => {
    event.preventDefault();

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    try {
      setError("");
      await onSave(password);
    } catch (err) {
      setError(err.message || "Password reset failed.");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">

        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-slate-900">
              Reset Password
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {student.full_name}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit}>
          <label className="mb-1.5 block text-xs font-semibold text-slate-600">
            New Password
          </label>

          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimum 8 characters"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
          />

          {error && (
            <p className="mt-2 text-xs text-red-600">
              {error}
            </p>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border px-4 py-2.5 text-sm font-medium"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Resetting..." : "Reset Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EmptySection({ title, description }) {
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
      <div className="rounded-2xl bg-slate-100 p-4">
        <FileText size={24} className="text-slate-400" />
      </div>

      <h3 className="mt-4 text-sm font-semibold text-slate-800">
        {title}
      </h3>

      <p className="mt-1 max-w-sm text-xs text-slate-500">
        {description}
      </p>
    </div>
  );
}

function DataTable({
  columns,
  rows,
  emptyTitle,
  emptyDescription
}) {
  if (!rows.length) {
    return (
      <EmptySection
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full min-w-[650px]">
        <thead>
          <tr className="border-b bg-slate-50">
            {columns.map((column) => (
              <th
                key={column.label}
                className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-400"
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row.id || row._id || index}
              className="border-b border-slate-50 hover:bg-slate-50/70"
            >
              {columns.map((column) => (
                <td
                  key={column.label}
                  className="px-4 py-4 text-sm text-slate-700"
                >
                  {column.render
                    ? column.render(row)
                    : row[column.key] || "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Overview({ student, sectionData, onVerifyPayment }) {
  const attendance = sectionData.attendance || {};
  const tasks = getArray(sectionData.tasks, ["tasks", "items"]);
  const projects = getArray(sectionData.projects, ["projects", "items"]);
  const learn = sectionData.learn || {};
  const logbook = getArray(sectionData.logbook, ["logbook", "entries"]);
  const certificates = getArray(sectionData.certificates, ["certificates", "items"]);

  const required = student.required_hours || 120;
  const completed = student.completed_hours || 0;

  const progress = required > 0
    ? Math.min(100, Math.round((completed / required) * 100))
    : 0;

  const verified = isPaymentVerified(student);

  return (
    <div className="space-y-5">

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Internship Hours"
          value={`${completed} / ${required}`}
          description="Hours completed"
          icon={Clock}
          color="bg-blue-50 text-blue-600"
        />

        <MetricCard
          label="Attendance"
          value={
            attendance.percentage != null
              ? `${attendance.percentage}%`
              : "—"
          }
          description="Attendance percentage"
          icon={CalendarDays}
          color="bg-emerald-50 text-emerald-600"
        />

        <MetricCard
          label="Tasks"
          value={tasks.length}
          description="Assigned tasks"
          icon={ClipboardList}
          color="bg-violet-50 text-violet-600"
        />

        <MetricCard
          label="Projects"
          value={projects.length}
          description="Assigned projects"
          icon={FolderKanban}
          color="bg-amber-50 text-amber-600"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">

        <div className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-slate-900">
                Internship Progress
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Overall completion
              </p>
            </div>

            <span className="text-xl font-bold text-blue-600">
              {progress}%
            </span>
          </div>

          <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mt-3 flex justify-between text-xs text-slate-500">
            <span>{completed} hours completed</span>
            <span>
              {Math.max(0, required - completed)} hours remaining
            </span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5">
            <InfoItem
              icon={CalendarDays}
              label="Internship Start"
              value={formatDate(student.internship_start)}
            />

            <InfoItem
              icon={CalendarDays}
              label="Internship End"
              value={formatDate(student.internship_end)}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold text-slate-900">
            Account Overview
          </h3>

          <div className="mt-4 space-y-4">
            <InfoItem
              icon={ShieldCheck}
              label="Account Status"
              value={<Status value={student.status} />}
            />

            <InfoItem
              icon={GraduationCap}
              label="Program"
              value={student.internship_program}
            />

            <InfoItem
              icon={Layers}
              label="Batch"
              value={student.batch}
            />

            <InfoItem
              icon={GraduationCap}
              label="Enrollment Type"
              value={formatEnrollmentType(student.enrollment_type)}
            />

            <InfoItem
              icon={CalendarDays}
              label="Joined"
              value={formatDate(student.created_at)}
            />

            <InfoItem
              icon={Wallet}
              label="Payment"
              value={
                <div className="flex flex-wrap items-center gap-2">
                  <Status value={student.payment_status} />
                  <button
                    type="button"
                    onClick={onVerifyPayment}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    {verified ? "Update" : "Verify Now"}
                  </button>
                </div>
              }
            />

            {student.payment_reference && (
              <p className="pl-11 text-[11px] text-slate-400">
                Ref: {student.payment_reference}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-4 font-semibold text-slate-900">
            Learning Progress
          </h3>

          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <BookOpen size={24} />
            </div>

            <div>
              <p className="text-2xl font-bold text-slate-900">
                {learn.progress ?? learn.completion_percentage ?? 0}%
              </p>

              <p className="text-xs text-slate-500">
                Learn program progress
              </p>
            </div>
          </div>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-violet-500"
              style={{
                width: `${Math.min(
                  100,
                  learn.progress ?? learn.completion_percentage ?? 0
                )}%`
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-4 font-semibold text-slate-900">
            Activity Summary
          </h3>

          <div className="grid grid-cols-2 gap-3">
            {[
              ["Logbook Entries", logbook.length],
              ["Certificates", certificates.length]
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-50 p-4">
                <p className="text-2xl font-bold text-slate-900">
                  {value}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AttendanceSection({ data }) {
  const rows = getArray(data, [
    "attendance",
    "records",
    "items",
    "history"
  ]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard
          label="Present Days"
          value={data?.present_days ?? data?.present ?? 0}
          icon={CheckCircle2}
          color="bg-emerald-50 text-emerald-600"
        />

        <MetricCard
          label="Absent Days"
          value={data?.absent_days ?? data?.absent ?? 0}
          icon={XCircle}
          color="bg-red-50 text-red-600"
        />

        <MetricCard
          label="Total Hours"
          value={data?.total_hours ?? data?.hours ?? 0}
          icon={Clock}
          color="bg-blue-50 text-blue-600"
        />
      </div>

      <DataTable
        rows={rows}
        emptyTitle="No attendance records"
        emptyDescription="Attendance records will appear here."
        columns={[
          {
            label: "Date",
            render: (row) =>
              formatDate(row.date || row.check_in_date)
          },
          {
            label: "Check In",
            render: (row) =>
              row.check_in || row.check_in_time || "—"
          },
          {
            label: "Check Out",
            render: (row) =>
              row.check_out || row.check_out_time || "—"
          },
          {
            label: "Hours",
            render: (row) =>
              row.hours ?? row.duration ?? "—"
          },
          {
            label: "Status",
            render: (row) => <Status value={row.status} />
          }
        ]}
      />
    </div>
  );
}

function TasksSection({ data }) {
  const rows = getArray(data, [
    "tasks",
    "items",
    "assignments"
  ]);

  return (
    <DataTable
      rows={rows}
      emptyTitle="No assigned tasks"
      emptyDescription="Tasks assigned to this student will appear here."
      columns={[
        {
          label: "Task",
          render: (row) => (
            <div>
              <p className="font-semibold text-slate-800">
                {row.title || row.task_name || "Untitled Task"}
              </p>

              <p className="mt-1 text-xs text-slate-400">
                {row.description || ""}
              </p>
            </div>
          )
        },
        {
          label: "Deadline",
          render: (row) =>
            formatDate(row.deadline || row.due_date)
        },
        {
          label: "Submitted",
          render: (row) =>
            formatDate(row.submitted_at)
        },
        {
          label: "Status",
          render: (row) => <Status value={row.status} />
        }
      ]}
    />
  );
}

function LearnSection({ data }) {
  const rows = getArray(data, [
    "learn",
    "programs",
    "courses",
    "items"
  ]);

  return (
    <DataTable
      rows={rows}
      emptyTitle="No learning programs assigned"
      emptyDescription="Assigned Learn programs and progress will appear here."
      columns={[
        {
          label: "Program",
          render: (row) => (
            <div>
              <p className="font-semibold text-slate-800">
                {row.title ||
                  row.program_name ||
                  row.name ||
                  "Learning Program"}
              </p>

              <p className="mt-1 text-xs text-slate-400">
                {row.modules_count ?? row.total_modules ?? "—"} modules
              </p>
            </div>
          )
        },
        {
          label: "Progress",
          render: (row) => {
            const progress =
              row.progress ??
              row.completion_percentage ??
              row.completed_percentage ??
              0;

            return (
              <div className="min-w-[120px]">
                <div className="mb-1 flex justify-between text-xs">
                  <span>{progress}%</span>
                </div>

                <div className="h-1.5 rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-violet-500"
                    style={{
                      width: `${Math.min(100, progress)}%`
                    }}
                  />
                </div>
              </div>
            );
          }
        },
        {
          label: "Completed",
          render: (row) =>
            `${row.completed_lessons ?? row.completed ?? 0} / ${row.total_lessons ?? row.total ?? 0}`
        },
        {
          label: "Status",
          render: (row) => <Status value={row.status} />
        }
      ]}
    />
  );
}

function ProjectsSection({ data }) {
  const rows = getArray(data, [
    "projects",
    "items",
    "assignments"
  ]);

  return (
    <DataTable
      rows={rows}
      emptyTitle="No projects assigned"
      emptyDescription="Projects assigned to this student will appear here."
      columns={[
        {
          label: "Project",
          render: (row) => (
            <div>
              <p className="font-semibold text-slate-800">
                {row.title || row.project_name || "Untitled Project"}
              </p>

              <p className="mt-1 text-xs text-slate-400">
                {row.technology || row.tech_stack || ""}
              </p>
            </div>
          )
        },
        {
          label: "Deadline",
          render: (row) =>
            formatDate(row.deadline || row.due_date)
        },
        {
          label: "Submitted",
          render: (row) =>
            formatDate(row.submitted_at)
        },
        {
          label: "Status",
          render: (row) => <Status value={row.status} />
        }
      ]}
    />
  );
}

function LogbookSection({ data }) {
  const rows = getArray(data, [
    "logbook",
    "entries",
    "items"
  ]);

  return (
    <DataTable
      rows={rows}
      emptyTitle="No logbook entries"
      emptyDescription="Student's submitted daily logbook entries will appear here."
      columns={[
        {
          label: "Date",
          render: (row) => formatDate(row.date)
        },
        {
          label: "Activity",
          render: (row) => (
            <div>
              <p className="font-semibold text-slate-800">
                {row.title || row.activity || "Daily Activity"}
              </p>

              <p className="mt-1 max-w-xs truncate text-xs text-slate-400">
                {row.description || row.work_done || ""}
              </p>
            </div>
          )
        },
        {
          label: "Hours",
          render: (row) =>
            row.hours ?? row.duration ?? "—"
        },
        {
          label: "Status",
          render: (row) => <Status value={row.status} />
        }
      ]}
    />
  );
}

function CertificatesSection({ data }) {
  const rows = getArray(data, [
    "certificates",
    "items"
  ]);

  return (
    <DataTable
      rows={rows}
      emptyTitle="No certificates"
      emptyDescription="Certificates issued to this student will appear here."
      columns={[
        {
          label: "Certificate",
          render: (row) => (
            <div>
              <p className="font-semibold text-slate-800">
                {row.certificate_name ||
                  row.program_name ||
                  row.title ||
                  "Internship Certificate"}
              </p>

              <p className="mt-1 text-xs text-slate-400">
                {row.certificate_number ||
                  row.certificate_id ||
                  ""}
              </p>
            </div>
          )
        },
        {
          label: "Issued",
          render: (row) =>
            formatDate(row.issued_at || row.issue_date)
        },
        {
          label: "Status",
          render: (row) =>
            <Status value={row.status || "issued"} />
        },
        {
          label: "Action",
          render: (row) =>
            row.download_url ? (
              <a
                href={row.download_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600"
              >
                <Download size={14} />
                Download
              </a>
            ) : (
              "—"
            )
        }
      ]}
    />
  );
}

export default function StudentDetails() {
  const { studentId } = useParams();
  const navigate = useNavigate();

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [activeTab, setActiveTab] = useState("overview");
  const [sectionData, setSectionData] = useState({});
  const [sectionLoading, setSectionLoading] = useState(false);
  const [sectionError, setSectionError] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);

  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoSaving, setPhotoSaving] = useState(false);

  const [toast, setToast] = useState("");

  const loadStudent = async () => {
    setLoading(true);
    setLoadError("");

    try {
      const response = await apiGet(
        `/admin/students/${studentId}`
      );

      const result = getObject(response);

      setStudent(normalizeStudent(result));
    } catch (error) {
      setLoadError(
        error.message || "Unable to load student details."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudent();
  }, [studentId]);

  const showToast = (message) => {
    setToast(message);

    setTimeout(() => {
      setToast("");
    }, 3500);
  };

  const loadSection = async (tab, force = false) => {
    if (tab === "overview") return;
    if (!force && sectionData[tab]) return;

    const endpoints = {
      attendance: `/admin/students/${studentId}/attendance`,
      tasks: `/admin/students/${studentId}/tasks`,
      learn: `/admin/students/${studentId}/learn`,
      projects: `/admin/students/${studentId}/projects`,
      logbook: `/admin/students/${studentId}/logbook`,
      certificates: `/admin/students/${studentId}/certificates`
    };

    if (!endpoints[tab]) return;

    setSectionLoading(true);
    setSectionError("");

    try {
      const response = await apiGet(endpoints[tab]);

      setSectionData((previous) => ({
        ...previous,
        [tab]: response?.data ?? response
      }));
    } catch (error) {
      setSectionError(
        error.message || `Unable to load ${tab}.`
      );
    } finally {
      setSectionLoading(false);
    }
  };

  useEffect(() => {
    loadSection(activeTab);
  }, [activeTab, studentId]);

  const handleEditSave = async (form) => {
    setEditSaving(true);

    try {
      const payload = {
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
        profile_photo: form.profile_photo,
        profile_image: form.profile_photo,
        photo_url: form.profile_photo,
        avatar: form.profile_photo,
        department: form.department,
        course: form.department,
        program_id: form.program_id,
        batch_id: form.batch_id,
        internship_program: form.internship_program,
        domain: form.internship_program,
        batch_name: form.batch_name,
        batch: form.batch_name,
        status: form.status,
        payment_status: form.payment_status,
        payment_complete: form.payment_complete
      };

      await apiPut(
        `/admin/students/${studentId}`,
        payload
      );

      setEditOpen(false);

      await loadStudent();

      showToast("Student profile updated.");
    } finally {
      setEditSaving(false);
    }
  };

  const handlePaymentSave = async (paymentPayload) => {
    setPaymentSaving(true);

    try {
      await apiPut(`/admin/students/${studentId}`, paymentPayload);
      setPaymentOpen(false);
      await loadStudent();
      showToast("Payment status updated successfully.");
    } finally {
      setPaymentSaving(false);
    }
  };

  const handlePhotoSave = async (photoUrl) => {
    setPhotoSaving(true);

    try {
      await apiPut(`/admin/students/${studentId}`, {
        profile_photo: photoUrl,
        profile_image: photoUrl,
        photo_url: photoUrl,
        avatar: photoUrl,
        photo: photoUrl
      });
      setPhotoOpen(false);
      await loadStudent();
      showToast(photoUrl ? "Profile photo updated." : "Profile photo removed.");
    } finally {
      setPhotoSaving(false);
    }
  };

  const handlePasswordReset = async (password) => {
    setPasswordSaving(true);

    try {
      await apiPost(
        `/admin/students/${studentId}/reset-password`,
        {
          new_password: password
        }
      );

      setPasswordOpen(false);

      showToast("Student password reset successfully.");
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleRefresh = async () => {
    await loadStudent();

    if (activeTab !== "overview") {
      await loadSection(activeTab, true);
    }
  };

  const quickActions = [
    {
      label: "Assign Task",
      icon: ClipboardList,
      route: "/admin/tasks"
    },
    {
      label: "Assign Project",
      icon: FolderKanban,
      route: "/admin/projects"
    },
    {
      label: "Assign Learn",
      icon: BookOpen,
      route: "/admin/learn"
    }
  ];

  if (loading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
        <Loader2
          size={28}
          className="animate-spin text-blue-600"
        />

        <p className="text-sm text-slate-500">
          Loading student profile...
        </p>
      </div>
    );
  }

  if (loadError || !student) {
    return (
      <div className="rounded-2xl border border-red-100 bg-white p-8 text-center">
        <AlertCircle
          className="mx-auto text-red-500"
          size={30}
        />

        <h2 className="mt-3 font-semibold text-slate-900">
          Unable to load student
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          {loadError || "Student record not found."}
        </p>

        <div className="mt-5 flex justify-center gap-2">
          <button
            onClick={() => navigate("/admin/students")}
            className="rounded-xl border px-4 py-2 text-sm font-medium"
          >
            Back to Students
          </button>

          <button
            onClick={loadStudent}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const paidVerified = isPaymentVerified(student);

  return (
    <div className="space-y-5">

      {toast && (
        <div className="fixed right-4 top-20 z-[120] flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">
          <CheckCircle2
            size={17}
            className="text-emerald-400"
          />
          {toast}
        </div>
      )}

      <button
        onClick={() => navigate("/admin/students")}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft size={17} />
        Back to Students
      </button>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="h-24 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 sm:h-32" />

        <div className="px-4 pb-5 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">

            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
              <div className="relative -mt-10 w-fit shrink-0 sm:-mt-12">
                <div className="rounded-2xl border-4 border-white bg-white shadow-sm">
                  <Avatar student={student} size="lg" />
                </div>

                <button
                  type="button"
                  onClick={() => setPhotoOpen(true)}
                  title="Change Profile Photo"
                  className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-white shadow hover:bg-blue-700"
                >
                  <Camera size={13} />
                </button>
              </div>

              <div className="min-w-0 pt-1 sm:pt-3">
                <h1 className="text-lg font-bold text-slate-900 sm:text-2xl">
                  {student.full_name}
                </h1>

                <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm">
                  {student.email}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Status value={student.status} />

                  <Status
                    value={
                      paidVerified
                        ? `Payment: ${student.payment_status}`
                        : `Payment: ${student.payment_status || "Pending"}`
                    }
                  />

                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                    {formatEnrollmentType(student.enrollment_type)}
                  </span>

                  {student.enrollment_id && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                      Enroll: {student.enrollment_id}
                    </span>
                  )}

                  {student.roll_number && (
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                      Roll: {student.roll_number}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 sm:pt-3">
              <button
                onClick={() => setPaymentOpen(true)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  paidVerified
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                }`}
              >
                <BadgeCheck size={15} />
                {paidVerified ? "Payment Verified" : "Verify Payment"}
              </button>

              <button
                onClick={() => setPasswordOpen(true)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <KeyRound size={15} />
                Reset Password
              </button>

              <button
                onClick={() => setEditOpen(true)}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Edit size={15} />
                Edit Profile
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 xl:grid-cols-4">
            <InfoItem
              icon={Phone}
              label="Phone"
              value={student.phone}
            />

            <InfoItem
              icon={GraduationCap}
              label="Program"
              value={student.internship_program}
            />

            <InfoItem
              icon={Layers}
              label="Batch"
              value={student.batch}
            />

            <InfoItem
              icon={Building2}
              label="College"
              value={
                <div className="flex items-center gap-2">
                  {student.college_logo && (
                    <img
                      src={student.college_logo}
                      alt={student.college || "College Logo"}
                      className="h-6 w-6 shrink-0 rounded object-contain"
                    />
                  )}
                  <span>{student.college || "—"}</span>
                </div>
              }
            />
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {quickActions.map((action) => {
          const Icon = action.icon;

          return (
            <button
              key={action.label}
              onClick={() =>
                navigate(`${action.route}?studentId=${studentId}`)
              }
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-blue-200 hover:bg-blue-50/40"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                  <Icon size={18} />
                </div>

                <span className="text-sm font-semibold text-slate-700">
                  {action.label}
                </span>
              </div>

              <ChevronRight
                size={17}
                className="text-slate-400"
              />
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

        <div className="border-b border-slate-200">
          <div className="flex gap-1 overflow-x-auto px-2 pt-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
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
                  <Icon size={15} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 sm:p-5">

          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">
              {TABS.find((tab) => tab.id === activeTab)?.label}
            </h2>

            <button
              onClick={handleRefresh}
              className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw size={15} />
            </button>
          </div>

          {sectionLoading ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3">
              <Loader2
                size={25}
                className="animate-spin text-blue-600"
              />

              <p className="text-xs text-slate-500">
                Loading data...
              </p>
            </div>
          ) : sectionError ? (
            <div className="rounded-xl border border-red-100 bg-red-50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
                <AlertCircle size={17} />
                Unable to load data
              </div>

              <p className="mt-1 text-xs text-red-600">
                {sectionError}
              </p>

              <button
                onClick={() => loadSection(activeTab, true)}
                className="mt-3 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {activeTab === "overview" && (
                <Overview
                  student={student}
                  sectionData={sectionData}
                  onVerifyPayment={() => setPaymentOpen(true)}
                />
              )}

              {activeTab === "attendance" && (
                <AttendanceSection
                  data={sectionData.attendance || {}}
                />
              )}

              {activeTab === "tasks" && (
                <TasksSection
                  data={sectionData.tasks || []}
                />
              )}

              {activeTab === "learn" && (
                <LearnSection
                  data={sectionData.learn || []}
                />
              )}

              {activeTab === "projects" && (
                <ProjectsSection
                  data={sectionData.projects || []}
                />
              )}

              {activeTab === "logbook" && (
                <LogbookSection
                  data={sectionData.logbook || []}
                />
              )}

              {activeTab === "certificates" && (
                <CertificatesSection
                  data={sectionData.certificates || []}
                />
              )}
            </>
          )}
        </div>
      </div>

      <PaymentVerifyModal
        student={paymentOpen ? student : null}
        onClose={() => setPaymentOpen(false)}
        onSave={handlePaymentSave}
        saving={paymentSaving}
      />

      <ProfilePhotoModal
        student={photoOpen ? student : null}
        onClose={() => setPhotoOpen(false)}
        onSave={handlePhotoSave}
        saving={photoSaving}
      />

      <EditStudentModal
        student={editOpen ? student : null}
        onClose={() => setEditOpen(false)}
        onSave={handleEditSave}
        saving={editSaving}
      />

      <PasswordModal
        student={passwordOpen ? student : null}
        onClose={() => setPasswordOpen(false)}
        onSave={handlePasswordReset}
        saving={passwordSaving}
      />

    </div>
  );
}
