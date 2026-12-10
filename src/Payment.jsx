import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  QrCode,
  ExternalLink,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Upload,
  Award,
  ArrowRight,
  Clock,
  Wallet
} from "lucide-react";
import { API_BASE } from "./lib/api";

function getToken() {
  return (
    localStorage.getItem("intern_token") ||
    localStorage.getItem("access_token") ||
    ""
  );
}

function formatDate(value) {
  if (!value) return "Just now";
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

export default function Payment() {
  const navigate = useNavigate();

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("qr");
  const [copied, setCopied] = useState(false);

  const pollingRef = useRef(null);
  const isMountedRef = useRef(true);

  const loadPaymentInfo = async () => {
    setLoading(true);
    setError("");
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/intern/payment/info`, {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || data.message || "Unable to load payment details.");
      }

      if (isMountedRef.current) {
        setInfo(data);
        if (!data.qr_image_url && !data.upi_uri && data.payment_link) {
          setActiveTab("link");
        }
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err.message || "Unable to load payment details.");
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  const pollStatus = async (manual = false) => {
    if (!manual && document.visibilityState !== "visible") return;
    if (manual) setChecking(true);

    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/intern/payment/status`, {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      if (!res.ok) return;
      const statusData = await res.json();

      if (isMountedRef.current) {
        setInfo(prev => (prev ? { ...prev, ...statusData } : statusData));
        if (statusData.payment_complete && pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
      }
    } catch {
      return;
    } finally {
      if (manual && isMountedRef.current) {
        setChecking(false);
      }
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    loadPaymentInfo();

    return () => {
      isMountedRef.current = false;
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!info || info.payment_complete) {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      return;
    }

    pollingRef.current = setInterval(() => {
      pollStatus(false);
    }, 5000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        pollStatus(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [info?.payment_complete]);

  const copyUpiId = async () => {
    if (!info?.upi_id) return;
    try {
      await navigator.clipboard.writeText(info.upi_id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-4">
        <Loader2 size={28} className="animate-spin text-blue-600" />
        <p className="text-sm text-slate-500">Loading payment details...</p>
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="mx-auto max-w-md p-4 pt-10">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center">
          <AlertCircle size={28} className="mx-auto text-red-600" />
          <p className="mt-2 text-sm font-semibold text-red-900">
            Unable to load payment page
          </p>
          <p className="mt-1 text-xs text-red-700">{error}</p>
          <button
            onClick={loadPaymentInfo}
            className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (info.payment_complete) {
    return (
      <div className="mx-auto max-w-lg px-4 py-8 sm:py-12">
        <div className="overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-sm">
          <div className="bg-gradient-to-br from-emerald-500 to-teal-600 px-6 py-8 text-center text-white">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
              <CheckCircle2 size={36} className="text-white" />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight">
              Payment Complete
            </h1>
            <p className="mt-1 text-sm text-emerald-50">
              Your internship fee has been successfully verified.
            </p>
          </div>

          <div className="space-y-3 p-5 sm:p-6">
            <div className="rounded-2xl bg-slate-50 p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Program</span>
                <span className="font-semibold text-slate-900 text-right">
                  {info.program_name}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-bold text-emerald-700">
                  ₹{info.payment_amount || info.amount}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  Verified
                </span>
              </div>

              {info.payment_reference && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Reference / UTR</span>
                  <span className="font-mono text-xs font-semibold text-slate-800">
                    {info.payment_reference}
                  </span>
                </div>
              )}

              {info.payment_verified_at && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Verified On</span>
                  <span className="text-xs font-medium text-slate-700">
                    {formatDate(info.payment_verified_at)}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
              <button
                onClick={() => navigate("/dash/certificates")}
                className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Award size={17} />
                My Certificates
              </button>

              <button
                onClick={() => navigate("/dash")}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Dashboard
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const qrSrc =
    info.qr_image_url ||
    `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
      info.upi_uri || ""
    )}`;

  return (
    <div className="mx-auto max-w-xl space-y-4 px-3.5 py-5 sm:px-6 sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Internship Fee Payment
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            {info.program_name}
          </p>
        </div>

        <button
          onClick={() => pollStatus(true)}
          disabled={checking}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw size={14} className={checking ? "animate-spin" : ""} />
          Check Status
        </button>
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-slate-900 p-4 text-white sm:p-5">
        <div>
          <p className="text-xs text-slate-400">Payable Amount</p>
          <p className="mt-1 text-3xl font-bold tracking-tight">
            ₹{info.amount}
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          Auto-checking every 5s
        </div>
      </div>

      {info.proof_status === "under_review" && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <Clock size={17} className="mt-0.5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Payment Proof Under Review</p>
            <p className="mt-0.5 text-amber-800">
              Your screenshot (Ref: {info.payment_reference || "Submitted"}) is being verified by admin. This page will update automatically once approved.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("qr")}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition sm:text-sm ${
            activeTab === "qr"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <QrCode size={16} />
          Scan QR Code
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("link")}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition sm:text-sm ${
            activeTab === "link"
              ? "bg-blue-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Wallet size={16} />
          Payment Link
        </button>
      </div>

      {activeTab === "qr" ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
          <p className="text-sm font-semibold text-slate-900">
            Scan with any UPI App
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            PhonePe, Google Pay, Paytm, BHIM
          </p>

          <div className="mx-auto mt-4 flex h-56 w-56 items-center justify-center overflow-hidden rounded-2xl border-2 border-slate-100 bg-white p-2 shadow-inner">
            <img
              src={qrSrc}
              alt="UPI Payment QR Code"
              className="h-full w-full object-contain"
            />
          </div>

          {info.upi_id && (
            <div className="mx-auto mt-4 flex max-w-xs items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="truncate font-mono text-xs font-semibold text-slate-700">
                {info.upi_id}
              </span>
              <button
                type="button"
                onClick={copyUpiId}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-600 shadow-sm hover:bg-blue-50"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          )}

          {info.upi_uri && (
            <a
              href={info.upi_uri}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 sm:hidden"
            >
              <ExternalLink size={16} />
              Pay via UPI App
            </a>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-500">
              Already paid via QR or facing any auto-verification issue?
            </p>
            <button
              type="button"
              onClick={() => navigate("/dash/payment-comp")}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100 sm:text-sm"
            >
              <Upload size={16} />
              Payment Complete? Submit Screenshot
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <ShieldCheck size={24} />
          </div>

          <h2 className="mt-3 text-base font-bold text-slate-900">
            Pay via Official Payment Link
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            You will be redirected to our secure payment gateway to complete ₹{info.amount} payment using UPI, Card, or Net Banking.
          </p>

          {info.payment_link ? (
            <a
              href={info.payment_link}
              target="_blank"
              rel="noreferrer"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              <ExternalLink size={17} />
              Proceed to Pay ₹{info.amount}
            </a>
          ) : (
            <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
              Direct payment link is not configured right now. Please use the Scan QR Code option.
            </div>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => navigate("/dash/payment-comp")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
            >
              <Upload size={14} />
              Paid already? Submit payment screenshot
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
