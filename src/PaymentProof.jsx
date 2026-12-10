import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Upload,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Image as ImageIcon,
  X,
  Send
} from "lucide-react";
import { API_BASE } from "./lib/api";

function getToken() {
  return (
    localStorage.getItem("intern_token") ||
    localStorage.getItem("access_token") ||
    ""
  );
}

export default function PaymentProof() {
  const navigate = useNavigate();

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [utr, setUtr] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [file]);

  const uploadScreenshot = async (selectedFile) => {
    const formData = new FormData();
    formData.append("image", selectedFile);

    const token = getToken();
    const res = await fetch(`${API_BASE}/files/upload-hdimage`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || data.message || "Screenshot upload failed.");
    }

    const uploadedUrl =
      data.public_url ||
      data.url ||
      data.data?.public_url ||
      data.data?.url ||
      "";

    if (!uploadedUrl) {
      throw new Error("Server did not return uploaded image URL.");
    }

    return uploadedUrl;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!file) {
      setError("Please select your payment screenshot image.");
      return;
    }

    if (!utr.trim() || utr.trim().length < 6) {
      setError("Please enter a valid UTR / Transaction ID.");
      return;
    }

    setSubmitting(true);

    try {
      const screenshotUrl = await uploadScreenshot(file);
      const token = getToken();

      const res = await fetch(`${API_BASE}/intern/payment/submit-proof`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          screenshot_url: screenshotUrl,
          utr_number: utr.trim(),
          amount: amount ? Number(amount) : null,
          note: note.trim()
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || data.message || "Unable to submit payment proof.");
      }

      setSubmitted(true);
    } catch (err) {
      setError(err.message || "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 size={30} />
          </div>

          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Screenshot Submitted
          </h1>

          <p className="mt-2 text-xs leading-5 text-slate-500">
            Thank you! Your payment screenshot (UTR: <span className="font-mono font-semibold text-slate-700">{utr}</span>) has been sent for verification. Once approved by admin, your payment status will update automatically.
          </p>

          <div className="mt-6 flex flex-col gap-2">
            <button
              onClick={() => navigate("/dash/payment")}
              className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Back to Payment Status
            </button>

            <button
              onClick={() => navigate("/dash")}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-3.5 py-5 sm:px-6 sm:py-8">
      <button
        onClick={() => navigate("/dash/payment")}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 sm:text-sm"
      >
        <ArrowLeft size={16} />
        Back to Payment
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
          Submit Payment Screenshot
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Upload your UPI / Bank payment screenshot and UTR number for manual verification.
        </p>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Payment Screenshot *
            </label>

            {previewUrl ? (
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={previewUrl}
                  alt="Payment Screenshot Preview"
                  className="mx-auto max-h-60 rounded-xl object-contain"
                />
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/70 text-white hover:bg-slate-900"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center transition hover:border-blue-400 hover:bg-blue-50/30">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                  <ImageIcon size={22} />
                </div>
                <p className="mt-2.5 text-xs font-semibold text-slate-700">
                  Tap to select screenshot
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  PNG, JPG, or WEBP
                </p>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const selected = e.target.files?.[0] || null;
                    setFile(selected);
                    setError("");
                  }}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              UTR / Transaction ID *
            </label>
            <input
              type="text"
              required
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              placeholder="e.g. 423198765432"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Amount Paid (INR)
            </label>
            <input
              type="number"
              min="1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 499"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Note (Optional)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Any additional detail..."
              className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Uploading & Submitting...
              </>
            ) : (
              <>
                <Send size={16} />
                Submit for Verification
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
