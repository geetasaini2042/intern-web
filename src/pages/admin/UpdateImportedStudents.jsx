import React, { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost } from "../../lib/api";
import {
  Search,
  RefreshCw,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Users,
  X,
  CheckSquare,
  Square,
  Database,
  ArrowRight,
  Clock,
} from "lucide-react";

const normalizeList = (res, key) => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.[key])) return res[key];
  if (Array.isArray(res?.items)) return res.items;
  if (Array.isArray(res?.results)) return res.results;
  return [];
};

export default function UpdateImportedStudents() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [search, setSearch] = useState("");
  const [onlyMissingRoll, setOnlyMissingRoll] = useState(false);
  const [onlyWithLegacy, setOnlyWithLegacy] = useState(true);

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkModal, setBulkModal] = useState(false);
  const [singleStudent, setSingleStudent] = useState(null);
  const [overwriteEmail, setOverwriteEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadImported = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError("");

    try {
      const res = await apiGet("/admin/update-imported");
      setStudents(normalizeList(res, "students"));
      setSelectedIds([]);
    } catch (err) {
      setError(err?.message || "Failed to load imported students.");
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => {
    loadImported();
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3500);
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    return students.filter((s) => {
      if (onlyWithLegacy && !s.has_legacy_record) return false;
      if (onlyMissingRoll && s.current_roll_number) return false;
      if (!q) return true;

      return [
        s.full_name,
        s.registration_number,
        s.current_roll_number,
        s.legacy_roll_number,
        s.email,
        s.batch,
        s.internship_program,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [students, search, onlyMissingRoll, onlyWithLegacy]);

  const selectableFiltered = filtered.filter((s) => s.has_legacy_record);
  const visibleSelectableIds = selectableFiltered.map((s) => s.intern_id);

  const allVisibleSelected =
    visibleSelectableIds.length > 0 &&
    visibleSelectableIds.every((id) => selectedIds.includes(id));

  const selectedStudents = students.filter((s) =>
    selectedIds.includes(s.intern_id)
  );

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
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

  const openSingleModal = (student) => {
    setSingleStudent(student);
    setBulkModal(false);
    setOverwriteEmail(false);
    setError("");
  };

  const openBulkModal = () => {
    setSingleStudent(null);
    setBulkModal(true);
    setOverwriteEmail(false);
    setError("");
  };

  const closeModal = () => {
    if (submitting) return;
    setSingleStudent(null);
    setBulkModal(false);
    setOverwriteEmail(false);
  };

  const handleSingleUpdate = async (e) => {
    e.preventDefault();
    if (!singleStudent || submitting) return;

    setSubmitting(true);
    setError("");

    try {
      const res = await apiPost("/admin/update-imported/single", {
        intern_id: singleStudent.intern_id,
        overwrite_email: overwriteEmail,
      });

      setSingleStudent(null);
      setOverwriteEmail(false);
      showToast(
        res?.message || `${singleStudent.full_name} updated successfully.`
      );
      await loadImported(false);
    } catch (err) {
      setError(err?.message || "Update failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkUpdate = async (e) => {
    e.preventDefault();
    if (!selectedIds.length || submitting) return;

    setSubmitting(true);
    setError("");

    try {
      const res = await apiPost("/admin/update-imported/bulk", {
        intern_ids: selectedIds,
        overwrite_email: overwriteEmail,
      });

      setBulkModal(false);
      setOverwriteEmail(false);
      setSelectedIds([]);
      showToast(
        res?.message || `Updated ${selectedIds.length} students successfully.`
      );
      await loadImported(false);
    } catch (err) {
      setError(err?.message || "Bulk update failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const legacyMatchedCount = students.filter((s) => s.has_legacy_record).length;
  const missingRollCount = students.filter(
    (s) => s.has_legacy_record && !s.current_roll_number
  ).length;
  const syncedCount = students.filter((s) => s.synced_from_legacy_at).length;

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
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Sync Imported Students
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Update already imported students with all fields and roll numbers
            from the old database.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {selectedIds.length > 0 && (
            <button
              onClick={openBulkModal}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Database size={16} />
              Update Selected ({selectedIds.length})
            </button>
          )}

          <button
            onClick={() => loadImported(true)}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {error && !bulkModal && !singleStudent && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Users size={15} />
            Matched with Old DB
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {legacyMatchedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <AlertCircle size={15} />
            Missing Roll Number
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {missingRollCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <CheckCircle2 size={15} />
            Already Synced
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {syncedCount}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, reg no, roll no, email, batch..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={onlyMissingRoll}
                onChange={(e) => {
                  setOnlyMissingRoll(e.target.checked);
                  setSelectedIds([]);
                }}
                className="h-4 w-4 rounded accent-blue-600"
              />
              Missing roll no
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={onlyWithLegacy}
                onChange={(e) => {
                  setOnlyWithLegacy(e.target.checked);
                  setSelectedIds([]);
                }}
                className="h-4 w-4 rounded accent-blue-600"
              />
              Only matched in old DB
            </label>
          </div>
        </div>

        {!loading && filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
            <button
              onClick={toggleSelectAll}
              disabled={!visibleSelectableIds.length}
              className="flex items-center gap-2 text-xs font-semibold text-blue-700 disabled:text-slate-400"
            >
              {allVisibleSelected ? (
                <CheckSquare size={16} />
              ) : (
                <Square size={16} />
              )}
              {allVisibleSelected ? "Deselect visible" : "Select all visible"}
            </button>

            <span className="text-xs text-slate-500">
              {selectedIds.length} selected
            </span>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Loader2 size={26} className="animate-spin text-blue-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Users size={26} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              No students found
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Try changing your search or filter.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((student) => {
              const checked = selectedIds.includes(student.intern_id);

              return (
                <div
                  key={student.intern_id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    {student.has_legacy_record && (
                      <button
                        onClick={() => toggleSelect(student.intern_id)}
                        className="mt-1 text-slate-400 hover:text-blue-600"
                        aria-label={
                          checked ? "Deselect student" : "Select student"
                        }
                      >
                        {checked ? (
                          <CheckSquare size={18} className="text-blue-600" />
                        ) : (
                          <Square size={18} />
                        )}
                      </button>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {student.full_name || "Unnamed Student"}
                        </p>

                        {student.registration_number && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {student.registration_number}
                          </span>
                        )}

                        {student.synced_from_legacy_at && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            <Clock size={11} />
                            Synced
                          </span>
                        )}
                      </div>

                      <p className="mt-0.5 break-all text-xs text-slate-500">
                        {student.email || "No email"}
                        {student.batch ? ` · ${student.batch}` : ""}
                        {student.internship_program
                          ? ` · ${student.internship_program}`
                          : ""}
                      </p>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-500">
                          Current Roll:{" "}
                          <strong className="text-slate-700">
                            {student.current_roll_number || "Missing"}
                          </strong>
                        </span>

                        {student.has_legacy_record && (
                          <>
                            <ArrowRight size={12} className="text-slate-400" />
                            <span className="text-blue-700">
                              Old DB Roll:{" "}
                              <strong>
                                {student.legacy_roll_number || "Empty"}
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pl-7 sm:pl-0">
                    {!student.has_legacy_record ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
                        No Old Record
                      </span>
                    ) : (
                      <button
                        onClick={() => openSingleModal(student)}
                        className="flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <Database size={14} />
                        Sync All Fields
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {(singleStudent || bulkModal) && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {bulkModal
                    ? `Update ${selectedIds.length} Students`
                    : `Update ${singleStudent?.full_name || "Student"}`}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  All fields from the old database (including roll number) will
                  be copied and updated. Password, batch, program and mentor
                  stay safe.
                </p>
              </div>

              <button
                onClick={closeModal}
                disabled={submitting}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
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

            <form
              onSubmit={bulkModal ? handleBulkUpdate : handleSingleUpdate}
              className="space-y-4"
            >
              <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
                <div className="font-semibold text-slate-700">
                  Update Summary
                </div>

                {bulkModal ? (
                  <p className="mt-2">
                    <span className="font-medium">Selected Students:</span>{" "}
                    {selectedStudents.length}
                  </p>
                ) : (
                  <div className="mt-2 space-y-1">
                    <p>
                      <span className="font-medium">Student:</span>{" "}
                      {singleStudent?.full_name}
                    </p>
                    <p>
                      <span className="font-medium">Current Roll:</span>{" "}
                      {singleStudent?.current_roll_number || "Missing"}
                    </p>
                    <p>
                      <span className="font-medium">Old DB Roll:</span>{" "}
                      {singleStudent?.legacy_roll_number || "Empty"}
                    </p>
                  </div>
                )}
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={overwriteEmail}
                  onChange={(e) => setOverwriteEmail(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-blue-600"
                />
                <span>
                  <strong className="block text-slate-800">
                    Also overwrite login email from old database
                  </strong>
                  Keep unchecked to preserve the student&apos;s current login
                  email.
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    submitting || (bulkModal && selectedIds.length === 0)
                  }
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting && <Loader2 size={15} className="animate-spin" />}
                  {submitting ? "Updating..." : "Confirm Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
