import React, { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, apiPut, apiDelete } from "../../lib/api";

const TODAY = new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  student_id: "",
  batch_id: "",
  date: TODAY,
  status: "present",
  check_in: "10:00",
  check_out: "16:00",
  work_done: "",
  remarks: "",
};

const STATUS_OPTIONS = [
  "present",
  "absent",
  "half day",
  "late",
  "leave",
  "holiday",
  "excused",
];

const MAX_IMPORT_ROWS = 500;

const getId = (item) => item?.id || item?._id || "";

const normalizeList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.attendance)) return data.attendance;
  if (Array.isArray(data?.students)) return data.students;
  if (Array.isArray(data?.batches)) return data.batches;
  if (Array.isArray(data?.summary)) return data.summary;
  if (Array.isArray(data?.results)) return data.results;
  return [];
};

const getStudentName = (item) =>
  item?.student_name ||
  item?.student?.name ||
  item?.name ||
  item?.full_name ||
  "Unknown Student";

const getStudentEmail = (item) =>
  item?.student_email || item?.student?.email || item?.email || "";

const getStatus = (item) => String(item?.status || "present").toLowerCase();

const getRecordDate = (record) =>
  String(record?.date || record?.attendance_date || "").slice(0, 10);

const getRecordStudentId = (record) =>
  String(record?.student_id || record?.student?.id || "");

