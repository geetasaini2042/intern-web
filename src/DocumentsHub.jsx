import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileDown,
  Award,
  CalendarDays,
  BookOpen,
  FileSignature,
  BadgeCheck,
  HeartHandshake,
  Building2,
  Layers,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Lock,
  X,
  ArrowRight
} from "lucide-react";
import { API_BASE } from "./lib/api";

const ICON_MAP = {
  certificate: Award,
  mentor_verification: BadgeCheck,
  student_declaration: FileSignature,
  acknowledgement: HeartHandshake,
  company_profile: Building2,
  attendance_logbook: CalendarDays,
  report_book: BookOpen
};

const COLOR_MAP = {
  certificate: "bg-amber-50 text-amber-600",
  mentor_verification: "bg-emerald-50 text-emerald-600",
  student_declaration: "bg-blue-50 text-blue-600",
  acknowledgement: "bg-pink-50 text-pink-600",
  company_profile: "bg-slate-100 text-slate-700",
  attendance_logbook: "bg-indigo-50 text-indigo-600",
  report_book: "bg-violet-50 text-violet-600"
};

function getToken() {
  return (
    localStorage.getItem("intern_token") ||
    localStorage.getItem("access_token") ||
    ""
  );
}

async function downloadPdfSmooth(endpoint, filename) {
  const token = getToken();
  const url = `${API_BASE}${endpoint}`;

  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || errData.message || "PDF download failed.");
  }

  const blob = await response.blob();

  const hasAndroidBridge = Boolean(
    window.AndroidBlob?.getBase64FromBlobData ||
    window.Android?.saveBase64File ||
    window.Android?.downloadBase64
  );

  if (hasAndroidBridge) {
    await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        try {
          const dataUrl = String(reader.result || "");
          const base64Only = dataUrl.split(",")[1] || "";

          if (window.AndroidBlob?.getBase64FromBlobData) {
            window.AndroidBlob.getBase64FromBlobData(dataUrl, "application/pdf");
          } else if (window.Android?.saveBase64File) {
            window.Android.saveBase64File(base64Only, filename, "application/pdf");
          } else if (window.Android?.downloadBase64) {
            window.Android.downloadBase64(dataUrl, filename);
          }
          resolve();
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = () => reject(new Error("Unable to read PDF file."));
      reader.readAsDataURL(blob);
    });
    return;
  }

  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(blobUrl), 2000);
}

export default function DocumentsHub() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const fetchStatus = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/intern/documents/status`, {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(result.detail || result.message || "Unable to load documents.");
      }

      setData(result);
    } catch (err) {
      setError(err.message || "Unable to load documents.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleDownload = async (key, endpoint, filename, title) => {
    setDownloadingKey(key);
    setError("");
    try {
      await downloadPdfSmooth(endpoint, filename);
      showToast(`${title} downloaded successfully.`);
    } catch (err) {
      setError(err.message || `Failed to download ${title}.`);
    } finally {
      setDownloadingKey("");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-4">
        <Loader2 size={28} className="animate-spin text-blue-600" />
        <p className="text-sm text-slate-500">Preparing your documents...</p>
      </div>
    );
  }

  const documents = Array.isArray(data?.documents) ? data.documents : [];
  const allInOne = data?.all_in_one || {};

  return (
    <div className="min-h-screen bg-slate-50 pb-14 text-slate-800">
      <div className="mx-auto max-w-6xl space-y-5 px-3.5 py-5 sm:px-6 sm:py-7">
        {toast && (
          <div className="fixed right-4 top-20 z-[120] flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl sm:text-sm">
            <CheckCircle2 size={16} className="text-emerald-400" />
            {toast}
          </div>
        )}

        <div className="flex items-start justify-between gap-3 sm:items-center">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              My Internship Documents
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Download all official PDFs individually or merged in one single file.
            </p>
          </div>

          <button
            onClick={() => fetchStatus(true)}
            disabled={refreshing}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 sm:text-sm">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <div className="flex-1">{error}</div>
            <button onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}

        {data && (
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 p-5 text-white shadow-lg sm:p-6">
            <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-blue-500/20 blur-3xl" />

            <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-blue-200">
                  <Layers size={13} />
                  All-in-One Merged Portfolio
                </div>

                <h2 className="text-lg font-bold tracking-tight sm:text-2xl">
                  Download Complete Internship File
                </h2>

                <p className="max-w-2xl text-xs leading-5 text-slate-300 sm:text-sm">
                  Combines {allInOne.included_count || 6} ready documents (
                  {allInOne.includes_certificate
                    ? "Certificate, Mentor Verification, Declaration, Acknowledgement, Company Profile, Attendance & Logbook, and Report Book"
                    : "Mentor Verification, Declaration, Acknowledgement, Company Profile, Attendance & Logbook, and Report Book"}
                  ) into a single college-ready PDF.
                </p>

                {!data.certificate_eligible && (
                  <div className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-amber-500/15 px-3 py-2 text-[11px] text-amber-200">
                    <Lock size={13} className="shrink-0" />
                    <span>
                      Certificate is currently locked and will auto-include once requirements are completed.
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate("/dash/certificates")}
                      className="inline-flex items-center gap-1 font-bold text-white underline"
                    >
                      Check criteria
                      <ArrowRight size={12} />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={downloadingKey !== ""}
                onClick={() =>
                  handleDownload(
                    "all_in_one",
                    allInOne.endpoint || "/intern/documents/all-in-one/download",
                    allInOne.filename || "Complete_Internship_File.pdf",
                    "All-in-One PDF"
                  )
                }
                className="flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-blue-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition hover:bg-blue-400 active:scale-[0.98] disabled:opacity-60"
              >
                {downloadingKey === "all_in_one" ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Merging PDFs...
                  </>
                ) : (
                  <>
                    <FileDown size={18} />
                    Download All-in-One PDF
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              Individual Documents ({documents.length})
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {data?.ready_documents || 0} / {data?.total_documents || 0} Ready
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {documents.map((doc) => {
              const Icon = ICON_MAP[doc.key] || FileDown;
              const iconColor = COLOR_MAP[doc.key] || "bg-blue-50 text-blue-600";
              const isBusy = downloadingKey === doc.key;

              return (
                <div
                  key={doc.key}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconColor}`}>
                        <Icon size={20} />
                      </div>

                      {doc.available ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 size={11} />
                          Ready
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                          <Lock size={11} />
                          Locked
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-sm font-bold text-slate-900">
                      {doc.title}
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {doc.description}
                    </p>

                    {!doc.available && doc.locked_reason && (
                      <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                        {doc.locked_reason}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!doc.available || downloadingKey !== ""}
                    onClick={() =>
                      handleDownload(doc.key, doc.endpoint, doc.filename, doc.title)
                    }
                    className={`mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition active:scale-[0.98] ${
                      doc.available
                        ? "bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60"
                        : "cursor-not-allowed bg-slate-100 text-slate-400"
                    }`}
                  >
                    {isBusy ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Generating...
                      </>
                    ) : doc.available ? (
                      <>
                        <FileDown size={14} />
                        Download PDF
                      </>
                    ) : (
                      <>
                        <Lock size={14} />
                        Locked
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
