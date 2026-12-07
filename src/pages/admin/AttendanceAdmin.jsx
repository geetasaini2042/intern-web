import React, { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, apiPut, apiDelete } from "../../lib/api";

const EMPTY_FORM = {
  student_id: "",
  batch_id: "",
  date: new Date().toISOString().slice(0, 10),
  status: "present",
  check_in: "",
  check_out: "",
  work_done: "",
  remarks: "",
};

const STATUS_OPTIONS = ["present", "absent", "late", "leave", "holiday", "excused"];
const MAX_IMPORT_ROWS = 500;

const getId = (item) => item?.id || item?._id || "";

const normalizeList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.attendance)) return data.attendance;
  if (Array.isArray(data?.students)) return data.students;
  if (Array.isArray(data?.results)) return data.results;
  return [];
};

const getStudentName = (item) =>
  item.student_name ||
  item.student?.name ||
  item.name ||
  item.full_name ||
  "Unknown Student";

const getStudentEmail = (item) =>
  item.student_email || item.student?.email || item.email || "";

const getStatus = (item) => String(item.status || "present").toLowerCase();

const getRecordDate = (record) =>
  String(record.date || record.attendance_date || "").slice(0, 10);

const getRecordStudentId = (record) =>
  String(record.student_id || record.student?.id || "");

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