const formatDate = (date) => {
  if (!date) return "—";
  const d = new Date(`${String(date).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(date);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const isValidDateString = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
  );
};

const normalizeTimeValue = (value) => {
  const raw = String(value ?? "").trim();
  if (!raw) return { value: "", valid: true };
  const match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return { value: "", valid: false };
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return { value: "", valid: false };
  return { value: `${String(hours).padStart(2, "0")}:${match[2]}`, valid: true };
};

const parseAttendanceJson = (
  text,
  students,
  records,
  targetMode = "multi",
  selectedStudentId = "",
  selectedBatchId = ""
) => {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();

  const data = JSON.parse(cleaned);
  const list = Array.isArray(data) ? data : data?.records;

  if (!Array.isArray(list)) {
    throw new Error('JSON must be an array or an object with a "records" array.');
  }
  if (list.length === 0) {
    throw new Error("The records list is empty.");
  }

  let targetStudents = [];
  if (targetMode === "student") {
    const found = students.find((s) => String(getId(s)) === String(selectedStudentId));
    if (!found) throw new Error("Please select a target student first.");
    targetStudents = [found];
  } else if (targetMode === "batch") {
    if (!selectedBatchId) throw new Error("Please select a target batch first.");
    targetStudents = students.filter(
      (s) => String(s.batch_id || s.batch?.id || "") === String(selectedBatchId)
    );
    if (targetStudents.length === 0) {
      throw new Error("No students found in the selected batch.");
    }
  }

  const expandedRows = [];
  const seen = new Set();

  const processEntry = (source, student, rowIndex) => {
    const errors = [];
    const warnings = [];

    if (!student) {
      errors.push("Invalid or missing student_id");
    }

    const studentId = student ? String(getId(student)) : "";
    const batchId = student ? String(student.batch_id || student.batch?.id || "") : "";
    if (student && !batchId) {
      errors.push("Student has no batch_id assigned");
    }

    const date = String(source.date ?? source.attendance_date ?? "")
      .trim()
      .slice(0, 10);

    if (!date) errors.push("Date is required");
    else if (!isValidDateString(date)) errors.push("Use YYYY-MM-DD date format");

    const status = String(source.status ?? "").trim().toLowerCase();
    if (!status) errors.push("Status is required");
    else if (!STATUS_OPTIONS.includes(status)) errors.push(`Invalid status "${status}"`);

    const checkIn = normalizeTimeValue(source.check_in ?? source.check_in_time);
    const checkOut = normalizeTimeValue(source.check_out ?? source.check_out_time);

    if (!checkIn.valid) warnings.push("Invalid check-in ignored");
    if (!checkOut.valid) warnings.push("Invalid check-out ignored");

    if (studentId && date) {
      const key = `${studentId}|${date}`;
      if (seen.has(key)) errors.push("Duplicate student_id + date in JSON");
      seen.add(key);
    }

    const exists =
      Boolean(studentId && date) &&
      records.some(
        (r) => getRecordStudentId(r) === studentId && getRecordDate(r) === date
      );

    const workDone = String(source.work_done ?? source.logbook ?? "").trim();
    const remarks = String(source.remarks ?? source.notes ?? "").trim();

    expandedRows.push({
      index: rowIndex,
      ok: errors.length === 0,
      errors,
      warnings,
      exists,
      display: {
        student_name: student
          ? student.name || student.full_name || "Unnamed Student"
          : String(source.student_id || "—"),
        date,
        status,
        check_in: checkIn.value,
        check_out: checkOut.value,
        work_done: workDone,
      },
      payload: {
        student_id: studentId,
        student_name: student ? student.name || student.full_name || "" : "",
        student_email: student?.email || "",
        batch_id: batchId || null,
        date,
        attendance_date: date,
        status,
        check_in: checkIn.value || null,
        check_out: checkOut.value || null,
        work_done: workDone,
        remarks,
      },
    });
  };

  let counter = 1;
  for (const item of list) {
    const source = item && typeof item === "object" ? item : {};
    if (targetMode === "student" || targetMode === "batch") {
      for (const st of targetStudents) {
        if (expandedRows.length >= MAX_IMPORT_ROWS) {
          throw new Error(`Maximum ${MAX_IMPORT_ROWS} rows allowed per import.`);
        }
        processEntry(source, st, counter++);
      }
    } else {
      if (expandedRows.length >= MAX_IMPORT_ROWS) {
        throw new Error(`Maximum ${MAX_IMPORT_ROWS} rows allowed per import.`);
      }
      const idValue = String(source.student_id ?? "").trim();
      const student =
        (idValue && students.find((s) => String(getId(s)) === idValue)) || null;

      processEntry(source, student, counter++);
    }
  }

  return expandedRows;
};

const DATE_ONLY_AI_PROMPT = `Generate attendance and daily logbook records across multiple dates as ONLY valid JSON (no explanation, no markdown fences).

Schema:
{
  "records": [
    {
      "date": "YYYY-MM-DD",
      "status": "present | absent | half day | late | leave | holiday | excused",
      "check_in": "HH:MM",
      "check_out": "HH:MM",
      "work_done": "Short, specific, professional logbook entry for that day",
      "remarks": ""
    }
  ]
}

Rules:
- Date range: <START_DATE> to <END_DATE> (Skip Sundays or mark as holiday if needed).
- Use 24-hour HH:MM format with slight natural variation (e.g., 09:55-10:10 to 15:55-16:15).
- Leave check_in and check_out empty ("") for absent, leave, or holiday.
- Do not include student_id, student_name or student_email.

Syllabus / notes:
<PASTE YOUR NOTES HERE>`;

const buildMultiStudentAiPrompt = (studentLines) => `Create student attendance and logbook records as ONLY valid JSON (no explanation, no markdown fences).

Schema:
{
  "records": [
    {
      "student_id": "EXACT_STUDENT_ID_FROM_LIST",
      "date": "YYYY-MM-DD",
      "status": "present | absent | half day | late | leave | holiday | excused",
      "check_in": "HH:MM",
      "check_out": "HH:MM",
      "work_done": "Clear, professional description of the work completed that day",
      "remarks": ""
    }
  ]
}

Rules:
- Identify every student ONLY by the exact "student_id" from the list below. Do not use email.
- Use 24-hour HH:MM for times. Leave check_in and check_out empty for absent, leave or holiday.
- One record per student per date.

Students (student_id | name | batch):
${studentLines}

Attendance notes:
<PASTE YOUR NOTES HERE>`;

const ATTENDANCE_ENHANCE_PROMPT = `Improve the "work_done" logbook entries in the following attendance JSON so they are clear, specific and professional.
Do not change student_id, dates, statuses or times. Keep the exact same schema and keys. Return ONLY valid JSON (no explanation, no markdown fences).

JSON:
`;

const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

const downloadTextFile = (text, filename) => {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export default function AttendanceAdmin() {
  const [activeTab, setActiveTab] = useState("records");

  const [records, setRecords] = useState([]);
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [summaryData, setSummaryData] = useState([]);

  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedRecordIds, setSelectedRecordIds] = useState([]);

  const [summaryBatch, setSummaryBatch] = useState("");
  const [summaryStart, setSummaryStart] = useState("");
  const [summaryEnd, setSummaryEnd] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [confirmState, setConfirmState] = useState({
    open: false,
    title: "",
    message: "",
    onConfirm: null,
  });

  const [bulkMode, setBulkMode] = useState("batch");
  const [bulkDateType, setBulkDateType] = useState("single");
  const [bulkSingleDate, setBulkSingleDate] = useState(TODAY);
  const [bulkStartDate, setBulkStartDate] = useState(TODAY);
  const [bulkEndDate, setBulkEndDate] = useState(TODAY);
  const [bulkSkipSundays, setBulkSkipSundays] = useState(true);
  const [bulkBatchId, setBulkBatchId] = useState("");
  const [bulkStudentId, setBulkStudentId] = useState("");
  const [bulkApplyAll, setBulkApplyAll] = useState(true);
  const [bulkSelectedStudents, setBulkSelectedStudents] = useState([]);
  const [bulkExcludeStudents, setBulkExcludeStudents] = useState([]);
  const [bulkStatus, setBulkStatus] = useState("present");
  const [bulkCheckIn, setBulkCheckIn] = useState("10:00");
  const [bulkCheckOut, setBulkCheckOut] = useState("16:00");
  const [bulkWorkDone, setBulkWorkDone] = useState("");
  const [bulkRemarks, setBulkRemarks] = useState("");
  const [bulkOverwrite, setBulkOverwrite] = useState(true);

  const [jsonMode, setJsonMode] = useState("student");
  const [jsonStudentId, setJsonStudentId] = useState("");
  const [jsonBatchId, setJsonBatchId] = useState("");
  const [jsonScope, setJsonScope] = useState("filtered");
  const [jsonText, setJsonText] = useState("");
  const [jsonOverwrite, setJsonOverwrite] = useState(true);
  const [jsonPreview, setJsonPreview] = useState(null);
  const [jsonMsg, setJsonMsg] = useState({ type: "", text: "" });

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [attendanceData, studentData, batchData] = await Promise.all([
        apiGet("/admin/attendance"),
        apiGet("/admin/students"),
        apiGet("/admin/batches"),
      ]);
      setRecords(normalizeList(attendanceData));
      setStudents(normalizeList(studentData));
      setBatches(normalizeList(batchData));
      setSelectedRecordIds([]);
    } catch (err) {
      setError(err?.message || "Failed to load attendance data.");
    } finally {
      setLoading(false);
    }
  };

  const loadSummary = async () => {
    setSummaryLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (summaryBatch) params.set("batch_id", summaryBatch);
      if (summaryStart) params.set("start_date", summaryStart);
      if (summaryEnd) params.set("end_date", summaryEnd);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const data = await apiGet(`/admin/attendance/summary${qs}`);
      setSummaryData(normalizeList(data));
    } catch (err) {
      setError(err?.message || "Failed to load attendance summary.");
    } finally {
      setSummaryLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (activeTab === "summary") {
      loadSummary();
    }
  }, [activeTab]);

  const getBatchName = (id) => {
    if (!id) return "Unassigned";
    const batch = batches.find((b) => String(getId(b)) === String(id));
    return batch?.name || batch?.title || "Unassigned";
  };

  const getStudentById = (id) =>
    students.find((s) => String(getId(s)) === String(id));

  const batchStudentsList = useMemo(() => {
    if (!bulkBatchId) return [];
    return students.filter(
      (s) => String(s.batch_id || s.batch?.id || "") === String(bulkBatchId)
    );
  }, [students, bulkBatchId]);

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const name = getStudentName(record);
      const email = getStudentEmail(record);
      const studentId = getRecordStudentId(record);
      const batchId = record.batch_id || record.batch?.id || "";
      const workDone = record.work_done || record.logbook || "";

      const searchable = `${name} ${email} ${studentId} ${workDone}`.toLowerCase();
      const matchesSearch = searchable.includes(search.toLowerCase());
      const matchesDate = !dateFilter || getRecordDate(record) === dateFilter;
      const matchesBatch = batchFilter === "all" || String(batchId) === batchFilter;
      const matchesStatus = statusFilter === "all" || getStatus(record) === statusFilter;

      return matchesSearch && matchesDate && matchesBatch && matchesStatus;
    });
  }, [records, search, dateFilter, batchFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = filteredRecords.length;
    const present = filteredRecords.filter((r) =>
      ["present", "late", "half day"].includes(getStatus(r))
    ).length;
    const absent = filteredRecords.filter((r) => getStatus(r) === "absent").length;
    const leave = filteredRecords.filter((r) =>
      ["leave", "holiday", "excused"].includes(getStatus(r))
    ).length;
    const denom = present + absent;
    return {
      total,
      present,
      absent,
      leave,
      percentage: denom ? Math.round((present / denom) * 100) : 0,
    };
  }, [filteredRecords]);

  const toggleSelectRecord = (id) => {
    setSelectedRecordIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    const allIds = filteredRecords.map((r) => String(getId(r)));
    const allSelected =
      allIds.length > 0 && allIds.every((id) => selectedRecordIds.includes(id));
    setSelectedRecordIds(allSelected ? [] : allIds);
  };

  const openCreate = () => {
    setEditingRecord(null);
    setForm({ ...EMPTY_FORM, date: dateFilter || TODAY });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditingRecord(record);
    setForm({
      student_id: getRecordStudentId(record),
      batch_id: String(record.batch_id || record.batch?.id || ""),
      date: getRecordDate(record),
      status: getStatus(record),
      check_in: record.check_in || record.check_in_time || "",
      check_out: record.check_out || record.check_out_time || "",
      work_done: record.work_done || record.logbook || "",
      remarks: record.remarks || record.notes || "",
    });
    setError("");
    setModalOpen(true);
  };

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    if (!form.student_id || !form.date) {
      setError("Student and date are required.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const student = getStudentById(form.student_id);
    const payload = {
      student_id: form.student_id,
      student_name: student?.name || student?.full_name || "",
      student_email: student?.email || "",
      batch_id: form.batch_id || student?.batch_id || null,
      date: form.date,
      attendance_date: form.date,
      status: form.status,
      check_in: form.check_in || null,
      check_out: form.check_out || null,
      work_done: form.work_done.trim(),
      remarks: form.remarks.trim(),
    };

    try {
      if (editingRecord) {
        await apiPut(`/admin/attendance/${getId(editingRecord)}`, payload);
        setSuccess("Attendance updated successfully.");
      } else {
        await apiPost("/admin/attendance", payload);
        setSuccess("Attendance marked successfully.");
      }
      setModalOpen(false);
      setEditingRecord(null);
      setForm(EMPTY_FORM);
      await loadData();
    } catch (err) {
      setError(err?.message || "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  const requestDeleteSingle = (record) => {
    setConfirmState({
      open: true,
      title: "Delete Attendance Record",
      message: `Are you sure you want to delete attendance for ${getStudentName(
        record
      )} on ${formatDate(getRecordDate(record))}?`,
      onConfirm: async () => {
        setConfirmState((prev) => ({ ...prev, open: false }));
        setError("");
        setSuccess("");
        try {
          await apiDelete(`/admin/attendance/${getId(record)}`);
          setSuccess("Attendance record deleted.");
          await loadData();
        } catch (err) {
          setError(err?.message || "Failed to delete attendance.");
        }
      },
    });
  };

  const requestBulkDelete = () => {
    if (selectedRecordIds.length === 0) return;
    setConfirmState({
      open: true,
      title: "Bulk Delete Records",
      message: `Delete ${selectedRecordIds.length} selected attendance record(s)? This cannot be undone.`,
      onConfirm: async () => {
        setConfirmState((prev) => ({ ...prev, open: false }));
        setError("");
        setSuccess("");
        try {
          const res = await apiPost("/admin/attendance/bulk-delete", {
            record_ids: selectedRecordIds,
          });
          setSuccess(`Deleted ${res?.deleted_count || selectedRecordIds.length} record(s).`);
          await loadData();
        } catch (err) {
          setError(err?.message || "Failed to bulk delete records.");
        }
      },
    });
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const datePayload =
      bulkDateType === "single"
        ? { date: bulkSingleDate }
        : {
            start_date: bulkStartDate,
            end_date: bulkEndDate,
            skip_sundays: bulkSkipSundays,
          };

    const commonPayload = {
      ...datePayload,
      status: bulkStatus,
      check_in: ["absent", "leave", "holiday"].includes(bulkStatus) ? null : bulkCheckIn || null,
      check_out: ["absent", "leave", "holiday"].includes(bulkStatus) ? null : bulkCheckOut || null,
      work_done: bulkWorkDone.trim(),
      remarks: bulkRemarks.trim(),
      overwrite_existing: bulkOverwrite,
    };

    setSaving(true);
    try {
      let res;
      if (bulkMode === "batch") {
        if (!bulkBatchId) throw new Error("Please select a batch.");
        res = await apiPost("/admin/attendance/batch/mark", {
          ...commonPayload,
          batch_id: bulkBatchId,
          exclude_student_ids: bulkExcludeStudents,
        });
      } else if (bulkMode === "student") {
        if (!bulkStudentId) throw new Error("Please select a student.");
        res = await apiPost("/admin/attendance/student/multi-date", {
          ...commonPayload,
          student_id: bulkStudentId,
        });
      } else {
        if (!bulkApplyAll && bulkSelectedStudents.length === 0) {
          throw new Error("Select at least one student or choose All Active Students.");
        }
        res = await apiPost("/admin/attendance/students/mark", {
          ...commonPayload,
          apply_to_all: bulkApplyAll,
          student_ids: bulkApplyAll ? null : bulkSelectedStudents,
          exclude_student_ids: bulkApplyAll ? bulkExcludeStudents : null,
        });
      }

      setSuccess(
        `${res?.message || "Bulk attendance saved"} — ${res?.inserted_count || 0} inserted, ${
          res?.updated_count || 0
        } updated${res?.skipped_count ? `, ${res.skipped_count} skipped` : ""}.`
      );
      await loadData();
    } catch (err) {
      setError(err?.message || "Failed to process bulk attendance.");
    } finally {
      setSaving(false);
    }
  };

  const toggleIdInList = (id, setter) => {
    setter((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const recordToJson = (record) => ({
    student_id: getRecordStudentId(record),
    date: getRecordDate(record),
    status: getStatus(record),
    check_in: record.check_in || "",
    check_out: record.check_out || "",
    work_done: record.work_done || record.logbook || "",
    remarks: record.remarks || "",
  });

  const exportSource = jsonScope === "all" ? records : filteredRecords;
  const buildExportJson = () =>
    JSON.stringify({ records: exportSource.map(recordToJson) }, null, 2);

  const handleSmartCopyPrompt = async () => {
    if (jsonMode === "student" || jsonMode === "batch") {
      const ok = await copyToClipboard(DATE_ONLY_AI_PROMPT);
      setJsonMsg(
        ok
          ? {
              type: "ok",
              text: "AI Prompt copied! Paste it into ChatGPT/Gemini, then paste the generated JSON in Step 2.",
            }
          : { type: "error", text: "Copy failed. Please try again." }
      );
      return;
    }

    if (jsonMode === "multi") {
      const lines = students
        .map(
          (s) =>
            `- ${getId(s)} | ${s.name || s.full_name} | ${getBatchName(s.batch_id)}`
        )
        .join("\n");
      const ok = await copyToClipboard(buildMultiStudentAiPrompt(lines));
      setJsonMsg(
        ok
          ? {
              type: "ok",
              text: "Multi-Student AI Prompt (with student_id list) copied! Paste into AI, then paste result in Step 2.",
            }
          : { type: "error", text: "Copy failed. Please try again." }
      );
      return;
    }

    if (jsonMode === "enhance") {
      if (exportSource.length === 0) {
        setJsonMsg({
          type: "error",
          text: "No existing records found for the selected scope.",
        });
        return;
      }
      const exported = buildExportJson();
      setJsonText(exported);
      const ok = await copyToClipboard(`${ATTENDANCE_ENHANCE_PROMPT}${exported}`);
      setJsonMsg(
        ok
          ? {
              type: "ok",
              text: `${exportSource.length} record(s) + Enhance Prompt copied! Paste into AI, then paste the improved JSON in Step 2.`,
            }
          : { type: "error", text: "Copy failed. Please try again." }
      );
    }
  };

  const handleJsonFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setJsonText(String(reader.result || ""));
      setJsonPreview(null);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const runJsonValidation = () => {
    try {
      const rows = parseAttendanceJson(
        jsonText,
        students,
        records,
        jsonMode,
        jsonStudentId,
        jsonBatchId
      );
      const valid = rows.filter((r) => r.ok).length;
      setJsonPreview(rows);
      setJsonMsg({
        type: valid > 0 ? "ok" : "error",
        text:
          valid > 0
            ? `${valid} of ${rows.length} record(s) are valid and ready to import.`
            : "No valid records found. Check the errors in the preview below.",
      });
    } catch (err) {
      setJsonPreview(null);
      setJsonMsg({ type: "error", text: err.message });
    }
  };

  const validPreviewRows = (jsonPreview || []).filter((r) => r.ok);

  const importJsonRecords = async () => {
    const toSave = jsonOverwrite
      ? validPreviewRows
      : validPreviewRows.filter((r) => !r.exists);

    if (toSave.length === 0) {
      setJsonMsg({
        type: "error",
        text: "Nothing to import. Enable overwrite to update existing records.",
      });
      return;
    }

    setSaving(true);
    setSuccess("");
    try {
      const res = await apiPost("/admin/attendance/bulk", {
        overwrite_existing: jsonOverwrite,
        records: toSave.map((r) => r.payload),
      });
      setSuccess(
        `JSON Import complete: ${res?.inserted_count || 0} inserted, ${
          res?.updated_count || 0
        } updated.`
      );
      setJsonText("");
      setJsonPreview(null);
      setJsonMsg({ type: "", text: "" });
      await loadData();
      setActiveTab("records");
    } catch (err) {
      setJsonMsg({
        type: "error",
        text: err?.message || "Failed to import JSON records.",
      });
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = (statusVal) => {
    const value = getStatus({ status: statusVal });
    const styles = {
      present: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      absent: "bg-red-50 text-red-700 ring-red-200",
      "half day": "bg-orange-50 text-orange-700 ring-orange-200",
      late: "bg-amber-50 text-amber-700 ring-amber-200",
      leave: "bg-blue-50 text-blue-700 ring-blue-200",
      holiday: "bg-purple-50 text-purple-700 ring-purple-200",
      excused: "bg-cyan-50 text-cyan-700 ring-cyan-200",
    };

    return (
      <span
        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
          styles[value] || "bg-gray-100 text-gray-600 ring-gray-200"
        }`}
      >
        {value}
      </span>
    );
  };

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
  const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600";

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Attendance & Logbook Manager
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage daily records, batch-wide marking, live analytics, and AI JSON imports.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
            >
              Refresh
            </button>

            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <span className="text-base leading-none">+</span>
              Mark Single
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-white p-1.5 shadow-sm">
          {[
            { id: "records", label: `Records (${records.length})` },
            { id: "bulk", label: "Quick Bulk Mark" },
            { id: "summary", label: "Summary & Analytics" },
            { id: "json", label: "JSON Studio" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setError("");
              }}
              className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
                activeTab === tab.id
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && !modalOpen && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button onClick={() => setError("")} className="font-semibold">
              ✕
            </button>
          </div>
        )}

        {success && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <span>{success}</span>
            <button onClick={() => setSuccess("")} className="font-semibold">
              ✕
            </button>
          </div>
        )}

        {activeTab === "records" && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Shown Records", value: stats.total, color: "text-indigo-600" },
                { label: "Present / Late", value: stats.present, color: "text-emerald-600" },
                { label: "Absent", value: stats.absent, color: "text-red-600" },
                { label: "Attendance Rate", value: `${stats.percentage}%`, color: "text-blue-600" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
                >
                  <p className="text-xs font-medium text-gray-500">{stat.label}</p>
                  <p className={`mt-1.5 text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student, ID or work..."
                  className={inputClass}
                />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className={inputClass}
                />
                <select
                  value={batchFilter}
                  onChange={(e) => setBatchFilter(e.target.value)}
                  className={inputClass}
                >
                  <option value="all">All Batches</option>
                  {batches.map((b) => (
                    <option key={getId(b)} value={String(getId(b))}>
                      {b.name || b.title || "Unnamed Batch"}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className={inputClass}
                >
                  <option value="all">All Statuses</option>
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st} className="capitalize">
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setSearch("");
                      setDateFilter("");
                      setBatchFilter("all");
                      setStatusFilter("all");
                    }}
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-100"
                  >
                    Clear Filters
                  </button>
                  <button
                    onClick={() => setDateFilter(TODAY)}
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                  >
                    Today Only
                  </button>
                </div>

                {selectedRecordIds.length > 0 && (
                  <button
                    onClick={requestBulkDelete}
                    className="rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Delete Selected ({selectedRecordIds.length})
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
              {loading ? (
                <div className="flex min-h-60 items-center justify-center">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                </div>
              ) : filteredRecords.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <h3 className="font-semibold text-gray-900">No attendance records found</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Clear your filters or use Quick Bulk Mark to add records.
                  </p>
                </div>
              ) : (
                <>
                  <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full text-left">
                      <thead className="border-b border-gray-100 bg-gray-50">
                        <tr>
                          <th className="px-4 py-3.5">
                            <input
                              type="checkbox"
                              checked={
                                filteredRecords.length > 0 &&
                                filteredRecords.every((r) =>
                                  selectedRecordIds.includes(String(getId(r)))
                                )
                              }
                              onChange={toggleSelectAllFiltered}
                              className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                            />
                          </th>
                          {["Student", "Batch", "Date", "In / Out", "Status", "Logbook", "Actions"].map(
                            (h) => (
                              <th
                                key={h}
                                className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-500"
                              >
                                {h}
                              </th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredRecords.map((record) => {
                          const rid = String(getId(record));
                          return (
                            <tr key={rid} className="hover:bg-gray-50">
                              <td className="px-4 py-3.5">
                                <input
                                  type="checkbox"
                                  checked={selectedRecordIds.includes(rid)}
                                  onChange={() => toggleSelectRecord(rid)}
                                  className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                                />
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="text-sm font-semibold text-gray-900">
                                  {getStudentName(record)}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {getStudentEmail(record)}
                                </p>
                              </td>
                              <td className="px-4 py-3.5 text-sm text-gray-600">
                                {record.batch_name || getBatchName(record.batch_id)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-sm text-gray-600">
                                {formatDate(getRecordDate(record))}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-sm text-gray-600">
                                {(record.check_in || "—") + " / " + (record.check_out || "—")}
                              </td>
                              <td className="px-4 py-3.5">{statusBadge(record.status)}</td>
                              <td className="px-4 py-3.5">
                                <p
                                  title={record.work_done || ""}
                                  className="max-w-52 truncate text-sm text-gray-700"
                                >
                                  {record.work_done || "—"}
                                </p>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => openEdit(record)}
                                    className="rounded-lg border border-gray-200 px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => requestDeleteSingle(record)}
                                    className="rounded-lg border border-red-100 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="divide-y divide-gray-100 lg:hidden">
                    {filteredRecords.map((record) => {
                      const rid = String(getId(record));
                      return (
                        <div key={rid} className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={selectedRecordIds.includes(rid)}
                                onChange={() => toggleSelectRecord(rid)}
                                className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                              />
                              <div>
                                <p className="font-semibold text-gray-900">
                                  {getStudentName(record)}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {record.batch_name || getBatchName(record.batch_id)} ·{" "}
                                  {formatDate(getRecordDate(record))}
                                </p>
                              </div>
                            </div>
                            {statusBadge(record.status)}
                          </div>

                          {record.work_done && (
                            <p className="mt-2.5 rounded-xl bg-gray-50 p-2.5 text-xs text-gray-700">
                              {record.work_done}
                            </p>
                          )}

                          <div className="mt-3 flex gap-2">
                            <button
                              onClick={() => openEdit(record)}
                              className="flex-1 rounded-xl border border-gray-200 py-2 text-xs font-semibold text-gray-700"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => requestDeleteSingle(record)}
                              className="flex-1 rounded-xl border border-red-100 py-2 text-xs font-semibold text-red-600"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === "bulk" && (
          <form
            onSubmit={handleBulkSubmit}
            className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  id: "batch",
                  title: "1 Batch (All Students)",
                  desc: "Mark 1 date or a full date range for an entire batch.",
                },
                {
                  id: "student",
                  title: "1 Student (Multi-Date)",
                  desc: "Fill attendance for 1 student across multiple days.",
                },
                {
                  id: "students",
                  title: "All / Selected Students",
                  desc: "Mark holidays or common sessions across batches.",
                },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setBulkMode(m.id);
                    setBulkExcludeStudents([]);
                  }}
                  className={`rounded-2xl border p-4 text-left transition ${
                    bulkMode === m.id
                      ? "border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-600"
                      : "border-gray-200 bg-white hover:bg-gray-50"
                  }`}
                >
                  <p className="text-sm font-bold text-gray-900">{m.title}</p>
                  <p className="mt-1 text-xs text-gray-500">{m.desc}</p>
                </button>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="space-y-4 rounded-2xl border border-gray-100 bg-gray-50/70 p-4">
                <h3 className="text-sm font-bold text-gray-900">1. Target Selection</h3>

                {bulkMode === "batch" && (
                  <>
                    <div>
                      <label className={labelClass}>Select Batch *</label>
                      <select
                        value={bulkBatchId}
                        onChange={(e) => {
                          setBulkBatchId(e.target.value);
                          setBulkExcludeStudents([]);
                        }}
                        className={inputClass}
                      >
                        <option value="">Choose a batch...</option>
                        {batches.map((b) => (
                          <option key={getId(b)} value={String(getId(b))}>
                            {b.name || b.title} ({b.students_count ?? 0} students)
                          </option>
                        ))}
                      </select>
                    </div>

                    {batchStudentsList.length > 0 && (
                      <div>
                        <label className={labelClass}>
                          Exclude Specific Students (Optional — {bulkExcludeStudents.length} excluded)
                        </label>
                        <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2.5">
                          {batchStudentsList.map((s) => {
                            const sid = String(getId(s));
                            return (
                              <label
                                key={sid}
                                className="flex cursor-pointer items-center gap-2 text-xs text-gray-700"
                              >
                                <input
                                  type="checkbox"
                                  checked={bulkExcludeStudents.includes(sid)}
                                  onChange={() => toggleIdInList(sid, setBulkExcludeStudents)}
                                  className="h-3.5 w-3.5 rounded border-gray-300 text-red-600"
                                />
                                <span>{s.name || s.full_name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {bulkMode === "student" && (
                  <div>
                    <label className={labelClass}>Select Student *</label>
                    <select
                      value={bulkStudentId}
                      onChange={(e) => setBulkStudentId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Choose a student...</option>
                      {students.map((s) => (
                        <option key={getId(s)} value={String(getId(s))}>
                          {s.name || s.full_name} ({getBatchName(s.batch_id)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {bulkMode === "students" && (
                  <>
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-white p-3 text-sm font-semibold text-gray-800">
                      <input
                        type="checkbox"
                        checked={bulkApplyAll}
                        onChange={(e) => setBulkApplyAll(e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                      />
                      Apply to All Active Students ({students.length})
                    </label>

                    {!bulkApplyAll && (
                      <div>
                        <label className={labelClass}>
                          Pick Students ({bulkSelectedStudents.length} selected)
                        </label>
                        <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2.5">
                          {students.map((s) => {
                            const sid = String(getId(s));
                            return (
                              <label
                                key={sid}
                                className="flex cursor-pointer items-center gap-2 text-xs text-gray-700"
                              >
                                <input
                                  type="checkbox"
                                  checked={bulkSelectedStudents.includes(sid)}
                                  onChange={() => toggleIdInList(sid, setBulkSelectedStudents)}
                                  className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600"
                                />
                                <span>
                                  {s.name || s.full_name} — {getBatchName(s.batch_id)}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="pt-2">
                  <label className={labelClass}>Date Selection</label>
                  <div className="mb-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setBulkDateType("single")}
                      className={`flex-1 rounded-xl py-2 text-xs font-semibold ${
                        bulkDateType === "single"
                          ? "bg-indigo-600 text-white"
                          : "border border-gray-200 bg-white text-gray-700"
                      }`}
                    >
                      Single Date
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkDateType("range")}
                      className={`flex-1 rounded-xl py-2 text-xs font-semibold ${
                        bulkDateType === "range"
                          ? "bg-indigo-600 text-white"
                          : "border border-gray-200 bg-white text-gray-700"
                      }`}
                    >
                      Date Range (Multiple Days)
                    </button>
                  </div>

                  {bulkDateType === "single" ? (
                    <input
                      type="date"
                      value={bulkSingleDate}
                      onChange={(e) => setBulkSingleDate(e.target.value)}
                      className={inputClass}
                    />
                  ) : (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <span className="mb-1 block text-[11px] text-gray-500">From</span>
                          <input
                            type="date"
                            value={bulkStartDate}
                            onChange={(e) => setBulkStartDate(e.target.value)}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <span className="mb-1 block text-[11px] text-gray-500">To</span>
                          <input
                            type="date"
                            value={bulkEndDate}
                            onChange={(e) => setBulkEndDate(e.target.value)}
                            className={inputClass}
                          />
                        </div>
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
                        <input
                          type="checkbox"
                          checked={bulkSkipSundays}
                          onChange={(e) => setBulkSkipSundays(e.target.checked)}
                          className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                        />
                        Automatically skip Sundays
                      </label>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-gray-100 bg-gray-50/70 p-4">
                <h3 className="text-sm font-bold text-gray-900">2. Attendance Details</h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={labelClass}>Status</label>
                    <select
                      value={bulkStatus}
                      onChange={(e) => setBulkStatus(e.target.value)}
                      className={inputClass}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st} className="capitalize">
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Check In</label>
                    <input
                      type="time"
                      value={bulkCheckIn}
                      onChange={(e) => setBulkCheckIn(e.target.value)}
                      disabled={["absent", "leave", "holiday"].includes(bulkStatus)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Check Out</label>
                    <input
                      type="time"
                      value={bulkCheckOut}
                      onChange={(e) => setBulkCheckOut(e.target.value)}
                      disabled={["absent", "leave", "holiday"].includes(bulkStatus)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Logbook / Work Done</label>
                  <textarea
                    rows={3}
                    value={bulkWorkDone}
                    onChange={(e) => setBulkWorkDone(e.target.value)}
                    placeholder="Common work description for selected dates..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Remarks (Optional)</label>
                  <input
                    value={bulkRemarks}
                    onChange={(e) => setBulkRemarks(e.target.value)}
                    placeholder="Optional note..."
                    className={inputClass}
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={bulkOverwrite}
                    onChange={(e) => setBulkOverwrite(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                  />
                  Overwrite existing records if already marked
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? "Processing..." : "Apply Bulk Attendance"}
                </button>
              </div>
            </div>
          </form>
        )}

        {activeTab === "summary" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <select
                  value={summaryBatch}
                  onChange={(e) => setSummaryBatch(e.target.value)}
                  className={inputClass}
                >
                  <option value="">All Batches</option>
                  {batches.map((b) => (
                    <option key={getId(b)} value={String(getId(b))}>
                      {b.name || b.title}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={summaryStart}
                  onChange={(e) => setSummaryStart(e.target.value)}
                  className={inputClass}
                />
                <input
                  type="date"
                  value={summaryEnd}
                  onChange={(e) => setSummaryEnd(e.target.value)}
                  className={inputClass}
                />
                <button
                  onClick={loadSummary}
                  disabled={summaryLoading}
                  className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {summaryLoading ? "Loading..." : "Generate Summary"}
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
              {summaryLoading ? (
                <div className="flex min-h-48 items-center justify-center">
                  <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                </div>
              ) : summaryData.length === 0 ? (
                <p className="py-12 text-center text-sm text-gray-500">
                  No summary data available for the selected filters.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="border-b border-gray-100 bg-gray-50">
                      <tr>
                        {[
                          "Student",
                          "Batch",
                          "Present",
                          "Half Day",
                          "Absent",
                          "Leave/Hol",
                          "Total Hrs",
                          "Rate",
                        ].map((h) => (
                          <th
                            key={h}
                            className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                      {summaryData.map((row) => (
                        <tr key={row.student_id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-semibold text-gray-900">
                            {row.student_name}
                          </td>
                          <td className="px-4 py-3 text-gray-600">
                            {row.batch_name || "Unassigned"}
                          </td>
                          <td className="px-4 py-3 font-semibold text-emerald-600">
                            {row.present}
                          </td>
                          <td className="px-4 py-3 text-orange-600">{row.half_day}</td>
                          <td className="px-4 py-3 font-semibold text-red-600">
                            {row.absent}
                          </td>
                          <td className="px-4 py-3 text-blue-600">
                            {(row.leave || 0) + (row.holiday || 0)}
                          </td>
                          <td className="px-4 py-3 font-medium text-gray-800">
                            {row.total_hours}h
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                row.attendance_percentage >= 75
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {row.attendance_percentage}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "json" && (
          <div className="space-y-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Step 1: Choose What You Want To Do
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    id: "student",
                    title: "1 Student",
                    desc: "Generate dates via AI & apply to 1 student.",
                  },
                  {
                    id: "batch",
                    title: "Entire Batch",
                    desc: "Generate dates via AI & apply to all students in 1 batch.",
                  },
                  {
                    id: "multi",
                    title: "Multi-Student",
                    desc: "Import different dates for different students via student_id.",
                  },
                  {
                    id: "enhance",
                    title: "Enhance Existing",
                    desc: "Export current records & improve logbook text via AI.",
                  },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setJsonMode(m.id);
                      setJsonPreview(null);
                      setJsonMsg({ type: "", text: "" });
                    }}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      jsonMode === m.id
                        ? "border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-600"
                        : "border-gray-200 bg-white hover:bg-gray-50"
                    }`}
                  >
                    <p className="text-sm font-bold text-gray-900">{m.title}</p>
                    <p className="mt-1 text-xs text-gray-500">{m.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex-1">
                {jsonMode === "student" && (
                  <div>
                    <label className={labelClass}>Select Target Student *</label>
                    <select
                      value={jsonStudentId}
                      onChange={(e) => {
                        setJsonStudentId(e.target.value);
                        setJsonPreview(null);
                      }}
                      className={inputClass}
                    >
                      <option value="">Choose a student...</option>
                      {students.map((s) => (
                        <option key={getId(s)} value={String(getId(s))}>
                          {s.name || s.full_name} ({getBatchName(s.batch_id)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {jsonMode === "batch" && (
                  <div>
                    <label className={labelClass}>Select Target Batch *</label>
                    <select
                      value={jsonBatchId}
                      onChange={(e) => {
                        setJsonBatchId(e.target.value);
                        setJsonPreview(null);
                      }}
                      className={inputClass}
                    >
                      <option value="">Choose a batch...</option>
                      {batches.map((b) => (
                        <option key={getId(b)} value={String(getId(b))}>
                          {b.name || b.title} ({b.students_count ?? 0} students)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {jsonMode === "multi" && (
                  <p className="text-xs font-medium text-indigo-900">
                    Click the button to copy the AI prompt containing all{" "}
                    <span className="font-bold">{students.length} students</span> with their exact{" "}
                    <span className="font-mono font-bold">student_id</span>.
                  </p>
                )}

                {jsonMode === "enhance" && (
                  <div>
                    <label className={labelClass}>Records Scope</label>
                    <select
                      value={jsonScope}
                      onChange={(e) => setJsonScope(e.target.value)}
                      className={inputClass}
                    >
                      <option value="filtered">
                        Filtered Records ({filteredRecords.length})
                      </option>
                      <option value="all">All Records ({records.length})</option>
                    </select>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleSmartCopyPrompt}
                className="shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                {jsonMode === "enhance"
                  ? "Copy Records + Enhance Prompt"
                  : "Copy AI Prompt"}
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-gray-900">
                  Step 2: Paste Generated JSON
                </h3>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                    Upload .json
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleJsonFile}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(jsonText, `attendance-${TODAY}.json`)}
                    disabled={!jsonText.trim()}
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                  >
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJsonText("");
                      setJsonPreview(null);
                      setJsonMsg({ type: "", text: "" });
                    }}
                    disabled={!jsonText.trim()}
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <textarea
                value={jsonText}
                onChange={(e) => {
                  setJsonText(e.target.value);
                  setJsonPreview(null);
                }}
                rows={8}
                spellCheck={false}
                placeholder={
                  jsonMode === "student" || jsonMode === "batch"
                    ? '{"records": [{"date": "2026-12-08", "status": "present", "check_in": "10:00", "check_out": "16:00", "work_done": "..."}]}'
                    : '{"records": [{"student_id": "...", "date": "2026-12-08", "status": "present", "check_in": "10:00", "check_out": "16:00", "work_done": "..."}]}'
                }
                className="w-full rounded-xl border border-gray-200 bg-slate-900 px-4 py-3 font-mono text-xs text-slate-100 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={runJsonValidation}
                  disabled={!jsonText.trim()}
                  className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-40"
                >
                  Step 3: Validate & Preview
                </button>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={jsonOverwrite}
                    onChange={(e) => setJsonOverwrite(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                  />
                  Overwrite existing
                </label>
              </div>

              <button
                type="button"
                onClick={importJsonRecords}
                disabled={saving || validPreviewRows.length === 0}
                className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40"
              >
                {saving ? "Importing..." : `Import (${validPreviewRows.length})`}
              </button>
            </div>

            {jsonMsg.text && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-sm ${
                  jsonMsg.type === "ok"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {jsonMsg.text}
              </div>
            )}

            {jsonPreview && (
              <div className="overflow-hidden rounded-xl border border-gray-200">
                <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-4 py-2.5 text-xs text-gray-600">
                  <span className="font-semibold text-gray-800">Import Preview</span>
                  <span>
                    {validPreviewRows.length} valid ·{" "}
                    {jsonPreview.length - validPreviewRows.length} errors
                  </span>
                </div>
                <div className="max-h-72 overflow-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-gray-100">
                        {["#", "Student", "Date", "Status", "In / Out", "Work Done", "Result"].map(
                          (h) => (
                            <th key={h} className="px-3 py-2 font-semibold text-gray-500">
                              {h}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {jsonPreview.map((row) => (
                        <tr key={row.index} className={row.ok ? "" : "bg-red-50/50"}>
                          <td className="px-3 py-2 text-gray-500">{row.index}</td>
                          <td className="px-3 py-2 font-medium text-gray-800">
                            {row.display.student_name}
                          </td>
                          <td className="px-3 py-2 text-gray-600">{row.display.date || "—"}</td>
                          <td className="px-3 py-2 capitalize text-gray-600">
                            {row.display.status || "—"}
                          </td>
                          <td className="px-3 py-2 text-gray-600">
                            {(row.display.check_in || "—") + " / " + (row.display.check_out || "—")}
                          </td>
                          <td className="max-w-[200px] truncate px-3 py-2 text-gray-600">
                            {row.display.work_done || "—"}
                          </td>
                          <td className="px-3 py-2">
                            {!row.ok ? (
                              <span className="font-medium text-red-600">
                                {row.errors.join("; ")}
                              </span>
                            ) : row.exists ? (
                              <span className="font-medium text-amber-600">
                                {jsonOverwrite ? "Update" : "Skip"}
                              </span>
                            ) : (
                              <span className="font-medium text-emerald-600">New</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="text-lg font-bold text-gray-900">
                {editingRecord ? "Edit Attendance" : "Mark Single Attendance"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSingleSubmit} className="space-y-4 overflow-y-auto p-5">
              {error && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className={labelClass}>Student *</label>
                <select
                  required
                  disabled={!!editingRecord}
                  value={form.student_id}
                  onChange={(e) => {
                    const sid = e.target.value;
                    const st = getStudentById(sid);
                    setForm((prev) => ({
                      ...prev,
                      student_id: sid,
                      batch_id: st?.batch_id ? String(st.batch_id) : prev.batch_id,
                    }));
                  }}
                  className={inputClass}
                >
                  <option value="">Select Student</option>
                  {students.map((s) => (
                    <option key={getId(s)} value={String(getId(s))}>
                      {s.name || s.full_name} ({getBatchName(s.batch_id)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Date *</label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Status *</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className={inputClass}
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st} className="capitalize">
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Check In</label>
                  <input
                    type="time"
                    value={form.check_in}
                    onChange={(e) => setForm((p) => ({ ...p, check_in: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Check Out</label>
                  <input
                    type="time"
                    value={form.check_out}
                    onChange={(e) => setForm((p) => ({ ...p, check_out: e.target.value }))}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Logbook / Work Done</label>
                <textarea
                  rows={3}
                  value={form.work_done}
                  onChange={(e) => setForm((p) => ({ ...p, work_done: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Remarks</label>
                <input
                  value={form.remarks}
                  onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
                  className={inputClass}
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? "Saving..." : editingRecord ? "Update" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmState.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-base font-bold text-gray-900">{confirmState.title}</h3>
            <p className="mt-2 text-sm text-gray-600">{confirmState.message}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setConfirmState((p) => ({ ...p, open: false }))}
                className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={confirmState.onConfirm}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