const generateDateRange = (startStr, endStr, skipSundays) => {
  if (!startStr || !endStr) return [];
  const start = new Date(`${startStr}T00:00:00`);
  const end = new Date(`${endStr}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return [];
  }
  const dates = [];
  const curr = new Date(start);
  while (curr <= end && dates.length < 90) {
    if (!skipSundays || curr.getDay() !== 0) {
      const y = curr.getFullYear();
      const m = String(curr.getMonth() + 1).padStart(2, "0");
      const d = String(curr.getDate()).padStart(2, "0");
      dates.push(`${y}-${m}-${d}`);
    }
    curr.setDate(curr.getDate() + 1);
  }
  return dates;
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

const parseAttendanceJson = (text, students, records, selectedStudentId = "") => {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();

  const data = JSON.parse(cleaned);
  const list = Array.isArray(data) ? data : data?.records;

  if (!Array.isArray(list)) {
    throw new Error('The JSON must be an array or an object with a "records" array.');
  }

  if (list.length === 0) {
    throw new Error("The records list is empty.");
  }

  if (list.length > MAX_IMPORT_ROWS) {
    throw new Error(`Too many records. The maximum per import is ${MAX_IMPORT_ROWS}.`);
  }

  const forcedStudent = selectedStudentId
    ? students.find((s) => String(getId(s)) === String(selectedStudentId)) || null
    : null;

  const seen = new Set();

  return list.map((item, index) => {
    const errors = [];
    const warnings = [];
    const source = item && typeof item === "object" ? item : {};

    let student = forcedStudent;

    if (!student) {
      const idValue = String(source.student_id ?? "").trim();
      const emailValue = String(source.student_email ?? "").trim().toLowerCase();
      const nameValue = String(source.student_name ?? "").trim().toLowerCase();

      student =
        (idValue && students.find((s) => String(getId(s)) === idValue)) ||
        (emailValue &&
          students.find((s) => String(s.email || "").toLowerCase() === emailValue)) ||
        (nameValue &&
          students.find(
            (s) => String(s.name || s.full_name || "").toLowerCase() === nameValue
          )) ||
        null;
    }

    if (!student) {
      errors.push("Student not found (select a student above or include in JSON)");
    }

    const studentId = student ? String(getId(student)) : "";

    const date = String(source.date ?? source.attendance_date ?? "")
      .trim()
      .slice(0, 10);

    if (!date) errors.push("Date is required");
    else if (!isValidDateString(date)) errors.push("Date must be in YYYY-MM-DD format");

    const status = String(source.status ?? "").trim().toLowerCase();

    if (!status) errors.push("Status is required");
    else if (!STATUS_OPTIONS.includes(status)) errors.push(`Invalid status "${status}"`);

    const checkIn = normalizeTimeValue(source.check_in ?? source.check_in_time);
    const checkOut = normalizeTimeValue(source.check_out ?? source.check_out_time);

    if (!checkIn.valid) warnings.push("Invalid check-in time was ignored");
    if (!checkOut.valid) warnings.push("Invalid check-out time was ignored");

    if (studentId && date) {
      const key = `${studentId}|${date}`;
      if (seen.has(key)) errors.push("Duplicate student and date in this JSON");
      seen.add(key);
    }

    const exists =
      Boolean(studentId && date) &&
      records.some(
        (r) => getRecordStudentId(r) === studentId && getRecordDate(r) === date
      );

    const workDone = String(source.work_done ?? source.logbook ?? "").trim();
    const remarks = String(source.remarks ?? source.notes ?? "").trim();

    return {
      index: index + 1,
      ok: errors.length === 0,
      errors,
      warnings,
      exists,
      display: {
        student_name: student
          ? student.name || student.full_name || "Unnamed Student"
          : String(source.student_name || source.student_email || "—"),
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
        batch_id: student?.batch_id || student?.batch?.id || null,
        date,
        attendance_date: date,
        status,
        check_in: checkIn.value || null,
        check_out: checkOut.value || null,
        work_done: workDone,
        remarks,
      },
    };
  });
};

const SINGLE_STUDENT_AI_PROMPT = `Generate attendance and daily logbook records for 1 student across multiple dates as ONLY valid JSON (no explanation, no markdown fences).

Schema:
{
  "records": [
    {
      "date": "YYYY-MM-DD",
      "status": "present | absent | late | leave | holiday | excused",
      "check_in": "HH:MM",
      "check_out": "HH:MM",
      "work_done": "Short, specific, professional logbook entry for that day",
      "remarks": ""
    }
  ]
}

Rules:
- Date range: <START_DATE> to <END_DATE> (Skip Sundays or mark as holiday if needed).
- Use 24-hour HH:MM format with slight natural variation (e.g., check_in 09:55-10:10, check_out 15:55-16:15).
- Leave check_in and check_out empty ("") for absent, leave, or holiday.
- Do not include student_name or student_email.
- Write specific, realistic progressive logbook entries in "work_done".

Internship syllabus / topic / notes:
<PASTE YOUR NOTES HERE>`;

const buildAttendanceAiPrompt = (studentLines) => `Create student attendance and logbook records as ONLY valid JSON (no explanation, no markdown fences).

Schema:
{
  "records": [
    {
      "student_email": "student@example.com",
      "student_name": "Student Name",
      "date": "YYYY-MM-DD",
      "status": "present | absent | late | leave | holiday | excused",
      "check_in": "HH:MM",
      "check_out": "HH:MM",
      "work_done": "Clear, professional description of the work completed that day",
      "remarks": ""
    }
  ]
}

Rules:
- Identify every student by the exact "student_email" from the student list below.
- Use 24-hour HH:MM for times. Leave check_in and check_out empty for absent, leave or holiday.
- Write "work_done" as specific, professional logbook entries.
- One record per student per date.

Students (name | email | batch):
${studentLines}

Attendance notes / source data:
<PASTE YOUR NOTES HERE>`;

const ATTENDANCE_ENHANCE_PROMPT = `Improve the "work_done" logbook entries in the following attendance JSON so they are clear, specific and professional.
Do not change students, dates, statuses or times. Keep the exact same schema and keys. Return ONLY valid JSON (no explanation, no markdown fences).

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
  const [records, setRecords] = useState([]);
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [batchFilter, setBatchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkTab, setBulkTab] = useState("multi_student");
  const [bulkOverwrite, setBulkOverwrite] = useState(true);

  const [bulkDate, setBulkDate] = useState(new Date().toISOString().slice(0, 10));
  const [bulkBatch, setBulkBatch] = useState("all");
  const [bulkDefaultIn, setBulkDefaultIn] = useState("10:00");
  const [bulkDefaultOut, setBulkDefaultOut] = useState("16:00");
  const [bulkDefaultWork, setBulkDefaultWork] = useState("");
  const [bulkStudentRows, setBulkStudentRows] = useState([]);

  const [bulkStudentId, setBulkStudentId] = useState("");
  const [bulkStartDate, setBulkStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [bulkEndDate, setBulkEndDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [skipSundays, setSkipSundays] = useState(true);
  const [bulkDateRows, setBulkDateRows] = useState([]);

  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [jsonStudentId, setJsonStudentId] = useState("");
  const [jsonScope, setJsonScope] = useState("filtered");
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
    } catch (err) {
      console.error("Attendance loading error:", err);
      setError(err?.message || "Failed to load attendance data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getBatchName = (id) => {
    const batch = batches.find((b) => String(getId(b)) === String(id));
    return batch?.name || batch?.title || "Unassigned";
  };

  const getStudentById = (id) =>
    students.find((s) => String(getId(s)) === String(id));

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const name = getStudentName(record);
      const email = getStudentEmail(record);
      const studentId = record.student_id || record.student?.id || "";
      const batchId = record.batch_id || record.batch?.id || "";
      const workDone = record.work_done || record.logbook || "";

      const searchable = `${name} ${email} ${studentId} ${workDone}`.toLowerCase();
      const matchesSearch = searchable.includes(search.toLowerCase());

      const matchesDate =
        !dateFilter ||
        String(record.date || record.attendance_date || "").slice(0, 10) ===
          dateFilter;

      const matchesBatch =
        batchFilter === "all" || String(batchId) === batchFilter;

      const matchesStatus =
        statusFilter === "all" || getStatus(record) === statusFilter;

      return matchesSearch && matchesDate && matchesBatch && matchesStatus;
    });
  }, [records, search, dateFilter, batchFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = filteredRecords.length;
    const present = filteredRecords.filter((r) => getStatus(r) === "present").length;
    const absent = filteredRecords.filter((r) => getStatus(r) === "absent").length;
    const late = filteredRecords.filter((r) => getStatus(r) === "late").length;
    const leave = filteredRecords.filter((r) =>
      ["leave", "holiday", "excused"].includes(getStatus(r))
    ).length;

    return {
      total,
      present,
      absent,
      late,
      leave,
      percentage: total ? Math.round((present / total) * 100) : 0,
    };
  }, [filteredRecords]);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const openCreate = () => {
    setEditingRecord(null);
    setForm({
      ...EMPTY_FORM,
      date: dateFilter || new Date().toISOString().slice(0, 10),
    });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditingRecord(record);
    setForm({
      student_id: String(record.student_id || record.student?.id || ""),
      batch_id: String(record.batch_id || record.batch?.id || ""),
      date: String(record.date || record.attendance_date || "").slice(0, 10),
      status: getStatus(record),
      check_in: record.check_in || record.check_in_time || "",
      check_out: record.check_out || record.check_out_time || "",
      work_done: record.work_done || record.logbook || "",
      remarks: record.remarks || record.notes || "",
    });
    setError("");
    setModalOpen(true);
  };

  const buildStudentRows = (selectedBatch, defIn, defOut, defWork) => {
    const list = students.filter(
      (s) =>
        selectedBatch === "all" ||
        String(s.batch_id || s.batch?.id || "") === String(selectedBatch)
    );
    return list.map((s) => ({
      selected: true,
      student_id: String(getId(s)),
      student_name: s.name || s.full_name || "Unnamed Student",
      student_email: s.email || "",
      batch_id: String(s.batch_id || s.batch?.id || ""),
      status: "present",
      check_in: defIn,
      check_out: defOut,
      work_done: defWork,
      remarks: "",
    }));
  };

  const openBulkModal = () => {
    setError("");
    setBulkTab("multi_student");
    setBulkDate(dateFilter || new Date().toISOString().slice(0, 10));
    setBulkBatch("all");
    setBulkStudentRows(
      buildStudentRows("all", bulkDefaultIn, bulkDefaultOut, bulkDefaultWork)
    );
    setBulkDateRows([]);
    setBulkOpen(true);
  };

  const handleBulkBatchChange = (val) => {
    setBulkBatch(val);
    setBulkStudentRows(
      buildStudentRows(val, bulkDefaultIn, bulkDefaultOut, bulkDefaultWork)
    );
  };

  const updateStudentRow = (index, field, value) => {
    setBulkStudentRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const applyAllStudentStatus = (statusVal) => {
    setBulkStudentRows((prev) =>
      prev.map((row) =>
        row.selected
          ? {
              ...row,
              status: statusVal,
              check_in: statusVal === "present" ? bulkDefaultIn : "",
              check_out: statusVal === "present" ? bulkDefaultOut : "",
            }
          : row
      )
    );
  };

  const applyAllStudentWork = () => {
    setBulkStudentRows((prev) =>
      prev.map((row) =>
        row.selected ? { ...row, work_done: bulkDefaultWork } : row
      )
    );
  };

  const handleGenerateDates = () => {
    if (!bulkStudentId) {
      setError("Please select a student first.");
      return;
    }
    const dates = generateDateRange(bulkStartDate, bulkEndDate, skipSundays);
    if (dates.length === 0) {
      setError("Please select a valid date range.");
      return;
    }
    setError("");
    setBulkDateRows(
      dates.map((d) => ({
        date: d,
        status: "present",
        check_in: bulkDefaultIn,
        check_out: bulkDefaultOut,
        work_done: bulkDefaultWork,
        remarks: "",
      }))
    );
  };

  const updateDateRow = (index, field, value) => {
    setBulkDateRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const removeDateRow = (index) => {
    setBulkDateRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    let recordsToSave = [];

    if (bulkTab === "multi_student") {
      if (!bulkDate) {
        setError("Please select a date.");
        return;
      }
      const chosen = bulkStudentRows.filter((r) => r.selected);
      if (chosen.length === 0) {
        setError("Please select at least one student.");
        return;
      }
      recordsToSave = chosen.map((row) => ({
        student_id: row.student_id,
        student_name: row.student_name,
        student_email: row.student_email,
        batch_id: row.batch_id || null,
        date: bulkDate,
        attendance_date: bulkDate,
        status: row.status,
        check_in: row.check_in || null,
        check_out: row.check_out || null,
        work_done: row.work_done.trim(),
        remarks: row.remarks.trim(),
      }));
    } else {
      if (!bulkStudentId) {
        setError("Please select a student.");
        return;
      }
      if (bulkDateRows.length === 0) {
        setError("Generate dates first before saving.");
        return;
      }
      const student = getStudentById(bulkStudentId);
      recordsToSave = bulkDateRows.map((row) => ({
        student_id: bulkStudentId,
        student_name: student?.name || student?.full_name || "",
        student_email: student?.email || "",
        batch_id: student?.batch_id || null,
        date: row.date,
        attendance_date: row.date,
        status: row.status,
        check_in: row.check_in || null,
        check_out: row.check_out || null,
        work_done: row.work_done.trim(),
        remarks: row.remarks.trim(),
      }));
    }

    setSaving(true);
    try {
      const res = await apiPost("/admin/attendance/bulk", {
        overwrite_existing: bulkOverwrite,
        records: recordsToSave,
      });
      setSuccess(
        `Bulk saved: ${res?.inserted_count || 0} inserted, ${
          res?.updated_count || 0
        } updated.`
      );
      setBulkOpen(false);
      await loadData();
    } catch (err) {
      console.error("Bulk attendance error:", err);
      setError(err?.message || "Failed to save bulk attendance.");
    } finally {
      setSaving(false);
    }
  };

  const recordToJson = (record) => ({
    student_id: getRecordStudentId(record),
    student_name: getStudentName(record),
    student_email: getStudentEmail(record),
    batch:
      record.batch_name ||
      record.batch?.name ||
      getBatchName(record.batch_id),
    date: getRecordDate(record),
    status: getStatus(record),
    check_in: record.check_in || record.check_in_time || "",
    check_out: record.check_out || record.check_out_time || "",
    work_done: record.work_done || record.logbook || "",
    remarks: record.remarks || record.notes || "",
  });

  const exportSource = jsonScope === "all" ? records : filteredRecords;

  const buildExportJson = () =>
    JSON.stringify({ records: exportSource.map(recordToJson) }, null, 2);

  const openJsonModal = () => {
    setJsonText("");
    setJsonStudentId("");
    setJsonPreview(null);
    setJsonMsg({ type: "", text: "" });
    setJsonOpen(true);
  };

  const loadRecordsAsJson = () => {
    if (exportSource.length === 0) {
      setJsonMsg({
        type: "error",
        text: "There are no records to export for the selected scope.",
      });
      return;
    }

    setJsonText(buildExportJson());
    setJsonPreview(null);
    setJsonMsg({
      type: "ok",
      text: `${exportSource.length} record(s) loaded as JSON.`,
    });
  };

  const copyEnhancePrompt = async () => {
    if (exportSource.length === 0) {
      setJsonMsg({
        type: "error",
        text: "There are no records to export for the selected scope.",
      });
      return;
    }

    const ok = await copyToClipboard(`${ATTENDANCE_ENHANCE_PROMPT}${buildExportJson()}`);
    setJsonMsg(
      ok
        ? {
            type: "ok",
            text: "Records and enhance prompt copied. Paste them into your AI assistant, then paste the result below.",
          }
        : { type: "error", text: "Copy failed. Please copy the text manually." }
    );
  };

  const copySingleStudentPrompt = async () => {
    const ok = await copyToClipboard(SINGLE_STUDENT_AI_PROMPT);
    setJsonMsg(
      ok
        ? {
            type: "ok",
            text: "1-Student AI prompt copied. Add date range & syllabus notes, paste into AI, select the student below and validate.",
          }
        : { type: "error", text: "Copy failed. Please copy the text manually." }
    );
  };

  const copyCreatePrompt = async () => {
    const studentLines = students
      .map((s) => {
        const name = s.name || s.full_name || "Unnamed Student";
        const batchId = s.batch_id || s.batch?.id || "";
        return `- ${name} | ${s.email || "no email"} | ${
          batchId ? getBatchName(batchId) : "Unassigned"
        }`;
      })
      .join("\n");

    const ok = await copyToClipboard(buildAttendanceAiPrompt(studentLines));
    setJsonMsg(
      ok
        ? {
            type: "ok",
            text: "Multi-student AI prompt with student list copied. Add your notes and paste it into your AI assistant.",
          }
        : { type: "error", text: "Copy failed. Please copy the text manually." }
    );
  };

  const copyJsonBox = async () => {
    const ok = await copyToClipboard(jsonText);
    setJsonMsg(
      ok
        ? { type: "ok", text: "JSON copied to clipboard." }
        : { type: "error", text: "Copy failed. Please copy the text manually." }
    );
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

  const runJsonValidation = (rawText, targetStudentId) => {
    try {
      const rows = parseAttendanceJson(rawText, students, records, targetStudentId);
      const valid = rows.filter((r) => r.ok).length;

      setJsonPreview(rows);
      setJsonMsg({
        type: valid > 0 ? "ok" : "error",
        text:
          valid > 0
            ? `${valid} of ${rows.length} record(s) are valid. Review the preview, then import.`
            : "No valid records were found. Please fix the errors shown in the preview.",
      });
    } catch (err) {
      setJsonPreview(null);
      setJsonMsg({ type: "error", text: `Invalid JSON: ${err.message}` });
    }
  };

  const validateJson = () => {
    runJsonValidation(jsonText, jsonStudentId);
  };

  const handleJsonStudentChange = (newStudentId) => {
    setJsonStudentId(newStudentId);
    if (jsonPreview && jsonText.trim()) {
      runJsonValidation(jsonText, newStudentId);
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
        text: "There is nothing to import. Existing records are skipped unless overwrite is enabled.",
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
        `JSON import completed: ${res?.inserted_count || 0} inserted, ${
          res?.updated_count || 0
        } updated.`
      );
      setJsonOpen(false);
      setJsonText("");
      setJsonStudentId("");
      setJsonPreview(null);
      await loadData();
    } catch (err) {
      console.error("JSON attendance import error:", err);
      setJsonMsg({
        type: "error",
        text: err?.message || "Failed to import attendance records.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.student_id) {
      setError("Please select a student.");
      return;
    }

    if (!form.date) {
      setError("Please select attendance date.");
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
      console.error("Attendance save error:", err);
      setError(err?.message || "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record) => {
    if (!window.confirm(`Delete attendance for ${getStudentName(record)}?`)) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await apiDelete(`/admin/attendance/${getId(record)}`);
      setSuccess("Attendance record deleted.");
      await loadData();
    } catch (err) {
      console.error("Attendance deletion error:", err);
      setError(err?.message || "Failed to delete attendance.");
    }
  };

  const statusBadge = (status) => {
    const value = getStatus({ status });

    const styles = {
      present: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      absent: "bg-red-50 text-red-700 ring-red-200",
      late: "bg-amber-50 text-amber-700 ring-amber-200",
      leave: "bg-blue-50 text-blue-700 ring-blue-200",
      holiday: "bg-purple-50 text-purple-700 ring-purple-200",
      excused: "bg-blue-50 text-blue-700 ring-blue-200",
    };

    return (
      <span
        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${
          styles[value] || "bg-gray-100 text-gray-600 ring-gray-200"
        }`}
      >
        {value}
      </span>
    );
  };

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

  const labelClass = "mb-1.5 block text-sm font-medium text-gray-700";

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">
              Attendance & Logbook
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Track attendance, bulk entries, and daily student work logbooks.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={openJsonModal}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              JSON Import / Export
            </button>

            <button
              onClick={openBulkModal}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              Bulk Attendance
            </button>

            <button
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <span className="text-lg leading-none">+</span>
              Mark Attendance
            </button>
          </div>
        </div>

        {error && !modalOpen && !bulkOpen && !jsonOpen && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
            <button
              onClick={() => setError("")}
              className="ml-3 font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
            <button
              onClick={() => setSuccess("")}
              className="ml-3 font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {[
            { label: "Total Records", value: stats.total, color: "text-indigo-600" },
            { label: "Present", value: stats.present, color: "text-emerald-600" },
            { label: "Absent", value: stats.absent, color: "text-red-600" },
            { label: "Late", value: stats.late, color: "text-amber-600" },
            { label: "Attendance Rate", value: `${stats.percentage}%`, color: "text-blue-600" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5"
            >
              <p className="text-xs font-medium text-gray-500 sm:text-sm">
                {stat.label}
              </p>
              <p className={`mt-2 text-2xl font-bold ${stat.color}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or logbook..."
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
              {batches.map((batch) => (
                <option key={getId(batch)} value={String(getId(batch))}>
                  {batch.name || batch.title || "Unnamed Batch"}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={inputClass}
            >
              <option value="all">All Statuses</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
              <option value="late">Late</option>
              <option value="leave">Leave</option>
              <option value="holiday">Holiday</option>
              <option value="excused">Excused</option>
            </select>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => {
                setSearch("");
                setDateFilter("");
                setBatchFilter("all");
                setStatusFilter("all");
              }}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
            >
              Clear Filters
            </button>

            <button
              onClick={loadData}
              disabled={loading}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-50"
            >
              Refresh Records
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          {loading ? (
            <div className="flex min-h-64 items-center justify-center">
              <div className="text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                <p className="mt-3 text-sm text-gray-500">
                  Loading attendance...
                </p>
              </div>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-100 text-2xl">
                📋
              </div>
              <h3 className="mt-4 font-semibold text-gray-900">
                No attendance records
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                Try changing filters or mark attendance for a student.
              </p>
              <button
                onClick={openCreate}
                className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Mark Attendance
              </button>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left">
                  <thead className="border-b border-gray-100 bg-gray-50">
                    <tr>
                      {[
                        "Student",
                        "Batch",
                        "Date",
                        "In / Out",
                        "Status",
                        "Logbook (Work Done)",
                        "Remarks",
                        "Actions",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="whitespace-nowrap px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-500"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {filteredRecords.map((record) => (
                      <tr
                        key={getId(record)}
                        className="transition hover:bg-gray-50"
                      >
                        <td className="px-5 py-4">
                          <div>
                            <p className="font-semibold text-gray-900">
                              {getStudentName(record)}
                            </p>
                            <p className="mt-0.5 text-xs text-gray-500">
                              {getStudentEmail(record)}
                            </p>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {record.batch_name ||
                            record.batch?.name ||
                            getBatchName(record.batch_id)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-sm text-gray-600">
                          {formatDate(record.date || record.attendance_date)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-sm text-gray-600">
                          {(record.check_in || record.check_in_time || "—") +
                            " / " +
                            (record.check_out || record.check_out_time || "—")}
                        </td>

                        <td className="px-5 py-4">
                          {statusBadge(record.status)}
                        </td>

                        <td className="px-5 py-4">
                          <p
                            title={record.work_done || record.logbook || ""}
                            className="max-w-56 truncate text-sm text-gray-700"
                          >
                            {record.work_done || record.logbook || "—"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="max-w-36 truncate text-sm text-gray-500">
                            {record.remarks || record.notes || "—"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openEdit(record)}
                              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => handleDelete(record)}
                              className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-gray-100 lg:hidden">
                {filteredRecords.map((record) => (
                  <div key={getId(record)} className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700">
                          {getStudentName(record)
                            .split(" ")
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((n) => n[0])
                            .join("")
                            .toUpperCase()}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate font-semibold text-gray-900">
                            {getStudentName(record)}
                          </p>
                          <p className="truncate text-xs text-gray-500">
                            {getStudentEmail(record)}
                          </p>
                        </div>
                      </div>

                      {statusBadge(record.status)}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-gray-50 p-3">
                        <p className="text-xs text-gray-500">Date</p>
                        <p className="mt-1 text-sm font-medium text-gray-800">
                          {formatDate(record.date || record.attendance_date)}
                        </p>
                      </div>

                      <div className="rounded-xl bg-gray-50 p-3">
                        <p className="text-xs text-gray-500">Batch</p>
                        <p className="mt-1 text-sm font-medium text-gray-800">
                          {record.batch_name ||
                            record.batch?.name ||
                            getBatchName(record.batch_id)}
                        </p>
                      </div>

                      <div className="rounded-xl bg-gray-50 p-3">
                        <p className="text-xs text-gray-500">Check In</p>
                        <p className="mt-1 text-sm font-medium text-gray-800">
                          {record.check_in || record.check_in_time || "—"}
                        </p>
                      </div>

                      <div className="rounded-xl bg-gray-50 p-3">
                        <p className="text-xs text-gray-500">Check Out</p>
                        <p className="mt-1 text-sm font-medium text-gray-800">
                          {record.check_out || record.check_out_time || "—"}
                        </p>
                      </div>
                    </div>

                    {(record.work_done || record.logbook) && (
                      <div className="mt-3 rounded-xl bg-indigo-50/60 p-3">
                        <p className="text-xs font-medium text-indigo-700">
                          Logbook / Work Done
                        </p>
                        <p className="mt-1 text-sm text-gray-800">
                          {record.work_done || record.logbook}
                        </p>
                      </div>
                    )}

                    {record.remarks && (
                      <p className="mt-3 text-sm text-gray-500">
                        {record.remarks}
                      </p>
                    )}

                    <div className="mt-4 flex gap-2">
                      <button
                        onClick={() => openEdit(record)}
                        className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => handleDelete(record)}
                        className="flex-1 rounded-xl border border-red-100 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-100 px-4 py-3 text-xs text-gray-500 sm:px-5">
                Showing {filteredRecords.length} of {records.length} records
              </div>
            </>
          )}
        </div>
      </div>

      {jsonOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5">
          <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  JSON Import / Export
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  Import single-student multi-date JSON without student emails, or manage multi-student records.
                </p>
              </div>

              <button
                onClick={() => setJsonOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-xs leading-5 text-indigo-900">
                <p>
                  <span className="font-semibold">1 Student (Multiple Dates):</span> select a target
                  student below, copy the 1-Student AI prompt, paste the date-only JSON, validate,
                  and import. Switch students anytime to reuse the same JSON.
                </p>
                <p className="mt-1">
                  <span className="font-semibold">Multi-Student / Enhance:</span> keep "Use student
                  from JSON", load existing records or copy the multi-student prompt, then validate
                  and import.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-100 bg-white p-3">
                <div className="min-w-[220px] flex-1">
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    Target Student (Optional Override)
                  </label>
                  <select
                    value={jsonStudentId}
                    onChange={(e) => handleJsonStudentChange(e.target.value)}
                    className="w-full rounded-lg border border-indigo-200 bg-indigo-50/40 px-3 py-2 text-xs font-medium text-gray-800 outline-none focus:border-indigo-500"
                  >
                    <option value="">Use student from JSON (Multi-student mode)</option>
                    {students.map((s) => (
                      <option key={getId(s)} value={String(getId(s))}>
                        {s.name || s.full_name || "Unnamed Student"}
                        {s.email ? ` — ${s.email}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end self-end">
                  <button
                    type="button"
                    onClick={copySingleStudentPrompt}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    Copy 1-Student AI Prompt
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={jsonScope}
                  onChange={(e) => setJsonScope(e.target.value)}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs outline-none"
                >
                  <option value="filtered">
                    Current filters ({filteredRecords.length} records)
                  </option>
                  <option value="all">All records ({records.length})</option>
                </select>

                <button
                  type="button"
                  onClick={loadRecordsAsJson}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Load records as JSON
                </button>

                <button
                  type="button"
                  onClick={copyEnhancePrompt}
                  className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  Copy for AI enhance
                </button>

                <button
                  type="button"
                  onClick={copyCreatePrompt}
                  className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  Copy Multi-Student Prompt
                </button>

                <label className="cursor-pointer rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                  Upload .json file
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleJsonFile}
                    className="hidden"
                  />
                </label>
              </div>

              <textarea
                value={jsonText}
                onChange={(e) => {
                  setJsonText(e.target.value);
                  setJsonPreview(null);
                }}
                rows={10}
                spellCheck={false}
                placeholder={
                  jsonStudentId
                    ? '{"records": [{"date": "2026-12-07", "status": "present", "check_in": "10:02", "check_out": "16:05", "work_done": "..."}]}'
                    : '{"records": [{"student_email": "...", "date": "2026-12-07", "status": "present", "check_in": "10:00", "check_out": "16:00", "work_done": "..."}]}'
                }
                className="w-full rounded-xl border border-gray-200 bg-slate-900 px-3.5 py-3 font-mono text-xs text-slate-100 outline-none focus:border-indigo-500"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={validateJson}
                  disabled={!jsonText.trim()}
                  className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Validate & Preview
                </button>

                <button
                  type="button"
                  onClick={copyJsonBox}
                  disabled={!jsonText.trim()}
                  className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Copy JSON
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      jsonText,
                      `attendance-${new Date().toISOString().slice(0, 10)}.json`
                    )
                  }
                  disabled={!jsonText.trim()}
                  className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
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
                  className="rounded-xl px-4 py-2.5 text-sm font-medium text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                >
                  Clear
                </button>
              </div>

              {jsonMsg.text && (
                <div
                  className={`rounded-xl px-3 py-2.5 text-sm ${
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
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-gray-50 px-4 py-2.5 text-xs text-gray-600">
                    <span className="font-semibold text-gray-800">Import preview</span>
                    <span>
                      {validPreviewRows.length} valid ·{" "}
                      {jsonPreview.length - validPreviewRows.length} with errors ·{" "}
                      {validPreviewRows.filter((r) => r.exists).length} existing
                    </span>
                  </div>

                  <div className="max-h-80 overflow-auto">
                    <table className="w-full min-w-[720px] text-left text-xs">
                      <thead className="sticky top-0 bg-white">
                        <tr className="border-b border-gray-100">
                          {["#", "Student", "Date", "Status", "In / Out", "Work done", "Result"].map(
                            (heading) => (
                              <th
                                key={heading}
                                className="px-3 py-2 font-semibold uppercase tracking-wider text-gray-500"
                              >
                                {heading}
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
                            <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                              {row.display.date || "—"}
                            </td>
                            <td className="px-3 py-2 capitalize text-gray-600">
                              {row.display.status || "—"}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                              {(row.display.check_in || "—") +
                                " / " +
                                (row.display.check_out || "—")}
                            </td>
                            <td className="max-w-[220px] truncate px-3 py-2 text-gray-600">
                              <span title={row.display.work_done}>
                                {row.display.work_done || "—"}
                              </span>
                            </td>
                            <td className="px-3 py-2">
                              {!row.ok ? (
                                <span className="font-medium text-red-600">
                                  {row.errors.join("; ")}
                                </span>
                              ) : row.exists ? (
                                <span className="font-medium text-amber-600">
                                  {jsonOverwrite ? "Update" : "Skip (exists)"}
                                </span>
                              ) : (
                                <span className="font-medium text-emerald-600">New</span>
                              )}
                              {row.ok && row.warnings.length > 0 && (
                                <p className="mt-0.5 text-[11px] text-amber-600">
                                  {row.warnings.join("; ")}
                                </p>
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

            <div className="flex flex-col gap-3 border-t border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={jsonOverwrite}
                  onChange={(e) => setJsonOverwrite(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                />
                Overwrite existing records
              </label>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setJsonOpen(false)}
                  disabled={saving}
                  className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={importJsonRecords}
                  disabled={saving || validPreviewRows.length === 0}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? "Importing..."
                    : `Import ${validPreviewRows.length} Record${
                        validPreviewRows.length === 1 ? "" : "s"
                      }`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5">
          <div className="flex max-h-[95vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {editingRecord ? "Edit Attendance" : "Mark Attendance"}
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  Update student attendance and daily work logbook.
                </p>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="overflow-y-auto px-5 py-5 sm:px-6"
            >
              {error && (
                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className={labelClass}>Student *</label>
                  <select
                    required
                    value={form.student_id}
                    onChange={(e) => {
                      const studentId = e.target.value;
                      const student = getStudentById(studentId);

                      setForm((prev) => ({
                        ...prev,
                        student_id: studentId,
                        batch_id: student?.batch_id
                          ? String(student.batch_id)
                          : prev.batch_id,
                      }));
                    }}
                    disabled={!!editingRecord}
                    className={inputClass}
                  >
                    <option value="">Select Student</option>
                    {students.map((student) => (
                      <option key={getId(student)} value={getId(student)}>
                        {student.name || student.full_name || "Unnamed Student"}
                        {student.email ? ` — ${student.email}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Batch</label>
                  <select
                    value={form.batch_id}
                    onChange={(e) => setField("batch_id", e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Unassigned</option>
                    {batches.map((batch) => (
                      <option key={getId(batch)} value={getId(batch)}>
                        {batch.name || batch.title || "Unnamed Batch"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>Attendance Date *</label>
                    <input
                      type="date"
                      required
                      value={form.date}
                      onChange={(e) => setField("date", e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Status *</label>
                    <select
                      required
                      value={form.status}
                      onChange={(e) => setField("status", e.target.value)}
                      className={inputClass}
                    >
                      <option value="present">Present</option>
                      <option value="absent">Absent</option>
                      <option value="late">Late</option>
                      <option value="leave">Leave</option>
                      <option value="holiday">Holiday</option>
                      <option value="excused">Excused</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Check In</label>
                    <input
                      type="time"
                      value={form.check_in}
                      onChange={(e) => setField("check_in", e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Check Out</label>
                    <input
                      type="time"
                      value={form.check_out}
                      onChange={(e) => setField("check_out", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Logbook / Work Done</label>
                  <textarea
                    rows={3}
                    value={form.work_done}
                    onChange={(e) => setField("work_done", e.target.value)}
                    placeholder="What did the student work on today? (e.g., Built HTML form, completed Module 2...)"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Remarks</label>
                  <textarea
                    rows={2}
                    value={form.remarks}
                    onChange={(e) => setField("remarks", e.target.value)}
                    placeholder="Optional remarks..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : editingRecord
                    ? "Update Attendance"
                    : "Mark Attendance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {bulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5">
          <div className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Bulk Attendance & Logbook
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  Mark multiple students for one day or multiple days for one student.
                </p>
              </div>

              <button
                onClick={() => setBulkOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-gray-50 px-5 py-3 sm:px-6">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBulkTab("multi_student");
                    setError("");
                  }}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    bulkTab === "multi_student"
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100"
                  }`}
                >
                  Multiple Students (1 Date)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBulkTab("multi_date");
                    setError("");
                  }}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    bulkTab === "multi_date"
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100"
                  }`}
                >
                  1 Student (Multiple Dates)
                </button>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={bulkOverwrite}
                  onChange={(e) => setBulkOverwrite(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                />
                Overwrite existing records
              </label>
            </div>

            <form
              onSubmit={handleBulkSubmit}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                {error && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                    {error}
                  </div>
                )}

                {bulkTab === "multi_student" ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className={labelClass}>Date *</label>
                        <input
                          type="date"
                          value={bulkDate}
                          onChange={(e) => setBulkDate(e.target.value)}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Filter Batch</label>
                        <select
                          value={bulkBatch}
                          onChange={(e) => handleBulkBatchChange(e.target.value)}
                          className={inputClass}
                        >
                          <option value="all">All Batches</option>
                          {batches.map((b) => (
                            <option key={getId(b)} value={String(getId(b))}>
                              {b.name || b.title || "Unnamed Batch"}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className={labelClass}>Default In / Out</label>
                        <div className="flex gap-2">
                          <input
                            type="time"
                            value={bulkDefaultIn}
                            onChange={(e) => setBulkDefaultIn(e.target.value)}
                            className={inputClass}
                          />
                          <input
                            type="time"
                            value={bulkDefaultOut}
                            onChange={(e) => setBulkDefaultOut(e.target.value)}
                            className={inputClass}
                          />
                        </div>
                      </div>

                      <div>
                        <label className={labelClass}>Common Work Done</label>
                        <div className="flex gap-2">
                          <input
                            value={bulkDefaultWork}
                            onChange={(e) => setBulkDefaultWork(e.target.value)}
                            placeholder="Apply to all..."
                            className={inputClass}
                          />
                          <button
                            type="button"
                            onClick={applyAllStudentWork}
                            className="shrink-0 rounded-xl bg-gray-100 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-200"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => applyAllStudentStatus("present")}
                        className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        Mark All Present
                      </button>
                      <button
                        type="button"
                        onClick={() => applyAllStudentStatus("absent")}
                        className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        Mark All Absent
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBulkStudentRows((prev) =>
                            prev.map((r) => ({ ...r, selected: true }))
                          )
                        }
                        className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-200"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBulkStudentRows((prev) =>
                            prev.map((r) => ({ ...r, selected: false }))
                          )
                        }
                        className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-200"
                      >
                        Deselect All
                      </button>
                    </div>

                    <div className="space-y-2">
                      {bulkStudentRows.length === 0 ? (
                        <p className="py-8 text-center text-sm text-gray-500">
                          No students found in this batch.
                        </p>
                      ) : (
                        bulkStudentRows.map((row, idx) => (
                          <div
                            key={row.student_id}
                            className={`grid grid-cols-1 items-center gap-2 rounded-xl border p-3 sm:grid-cols-12 ${
                              row.selected
                                ? "border-indigo-200 bg-indigo-50/20"
                                : "border-gray-100 bg-gray-50/50 opacity-60"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 sm:col-span-3">
                              <input
                                type="checkbox"
                                checked={row.selected}
                                onChange={(e) =>
                                  updateStudentRow(idx, "selected", e.target.checked)
                                }
                                className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-gray-900">
                                  {row.student_name}
                                </p>
                                <p className="truncate text-xs text-gray-500">
                                  {row.student_email}
                                </p>
                              </div>
                            </div>

                            <div className="sm:col-span-2">
                              <select
                                value={row.status}
                                onChange={(e) =>
                                  updateStudentRow(idx, "status", e.target.value)
                                }
                                className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs text-gray-800"
                              >
                                <option value="present">Present</option>
                                <option value="absent">Absent</option>
                                <option value="late">Late</option>
                                <option value="leave">Leave</option>
                                <option value="holiday">Holiday</option>
                              </select>
                            </div>

                            <div className="flex gap-1.5 sm:col-span-3">
                              <input
                                type="time"
                                value={row.check_in}
                                onChange={(e) =>
                                  updateStudentRow(idx, "check_in", e.target.value)
                                }
                                className="w-full rounded-lg border border-gray-200 bg-white px-2 py-2 text-xs"
                              />
                              <input
                                type="time"
                                value={row.check_out}
                                onChange={(e) =>
                                  updateStudentRow(idx, "check_out", e.target.value)
                                }
                                className="w-full rounded-lg border border-gray-200 bg-white px-2 py-2 text-xs"
                              />
                            </div>

                            <div className="sm:col-span-4">
                              <input
                                value={row.work_done}
                                onChange={(e) =>
                                  updateStudentRow(idx, "work_done", e.target.value)
                                }
                                placeholder="Logbook / Work done today..."
                                className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs text-gray-800"
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="sm:col-span-2">
                        <label className={labelClass}>Select Student *</label>
                        <select
                          value={bulkStudentId}
                          onChange={(e) => setBulkStudentId(e.target.value)}
                          className={inputClass}
                        >
                          <option value="">Choose a student...</option>
                          {students.map((s) => (
                            <option key={getId(s)} value={String(getId(s))}>
                              {s.name || s.full_name || "Unnamed Student"}
                              {s.email ? ` — ${s.email}` : ""}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className={labelClass}>Start Date *</label>
                        <input
                          type="date"
                          value={bulkStartDate}
                          onChange={(e) => setBulkStartDate(e.target.value)}
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>End Date *</label>
                        <input
                          type="date"
                          value={bulkEndDate}
                          onChange={(e) => setBulkEndDate(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-3">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
                        <input
                          type="checkbox"
                          checked={skipSundays}
                          onChange={(e) => setSkipSundays(e.target.checked)}
                          className="h-4 w-4 rounded border-gray-300 text-indigo-600"
                        />
                        Skip Sundays
                      </label>

                      <button
                        type="button"
                        onClick={handleGenerateDates}
                        className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Generate Date Rows
                      </button>
                    </div>

                    <div className="space-y-2">
                      {bulkDateRows.length === 0 ? (
                        <p className="py-8 text-center text-sm text-gray-500">
                          Select a student, choose date range, and click "Generate Date Rows".
                        </p>
                      ) : (
                        bulkDateRows.map((row, idx) => (
                          <div
                            key={row.date}
                            className="grid grid-cols-1 items-center gap-2 rounded-xl border border-gray-200 bg-white p-3 sm:grid-cols-12"
                          >
                            <div className="text-sm font-semibold text-gray-800 sm:col-span-2">
                              {formatDate(row.date)}
                            </div>

                            <div className="sm:col-span-2">
                              <select
                                value={row.status}
                                onChange={(e) =>
                                  updateDateRow(idx, "status", e.target.value)
                                }
                                className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs"
                              >
                                <option value="present">Present</option>
                                <option value="absent">Absent</option>
                                <option value="late">Late</option>
                                <option value="leave">Leave</option>
                                <option value="holiday">Holiday</option>
                              </select>
                            </div>

                            <div className="flex gap-1.5 sm:col-span-3">
                              <input
                                type="time"
                                value={row.check_in}
                                onChange={(e) =>
                                  updateDateRow(idx, "check_in", e.target.value)
                                }
                                className="w-full rounded-lg border border-gray-200 bg-white px-2 py-2 text-xs"
                              />
                              <input
                                type="time"
                                value={row.check_out}
                                onChange={(e) =>
                                  updateDateRow(idx, "check_out", e.target.value)
                                }
                                className="w-full rounded-lg border border-gray-200 bg-white px-2 py-2 text-xs"
                              />
                            </div>

                            <div className="sm:col-span-4">
                              <input
                                value={row.work_done}
                                onChange={(e) =>
                                  updateDateRow(idx, "work_done", e.target.value)
                                }
                                placeholder="Logbook / Work done on this day..."
                                className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-xs"
                              />
                            </div>

                            <div className="flex justify-end sm:col-span-1">
                              <button
                                type="button"
                                onClick={() => removeDateRow(idx)}
                                className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-gray-100 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  disabled={saving}
                  className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Saving Bulk..." : "Save Bulk Attendance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
