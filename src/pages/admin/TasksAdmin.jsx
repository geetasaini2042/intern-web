import React, { useEffect, useState } from "react";
import { apiGet, apiPost, apiPut, apiDelete } from "../../lib/api";

const EMPTY_FORM = {
  title: "",
  description: "",
  instructions: "",
  program_ids: [],
  batch_ids: [],
  task_type: "Assignment",
  submission_type: "text",
  allowed_formats: "",
  max_file_size: "10",
  multiple_files: false,
  submission_required: true,
  code_language: "",
  starter_code: "",
  requirements: "",
  resources: "",
  grading_criteria: "",
  start_date: "",
  due_date: "",
  allow_late_submission: false,
  late_days: "0",
  allow_resubmission: true,
  max_attempts: "3",
  estimated_hours: "",
  difficulty: "Medium",
  max_marks: "",
  status: "active",
};

const getId = (item) => item?.id || item?._id || "";

const getTaskTitle = (task) => task?.title || task?.name || "Untitled Task";

const normalizeList = (res, key) => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.[key])) return res[key];
  if (Array.isArray(res?.items)) return res.items;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.[key])) return res.data[key];
  return [];
};

const toDateInput = (value) => {
  if (!value) return "";
  return String(value).slice(0, 10);
};

const listToText = (list) => {
  if (!Array.isArray(list)) return "";
  return list
    .map((item) =>
      typeof item === "string"
        ? item
        : item.title || item.text || item.name || ""
    )
    .filter(Boolean)
    .join("\n");
};

const resourcesToText = (list) => {
  if (!Array.isArray(list)) return "";
  return list
    .map((item) => {
      if (typeof item === "string") return item;
      return `${item.title || item.name || ""}|${item.url || item.link || ""}|${item.type || "Link"}`;
    })
    .join("\n");
};

const parseResources = (value) => {
  return String(value || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((p) => p.trim());
      return {
        title: parts[0] || "Resource",
        url: parts[1] || "",
        type: parts[2] || "Link",
      };
    });
};

const formatsToText = (val, fallback) => {
  const target = val ?? fallback;
  if (Array.isArray(target)) return target.join(", ");
  return target ? String(target) : "";
};

const idOf = (value) =>
  value && typeof value === "object" ? String(getId(value) || "") : String(value || "");

const getBatchProgramId = (batch) =>
  idOf(batch?.program_id || batch?.programId || batch?.program);

// A task can belong to many (program, batch) pairs.
const getTaskTargets = (task) => {
  if (Array.isArray(task?.targets) && task.targets.length) {
    return task.targets.map((t) => ({
      program_id: idOf(t.program_id),
      batch_id: idOf(t.batch_id),
    }));
  }

  const programId = idOf(task?.program_id || task?.programId || task?.program);
  const batchId = idOf(task?.batch_id || task?.batchId || task?.batch);

  return programId || batchId
    ? [{ program_id: programId, batch_id: batchId }]
    : [];
};

const SUBMISSION_TYPES = [
  { value: "text", label: "Text Answer", description: "Written answer or explanation" },
  { value: "code", label: "Code", description: "Programming code submission" },
  { value: "image", label: "Image", description: "Image upload" },
  { value: "pdf", label: "PDF Document", description: "PDF file submission" },
  { value: "file", label: "File Upload", description: "Any allowed document/file" },
  { value: "link", label: "Website / Link", description: "URL submission" },
  { value: "github", label: "GitHub Repository", description: "Repository link" },
  { value: "multiple", label: "Multiple Formats", description: "Text, files, links etc." },
];

const LANGUAGES = [
  "Python",
  "Java",
  "C",
  "C++",
  "JavaScript",
  "TypeScript",
  "HTML/CSS",
  "PHP",
  "SQL",
  "Bash",
  "Other",
];

const TASK_TYPES = ["Assignment", "Quiz", "Practical", "Report", "Presentation", "Other"];
const DIFFICULTIES = ["Easy", "Medium", "Hard", "Advanced"];
const STATUSES = ["draft", "active", "inactive", "completed"];

/* ----------------------------------
   FORM <-> JSON HELPERS
   Used by the JSON import / export tools so an admin can
   generate a task with AI, or send a saved task to AI to enhance.
---------------------------------- */

// Saved task (from API) -> form state
const taskToForm = (task) => {
  const targets = getTaskTargets(task);
  const config = task.submission_config || {};
  const settings = task.settings || {};

  return {
    ...EMPTY_FORM,
    title: task.title || task.name || "",
    description: task.description || "",
    instructions: task.instructions || "",
    program_ids: [...new Set(targets.map((t) => t.program_id).filter(Boolean))],
    batch_ids: [...new Set(targets.map((t) => t.batch_id).filter(Boolean))],
    task_type: task.task_type || task.type || "Assignment",
    submission_type: task.submission_type || config.type || "text",
    allowed_formats: formatsToText(task.allowed_formats, config.allowed_formats),
    max_file_size: String(task.max_file_size || config.max_file_size || 10),
    multiple_files: Boolean(task.multiple_files ?? config.multiple_files ?? false),
    submission_required: Boolean(
      task.submission_required ?? config.required ?? true
    ),
    code_language:
      task.code_language || config.code_language || config.language || "",
    starter_code: task.starter_code || config.starter_code || "",
    requirements: listToText(task.requirements || task.checklist || []),
    resources: resourcesToText(task.resources || task.attachments || []),
    grading_criteria: listToText(task.grading_criteria || task.rubric || []),
    start_date: toDateInput(task.start_date),
    due_date: toDateInput(task.due_date || task.deadline),
    allow_late_submission: Boolean(
      task.allow_late_submission ?? settings.allow_late_submission ?? false
    ),
    late_days: String(task.late_days ?? settings.late_days ?? 0),
    allow_resubmission: Boolean(
      task.allow_resubmission ?? settings.allow_resubmission ?? true
    ),
    max_attempts: String(task.max_attempts ?? settings.max_attempts ?? 3),
    estimated_hours:
      task.estimated_hours != null ? String(task.estimated_hours) : "",
    difficulty: task.difficulty || "Medium",
    max_marks:
      task.max_marks != null
        ? String(task.max_marks)
        : task.marks != null
        ? String(task.marks)
        : "",
    status: task.status || "active",
  };
};

const splitLines = (value) =>
  String(value || "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

// Form state -> clean, AI-friendly JSON (no programs / batches / ids)
const formToJson = (form) => ({
  title: form.title,
  description: form.description,
  instructions: form.instructions,
  task_type: form.task_type,
  difficulty: form.difficulty,
  estimated_hours: form.estimated_hours === "" ? null : Number(form.estimated_hours),
  submission_type: form.submission_type,
  allowed_formats: String(form.allowed_formats || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean),
  max_file_size: Number(form.max_file_size) || 10,
  multiple_files: Boolean(form.multiple_files),
  submission_required: Boolean(form.submission_required),
  code_language: form.code_language || "",
  starter_code: form.starter_code || "",
  requirements: splitLines(form.requirements),
  resources: parseResources(form.resources),
  grading_criteria: splitLines(form.grading_criteria),
  start_date: form.start_date || "",
  due_date: form.due_date || "",
  allow_late_submission: Boolean(form.allow_late_submission),
  late_days: Number(form.late_days) || 0,
  allow_resubmission: Boolean(form.allow_resubmission),
  max_attempts: Number(form.max_attempts) || 1,
  max_marks: form.max_marks === "" ? null : Number(form.max_marks),
  status: form.status,
});

const TASK_AI_PROMPT = `Create a student task / assignment as ONLY valid JSON (no explanation, no markdown fences).
Schema:
{
  "title": "Task title",
  "description": "Short overview",
  "instructions": "Detailed step-by-step instructions",
  "task_type": "Assignment | Quiz | Practical | Report | Presentation | Other",
  "difficulty": "Easy | Medium | Hard | Advanced",
  "estimated_hours": 4,
  "submission_type": "text | code | image | pdf | file | link | github | multiple",
  "allowed_formats": [".pdf", ".zip"],
  "max_file_size": 10,
  "multiple_files": false,
  "submission_required": true,
  "code_language": "Python | Java | C | C++ | JavaScript | TypeScript | HTML/CSS | PHP | SQL | Bash | Other",
  "starter_code": "",
  "requirements": ["requirement 1", "requirement 2"],
  "resources": [{ "title": "", "url": "https://...", "type": "Link | Video | Documentation" }],
  "grading_criteria": ["Code correctness - 40", "Design - 20"],
  "start_date": "YYYY-MM-DD",
  "due_date": "YYYY-MM-DD",
  "allow_late_submission": false,
  "late_days": 0,
  "allow_resubmission": true,
  "max_attempts": 3,
  "max_marks": 100,
  "status": "draft | active | inactive | completed"
}
Rules: use only these keys. Leave unused fields empty. "code_language" is needed only for code submissions.
Topic: <WRITE YOUR TOPIC HERE>`;

const TASK_ENHANCE_PROMPT = `Improve and enhance the following task JSON: make the title, description, instructions, requirements and grading criteria clearer, more detailed and professional.
Keep the exact same schema and keys. Return ONLY valid JSON (no explanation, no markdown fences).

JSON:
`;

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

const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

const safeFileName = (value) =>
  String(value || "task")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "task";

// Parse pasted JSON -> { patch, warnings }
const parseTaskJson = (text) => {
  const cleaned = String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();

  let data = JSON.parse(cleaned);
  const warnings = [];

  if (Array.isArray(data)) {
    if (data.length === 0) throw new Error("JSON array khali hai.");
    if (data.length > 1) warnings.push("Array me kai tasks the, sirf pehla use hua.");
    data = data[0];
  }

  if (data?.task && typeof data.task === "object") data = data.task;

  if (!data || typeof data !== "object") {
    throw new Error("Ek task ka JSON object chahiye.");
  }

  const has = (key) => data[key] !== undefined && data[key] !== null;
  const patch = {};

  const text_ = (key, target = key) => {
    if (has(key)) patch[target] = String(data[key]);
  };

  const pickFrom = (key, options, { fallback } = {}) => {
    if (!has(key)) return;
    const match = options.find(
      (o) => o.toLowerCase() === String(data[key]).trim().toLowerCase()
    );
    if (match) patch[key] = match;
    else if (fallback) {
      patch[key] = fallback;
      warnings.push(`"${key}" ki value "${data[key]}" nahi mili, "${fallback}" set hua.`);
    } else {
      warnings.push(`"${key}" ki value "${data[key]}" valid nahi hai, skip hua.`);
    }
  };

  const num = (key) => {
    if (!has(key) || data[key] === "") return;
    const value = Number(data[key]);
    if (Number.isFinite(value)) patch[key] = String(value);
    else warnings.push(`"${key}" number hona chahiye, skip hua.`);
  };

  const bool = (key) => {
    if (!has(key)) return;
    patch[key] = data[key] === true || String(data[key]).toLowerCase() === "true";
  };

  const multiline = (key) => {
    if (!has(key)) return;
    patch[key] = Array.isArray(data[key]) ? listToText(data[key]) : String(data[key]);
  };

  text_("title");
  text_("description");
  text_("instructions");
  text_("starter_code");

  pickFrom("task_type", TASK_TYPES, { fallback: "Other" });
  pickFrom("difficulty", DIFFICULTIES);
  pickFrom("status", STATUSES);
  pickFrom("code_language", LANGUAGES, { fallback: "Other" });

  if (has("submission_type")) {
    const match = SUBMISSION_TYPES.find(
      (t) => t.value === String(data.submission_type).trim().toLowerCase()
    );
    if (match) patch.submission_type = match.value;
    else warnings.push(`"submission_type" valid nahi hai, skip hua.`);
  }

  if (has("allowed_formats")) {
    patch.allowed_formats = Array.isArray(data.allowed_formats)
      ? data.allowed_formats.join(", ")
      : String(data.allowed_formats);
  }

  multiline("requirements");
  multiline("grading_criteria");

  if (has("resources")) {
    patch.resources = Array.isArray(data.resources)
      ? resourcesToText(data.resources)
      : String(data.resources);
  }

  num("estimated_hours");
  num("max_file_size");
  num("late_days");
  num("max_attempts");
  num("max_marks");

  bool("multiple_files");
  bool("submission_required");
  bool("allow_late_submission");
  bool("allow_resubmission");

  if (has("start_date")) patch.start_date = toDateInput(data.start_date);
  if (has("due_date") || has("deadline")) {
    patch.due_date = toDateInput(data.due_date ?? data.deadline);
  }

  return { patch, warnings };
};

export default function TasksAdmin() {
  const [tasks, setTasks] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [batches, setBatches] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [programFilter, setProgramFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [submissionFilter, setSubmissionFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // JSON import / export (inside the task modal)
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [jsonMsg, setJsonMsg] = useState({ type: "", text: "" });

  // Saved-task JSON viewer
  const [viewTask, setViewTask] = useState(null);
  const [viewMode, setViewMode] = useState("clean");
  const [viewMsg, setViewMsg] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [taskRes, programRes, batchRes] = await Promise.allSettled([
        apiGet("/admin/tasks"),
        apiGet("/admin/programs"),
        apiGet("/admin/batches"),
      ]);

      const errors = [];

      if (taskRes.status === "fulfilled") {
        setTasks(normalizeList(taskRes.value, "tasks"));
      } else {
        console.error("Tasks API error:", taskRes.reason);
        errors.push(taskRes.reason?.message || "Failed to load tasks");
      }

      if (programRes.status === "fulfilled") {
        setPrograms(normalizeList(programRes.value, "programs"));
      } else {
        console.error("Programs API error:", programRes.reason);
        errors.push(programRes.reason?.message || "Failed to load programs");
      }

      if (batchRes.status === "fulfilled") {
        setBatches(normalizeList(batchRes.value, "batches"));
      } else {
        console.error("Batches API error:", batchRes.reason);
        errors.push(batchRes.reason?.message || "Failed to load batches");
      }

      if (errors.length) {
        setError(errors[0]);
      }
    } catch (err) {
      console.error("Tasks loading error:", err);
      setError(err?.message || "Unable to load tasks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getProgramName = (programId) => {
    if (programId && typeof programId === "object") {
      return programId.name || programId.title || "Unknown Program";
    }

    const program = programs.find(
      (p) => String(getId(p)) === String(programId)
    );

    return program?.name || program?.title || "Unknown Program";
  };

  const getBatchName = (batchId) => {
    if (batchId && typeof batchId === "object") {
      return batchId.name || batchId.title || "Unknown Batch";
    }

    const batch = batches.find(
      (b) => String(getId(b)) === String(batchId)
    );

    return batch?.name || batch?.title || "Unknown Batch";
  };

  // Unique names across all targets of a task
  const getTaskProgramNames = (task) =>
    [...new Set(getTaskTargets(task).map((t) => getProgramName(t.program_id)))];

  const getTaskBatchNames = (task) =>
    [...new Set(getTaskTargets(task).map((t) => getBatchName(t.batch_id)))];

  const filterBatches = batches.filter((batch) => {
    if (!programFilter) return true;
    return getBatchProgramId(batch) === String(programFilter);
  });

  const filteredTasks = tasks.filter((task) => {
    const query = search.toLowerCase();
    const targets = getTaskTargets(task);

    const matchesSearch =
      getTaskTitle(task).toLowerCase().includes(query) ||
      (task.description || "").toLowerCase().includes(query) ||
      getTaskProgramNames(task).some((n) => n.toLowerCase().includes(query)) ||
      getTaskBatchNames(task).some((n) => n.toLowerCase().includes(query));

    const matchesProgram =
      !programFilter ||
      targets.some((t) => String(t.program_id) === String(programFilter));

    const matchesBatch =
      !batchFilter ||
      targets.some((t) => String(t.batch_id) === String(batchFilter));

    const matchesStatus =
      !statusFilter ||
      String(task.status || "active").toLowerCase() ===
        statusFilter.toLowerCase();

    const matchesSubmission =
      !submissionFilter ||
      String(task.submission_type || "text").toLowerCase() ===
        submissionFilter.toLowerCase();

    return (
      matchesSearch &&
      matchesProgram &&
      matchesBatch &&
      matchesStatus &&
      matchesSubmission
    );
  });

  const activeCount = tasks.filter(
    (task) => String(task.status || "active").toLowerCase() === "active"
  ).length;

  const draftCount = tasks.filter(
    (task) => String(task.status || "").toLowerCase() === "draft"
  ).length;

  const submissionCount = tasks.filter((task) => task.submission_type).length;

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, program_ids: [], batch_ids: [] });
    setError("");
    setJsonOpen(false);
    setJsonText("");
    setJsonMsg({ type: "", text: "" });
    setModalOpen(true);
  };

  // withJson = true -> opens the JSON tools with the saved task already loaded
  const openEdit = (task, withJson = false) => {
    const nextForm = taskToForm(task);

    setEditing(task);
    setForm(nextForm);
    setError("");
    setJsonMsg({ type: "", text: "" });

    if (withJson) {
      setJsonText(JSON.stringify(formToJson(nextForm), null, 2));
      setJsonOpen(true);
    } else {
      setJsonText("");
      setJsonOpen(false);
    }

    setModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // ---- Program / Batch multi-select ----

  const toggleProgram = (programId) => {
    const pid = String(programId);

    setForm((prev) => {
      const selected = prev.program_ids.includes(pid);

      if (selected) {
        // remove program and all its batches
        const programBatchIds = batches
          .filter((b) => getBatchProgramId(b) === pid)
          .map((b) => String(getId(b)));

        return {
          ...prev,
          program_ids: prev.program_ids.filter((x) => x !== pid),
          batch_ids: prev.batch_ids.filter((x) => !programBatchIds.includes(x)),
        };
      }

      return { ...prev, program_ids: [...prev.program_ids, pid] };
    });
  };

  const toggleBatch = (batchId) => {
    const bid = String(batchId);

    setForm((prev) => ({
      ...prev,
      batch_ids: prev.batch_ids.includes(bid)
        ? prev.batch_ids.filter((x) => x !== bid)
        : [...prev.batch_ids, bid],
    }));
  };

  const toggleAllBatchesOfProgram = (programId) => {
    const pid = String(programId);

    const ids = batches
      .filter((b) => getBatchProgramId(b) === pid)
      .map((b) => String(getId(b)));

    setForm((prev) => {
      const allSelected = ids.every((id) => prev.batch_ids.includes(id));

      return {
        ...prev,
        batch_ids: allSelected
          ? prev.batch_ids.filter((x) => !ids.includes(x))
          : [...new Set([...prev.batch_ids, ...ids])],
      };
    });
  };

  /* ----------------------------------
     JSON IMPORT / EXPORT HANDLERS
  ---------------------------------- */

  const applyJson = () => {
    try {
      const { patch, warnings } = parseTaskJson(jsonText);
      const count = Object.keys(patch).length;

      if (count === 0) {
        setJsonMsg({
          type: "error",
          text: "JSON me koi recognised field nahi mila.",
        });
        return;
      }

      setForm((prev) => ({ ...prev, ...patch }));

      const base = `${count} field(s) form me bhar gaye. Programs / Batches khud select karo, phir Save karo.`;
      setJsonMsg({
        type: "ok",
        text: warnings.length ? `${base}\n${warnings.join("\n")}` : base,
      });
    } catch (err) {
      setJsonMsg({ type: "error", text: `Invalid JSON: ${err.message}` });
    }
  };

  const loadFormAsJson = () => {
    setJsonText(JSON.stringify(formToJson(form), null, 2));
    setJsonMsg({ type: "ok", text: "Current form ka JSON load ho gaya." });
  };

  const handleJsonFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => setJsonText(String(reader.result || ""));
    reader.readAsText(file);
    e.target.value = "";
  };

  const copyCreatePrompt = async () => {
    const ok = await copyToClipboard(TASK_AI_PROMPT);
    setJsonMsg(
      ok
        ? { type: "ok", text: "AI prompt copy ho gaya. Topic likhkar AI me paste karo." }
        : { type: "error", text: "Copy nahi hua, manually copy karo." }
    );
  };

  const copyEnhancePrompt = async () => {
    const json = JSON.stringify(formToJson(form), null, 2);
    const ok = await copyToClipboard(`${TASK_ENHANCE_PROMPT}${json}`);
    setJsonMsg(
      ok
        ? {
            type: "ok",
            text: "Current task + enhance prompt copy ho gaya. AI me paste karo, result yahan wapas paste karo.",
          }
        : { type: "error", text: "Copy nahi hua, manually copy karo." }
    );
  };

  const copyJsonBox = async () => {
    const ok = await copyToClipboard(jsonText);
    setJsonMsg(
      ok
        ? { type: "ok", text: "JSON copy ho gaya." }
        : { type: "error", text: "Copy nahi hua, manually copy karo." }
    );
  };

  /* ----------------------------------
     SAVED TASK JSON VIEWER
  ---------------------------------- */

  const openJsonView = (task) => {
    setViewTask(task);
    setViewMode("clean");
    setViewMsg("");
  };

  const getViewJson = () => {
    if (!viewTask) return "";
    return viewMode === "raw"
      ? JSON.stringify(viewTask, null, 2)
      : JSON.stringify(formToJson(taskToForm(viewTask)), null, 2);
  };

  const copyViewJson = async () => {
    const ok = await copyToClipboard(getViewJson());
    setViewMsg(ok ? "JSON copy ho gaya." : "Copy nahi hua, manually select karke copy karo.");
  };

  const copyViewForAi = async () => {
    const json = JSON.stringify(formToJson(taskToForm(viewTask)), null, 2);
    const ok = await copyToClipboard(`${TASK_ENHANCE_PROMPT}${json}`);
    setViewMsg(
      ok
        ? "Enhance prompt + task JSON copy ho gaya. AI me paste karo."
        : "Copy nahi hua, manually select karke copy karo."
    );
  };

  const downloadViewJson = () => {
    downloadTextFile(
      getViewJson(),
      `${safeFileName(getTaskTitle(viewTask))}${viewMode === "raw" ? "-raw" : ""}.json`
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!form.title.trim()) {
      setError("Task title is required.");
      return;
    }

    if (form.program_ids.length === 0) {
      setError("Please select at least one program.");
      return;
    }

    if (form.batch_ids.length === 0) {
      setError("Please select at least one batch.");
      return;
    }

    if (form.start_date && form.due_date && form.start_date > form.due_date) {
      setError("Due date cannot be earlier than the start date.");
      return;
    }

    if (
      ["image", "pdf", "file", "multiple"].includes(form.submission_type) &&
      Number(form.max_file_size) <= 0
    ) {
      setError("Maximum file size must be greater than zero.");
      return;
    }

    if (form.submission_type === "code" && !form.code_language) {
      setError("Please select a programming language.");
      return;
    }

    // Build (program, batch) targets from the selected batches
    const targets = form.batch_ids
      .map((batchId) => {
        const batch = batches.find((b) => String(getId(b)) === String(batchId));
        const programId = getBatchProgramId(batch);

        return { program_id: programId, batch_id: String(batchId) };
      })
      .filter((t) => t.program_id && form.program_ids.includes(t.program_id));

    if (targets.length === 0) {
      setError("Selected batches do not belong to the selected programs.");
      return;
    }

    setSaving(true);
    setError("");

    const allowedFormats = String(form.allowed_formats || "")
      .split(",")
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean)
      .map((x) => (x.startsWith(".") ? x : `.${x}`));

    const requirements = String(form.requirements || "")
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);

    const resources = parseResources(form.resources);

    const gradingCriteria = String(form.grading_criteria || "")
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);

    const payload = {
      title: form.title.trim(),
      description: form.description,
      instructions: form.instructions,
      targets,
      program_id: targets[0].program_id,
      batch_id: targets[0].batch_id,
      task_type: form.task_type,
      submission_type: form.submission_type,
      submission_config: {
        type: form.submission_type,
        allowed_formats: allowedFormats,
        max_file_size: Number(form.max_file_size) || 10,
        multiple_files: form.multiple_files,
        required: form.submission_required,
        language: form.code_language || null,
        code_language: form.code_language || null,
        starter_code: form.starter_code || null,
      },
      allowed_formats: allowedFormats,
      max_file_size: Number(form.max_file_size) || 10,
      multiple_files: form.multiple_files,
      submission_required: form.submission_required,
      code_language: form.code_language || null,
      starter_code: form.starter_code || null,
      requirements,
      checklist: requirements,
      resources,
      grading_criteria: gradingCriteria,
      rubric: gradingCriteria,
      start_date: form.start_date || null,
      due_date: form.due_date || null,
      allow_late_submission: form.allow_late_submission,
      late_days: Number(form.late_days) || 0,
      allow_resubmission: form.allow_resubmission,
      max_attempts: Number(form.max_attempts) || 1,
      settings: {
        allow_late_submission: form.allow_late_submission,
        late_days: Number(form.late_days) || 0,
        allow_resubmission: form.allow_resubmission,
        max_attempts: Number(form.max_attempts) || 1,
      },
      estimated_hours:
        form.estimated_hours === "" ? null : Number(form.estimated_hours),
      difficulty: form.difficulty,
      max_marks: form.max_marks === "" ? null : Number(form.max_marks),
      status: form.status,
    };

    try {
      if (editing) {
        await apiPut(`/admin/tasks/${getId(editing)}`, payload);
        setNotice(`Task updated for ${targets.length} batch(es).`);
      } else {
        await apiPost("/admin/tasks", payload);
        setNotice(`Task created for ${targets.length} batch(es).`);
      }

      setModalOpen(false);
      setEditing(null);
      setForm({ ...EMPTY_FORM, program_ids: [], batch_ids: [] });
      await loadData();
    } catch (err) {
      console.error("Task save error:", err);
      setError(err?.message || "Unable to save task.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (task) => {
    const count = getTaskTargets(task).length;

    if (
      !window.confirm(
        `Delete "${getTaskTitle(task)}"${
          count > 1 ? ` from all ${count} batches` : ""
        }?`
      )
    )
      return;

    try {
      await apiDelete(`/admin/tasks/${getId(task)}`);
      setNotice("Task deleted successfully.");
      await loadData();
    } catch (err) {
      console.error("Task delete error:", err);
      setError(err?.message || "Unable to delete task.");
    }
  };

  const isOverdue = (task) => {
    const dueDate = task.due_date || task.deadline;
    if (!dueDate) return false;

    return (
      new Date(dueDate).getTime() < new Date().setHours(0, 0, 0, 0) &&
      String(task.status).toLowerCase() !== "completed"
    );
  };

  const submissionLabel = (type) =>
    SUBMISSION_TYPES.find((t) => t.value === type)?.label || type || "Text";

  const showFileSettings = ["image", "pdf", "file", "multiple"].includes(
    form.submission_type
  );

  const showCodeSettings = ["code", "multiple"].includes(form.submission_type);

  const showLinkSettings = ["link", "github", "multiple"].includes(
    form.submission_type
  );

  const showTextSettings = ["text", "multiple"].includes(form.submission_type);

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Tasks & Assignments
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create, configure, assign and manage student tasks.
            </p>
          </div>

          <button
            onClick={openCreate}
            className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            + Create Task
          </button>
        </div>

        {notice && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {notice}
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}

        {error && !modalOpen && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Tasks" value={tasks.length} color="indigo" />
          <StatCard title="Active Tasks" value={activeCount} color="emerald" />
          <StatCard title="Draft Tasks" value={draftCount} color="amber" />
          <StatCard
            title="Configured Tasks"
            value={submissionCount}
            color="blue"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />

            <select
              value={programFilter}
              onChange={(e) => {
                setProgramFilter(e.target.value);
                setBatchFilter("");
              }}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
            >
              <option value="">All Programs</option>
              {programs.map((program) => (
                <option key={getId(program)} value={getId(program)}>
                  {program.name || program.title}
                </option>
              ))}
            </select>

            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
            >
              <option value="">All Batches</option>
              {filterBatches.map((batch) => (
                <option key={getId(batch)} value={getId(batch)}>
                  {batch.name || batch.title}
                </option>
              ))}
            </select>

            <select
              value={submissionFilter}
              onChange={(e) => setSubmissionFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
            >
              <option value="">All Submission Types</option>
              {SUBMISSION_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="draft">Draft</option>
              <option value="completed">Completed</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <button
            onClick={() => {
              setSearch("");
              setProgramFilter("");
              setBatchFilter("");
              setStatusFilter("");
              setSubmissionFilter("");
            }}
            className="mt-3 text-xs font-medium text-indigo-600 hover:text-indigo-800"
          >
            Clear filters
          </button>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white py-20 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
            <p className="mt-4 text-sm text-slate-500">Loading tasks...</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-lg font-bold text-indigo-600">
              T
            </div>

            <h3 className="mt-4 font-semibold text-slate-900">
              {search ||
              programFilter ||
              batchFilter ||
              statusFilter ||
              submissionFilter
                ? "No tasks found"
                : "No tasks created yet"}
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Create a task and configure its submission requirements.
            </p>

            {!search &&
              !programFilter &&
              !batchFilter &&
              !statusFilter &&
              !submissionFilter && (
                <button
                  onClick={openCreate}
                  className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Create your first task
                </button>
              )}
          </div>
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      {[
                        "Task",
                        "Program",
                        "Batch",
                        "Type",
                        "Submission",
                        "Deadline",
                        "Marks",
                        "Status",
                        "Actions",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredTasks.map((task) => (
                      <tr
                        key={getId(task)}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <div className="font-semibold text-slate-900">
                            {getTaskTitle(task)}
                          </div>
                          <div className="mt-1 max-w-xs truncate text-xs text-slate-500">
                            {task.description || "No description"}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <ChipList items={getTaskProgramNames(task)} />
                        </td>

                        <td className="px-5 py-4">
                          <ChipList items={getTaskBatchNames(task)} />
                        </td>

                        <td className="px-5 py-4">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                            {task.task_type || task.type || "Assignment"}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                            {submissionLabel(task.submission_type)}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-sm">
                          <span
                            className={
                              isOverdue(task)
                                ? "font-medium text-red-600"
                                : "text-slate-600"
                            }
                          >
                            {task.due_date || task.deadline || "No deadline"}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-sm text-slate-600">
                          {task.max_marks ?? task.marks ?? "—"}
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge status={task.status || "active"} />
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => openJsonView(task)}
                              title="View saved JSON"
                              className="rounded-lg border border-indigo-100 px-3 py-2 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                            >
                              JSON
                            </button>

                            <button
                              onClick={() => openEdit(task)}
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => handleDelete(task)}
                              className="rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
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
            </div>

            <div className="grid grid-cols-1 gap-4 md:hidden">
              {filteredTasks.map((task) => (
                <div
                  key={getId(task)}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {getTaskTitle(task)}
                      </h3>
                      <p className="mt-1 text-sm text-indigo-600">
                        {getTaskProgramNames(task).join(", ")}
                      </p>
                    </div>

                    <StatusBadge status={task.status || "active"} />
                  </div>

                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    {task.description || "No description available."}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                      {task.task_type || "Assignment"}
                    </span>
                    <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs text-blue-700">
                      {submissionLabel(task.submission_type)}
                    </span>
                    {getTaskBatchNames(task).map((name) => (
                      <span
                        key={name}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600"
                      >
                        {name}
                      </span>
                    ))}
                    {task.max_marks != null && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                        {task.max_marks} Marks
                      </span>
                    )}
                  </div>

                  <div className="mt-3 rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Deadline</p>
                    <p
                      className={`mt-1 text-sm font-semibold ${
                        isOverdue(task) ? "text-red-600" : "text-slate-800"
                      }`}
                    >
                      {task.due_date || task.deadline || "No deadline"}
                    </p>
                  </div>

                  <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                    <button
                      onClick={() => openJsonView(task)}
                      className="flex-1 rounded-xl border border-indigo-100 py-2.5 text-sm font-medium text-indigo-600 hover:bg-indigo-50"
                    >
                      JSON
                    </button>

                    <button
                      onClick={() => openEdit(task)}
                      className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => handleDelete(task)}
                      className="flex-1 rounded-xl border border-red-100 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ----------------------------------
          SAVED TASK JSON VIEWER
      ---------------------------------- */}

      {viewTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-5">
          <div className="my-auto flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-slate-900">
                  Saved JSON · {getTaskTitle(viewTask)}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Copy karke AI se enhance karwao, phir Edit → JSON Import me paste karo.
                </p>
              </div>

              <button
                onClick={() => setViewTask(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xl text-slate-400 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3">
              <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
                {[
                  { id: "clean", label: "AI-ready JSON" },
                  { id: "raw", label: "Raw saved data" },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setViewMode(mode.id);
                      setViewMsg("");
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                      viewMode === mode.id
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={copyViewJson}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Copy JSON
              </button>

              <button
                type="button"
                onClick={copyViewForAi}
                className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
              >
                Copy with AI prompt
              </button>

              <button
                type="button"
                onClick={downloadViewJson}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Download
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {viewMsg && (
                <div className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                  {viewMsg}
                </div>
              )}

              <pre className="max-h-[50vh] overflow-auto rounded-xl bg-slate-900 p-4 text-xs leading-5 text-slate-100">
                {getViewJson()}
              </pre>

              {viewMode === "clean" && (
                <p className="mt-3 text-xs text-slate-500">
                  Isme programs, batches aur IDs nahi hote, taaki AI sirf task content improve
                  kare. Programs / Batches edit me alag se select hote hain.
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setViewTask(null)}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  const task = viewTask;
                  setViewTask(null);
                  openEdit(task, true);
                }}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Edit with JSON
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------
          TASK MODAL
      ---------------------------------- */}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-5">
          <div className="my-auto w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editing ? "Edit Task" : "Create Task"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Configure task, submission, evaluation and student settings
                </p>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-slate-400 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="max-h-[85vh] space-y-6 overflow-y-auto p-5"
            >
              {error && (
                <div className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">
                  {error}
                </div>
              )}

              {/* JSON IMPORT / EXPORT */}

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40">
                <button
                  type="button"
                  onClick={() => setJsonOpen((value) => !value)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <span>
                    <span className="block text-sm font-bold text-slate-900">
                      JSON Import / Export (AI)
                    </span>
                    <span className="block text-xs text-slate-500">
                      AI se task banwao, ya current task ka JSON AI se enhance karwao
                    </span>
                  </span>
                  <span className="text-xs text-slate-500">{jsonOpen ? "▴" : "▾"}</span>
                </button>

                {jsonOpen && (
                  <div className="space-y-3 border-t border-indigo-100 p-4">
                    <div className="rounded-xl bg-white/70 p-3 text-xs leading-5 text-indigo-900">
                      <p>
                        <span className="font-semibold">Naya task:</span> "Copy AI prompt" →
                        AI me topic likhkar JSON banwao → yahan paste karo → "Apply JSON".
                      </p>
                      <p className="mt-1">
                        <span className="font-semibold">Enhance:</span> "Copy for AI enhance"
                        → AI me paste karo → result yahan paste karke "Apply JSON".
                      </p>
                      <p className="mt-1 text-slate-500">
                        Programs / Batches JSON se nahi bharte, unhe neeche khud select karo.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={copyCreatePrompt}
                        className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        Copy AI prompt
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
                        onClick={loadFormAsJson}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Load current form as JSON
                      </button>

                      <label className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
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
                      onChange={(e) => setJsonText(e.target.value)}
                      rows={12}
                      spellCheck={false}
                      placeholder='{"title": "...", "submission_type": "text", ...}'
                      className="w-full rounded-xl border border-slate-200 bg-slate-900 px-3.5 py-3 font-mono text-xs text-slate-100 outline-none focus:border-indigo-400"
                    />

                    {jsonMsg.text && (
                      <div
                        className={`whitespace-pre-line rounded-xl px-3 py-2.5 text-sm ${
                          jsonMsg.type === "ok"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-600"
                        }`}
                      >
                        {jsonMsg.text}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={applyJson}
                        disabled={!jsonText.trim()}
                        className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        Apply JSON
                      </button>

                      <button
                        type="button"
                        onClick={copyJsonBox}
                        disabled={!jsonText.trim()}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Copy JSON
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            jsonText,
                            `${safeFileName(form.title)}.json`
                          )
                        }
                        disabled={!jsonText.trim()}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Download
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <FormSection
                title="1. Basic Information"
                description="Task identity and assignment to programs & batches"
              >
                <Field label="Task Title *">
                  <input
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    required
                    placeholder="Assignment 01 - HTML Basics"
                    className="form-input"
                  />
                </Field>

                <Field label="Programs * (select one or more)">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {programs.length === 0 && (
                      <p className="text-sm text-slate-500">
                        No programs available.
                      </p>
                    )}
                    {programs.map((program) => (
                      <Checkbox
                        key={getId(program)}
                        name={`program_${getId(program)}`}
                        checked={form.program_ids.includes(
                          String(getId(program))
                        )}
                        onChange={() => toggleProgram(getId(program))}
                        label={program.name || program.title}
                      />
                    ))}
                  </div>
                </Field>

                <Field label="Batches * (select one or more)">
                  {form.program_ids.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-3 text-sm text-slate-500">
                      Select a program first to see its batches.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {form.program_ids.map((programId) => {
                        const programBatches = batches.filter(
                          (b) => getBatchProgramId(b) === programId
                        );

                        const allSelected =
                          programBatches.length > 0 &&
                          programBatches.every((b) =>
                            form.batch_ids.includes(String(getId(b)))
                          );

                        return (
                          <div
                            key={programId}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                          >
                            <div className="mb-2 flex items-center justify-between">
                              <span className="text-sm font-semibold text-slate-800">
                                {getProgramName(programId)}
                              </span>

                              {programBatches.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleAllBatchesOfProgram(programId)
                                  }
                                  className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                                >
                                  {allSelected ? "Clear all" : "Select all"}
                                </button>
                              )}
                            </div>

                            {programBatches.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                No batches in this program.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {programBatches.map((batch) => (
                                  <Checkbox
                                    key={getId(batch)}
                                    name={`batch_${getId(batch)}`}
                                    checked={form.batch_ids.includes(
                                      String(getId(batch))
                                    )}
                                    onChange={() => toggleBatch(getId(batch))}
                                    label={batch.name || batch.title}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {form.batch_ids.length > 0 && (
                    <p className="mt-2 text-xs text-slate-500">
                      {form.batch_ids.length} batch(es) selected. Any edit will
                      be applied to all of them together.
                    </p>
                  )}
                </Field>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Field label="Task Type">
                    <select
                      name="task_type"
                      value={form.task_type}
                      onChange={handleChange}
                      className="form-input"
                    >
                      {TASK_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Difficulty">
                    <select
                      name="difficulty"
                      value={form.difficulty}
                      onChange={handleChange}
                      className="form-input"
                    >
                      {DIFFICULTIES.map((level) => (
                        <option key={level} value={level}>
                          {level}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Estimated Hours">
                    <input
                      name="estimated_hours"
                      type="number"
                      min="0"
                      step="0.5"
                      value={form.estimated_hours}
                      onChange={handleChange}
                      placeholder="e.g. 4"
                      className="form-input"
                    />
                  </Field>
                </div>

                <Field label="Description">
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    rows={3}
                    placeholder="Brief task overview and learning objective..."
                    className="form-input"
                  />
                </Field>

                <Field label="Detailed Instructions">
                  <textarea
                    name="instructions"
                    value={form.instructions}
                    onChange={handleChange}
                    rows={5}
                    placeholder="Explain what students must do step-by-step..."
                    className="form-input"
                  />
                </Field>
              </FormSection>

              <FormSection
                title="2. Submission Configuration"
                description="Choose what students must submit"
              >
                <Field label="Submission Type *">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {SUBMISSION_TYPES.map((type) => (
                      <button
                        type="button"
                        key={type.value}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            submission_type: type.value,
                          }))
                        }
                        className={`rounded-xl border p-3 text-left transition ${
                          form.submission_type === type.value
                            ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="text-sm font-semibold text-slate-800">
                          {type.label}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          {type.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </Field>

                {showFileSettings && (
                  <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-800">
                      File Upload Settings
                    </h3>

                    <Field label="Allowed Formats">
                      <input
                        name="allowed_formats"
                        value={form.allowed_formats}
                        onChange={handleChange}
                        placeholder=".pdf, .jpg, .png, .zip"
                        className="form-input"
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        Comma-separated extensions. Leave empty to use system
                        defaults.
                      </p>
                    </Field>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Maximum File Size (MB)">
                        <input
                          name="max_file_size"
                          type="number"
                          min="1"
                          value={form.max_file_size}
                          onChange={handleChange}
                          className="form-input"
                        />
                      </Field>

                      <Field label="Files">
                        <Checkbox
                          name="multiple_files"
                          checked={form.multiple_files}
                          onChange={handleChange}
                          label="Allow multiple files"
                        />
                      </Field>
                    </div>
                  </div>
                )}

                {showCodeSettings && (
                  <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-800">
                      Code Submission Settings
                    </h3>

                    <Field label="Programming Language">
                      <select
                        name="code_language"
                        value={form.code_language}
                        onChange={handleChange}
                        className="form-input"
                      >
                        <option value="">Select Language</option>
                        {LANGUAGES.map((language) => (
                          <option key={language} value={language}>
                            {language}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Starter Code (Optional)">
                      <textarea
                        name="starter_code"
                        value={form.starter_code}
                        onChange={handleChange}
                        rows={7}
                        placeholder="Provide starter code for students..."
                        className="form-input font-mono"
                      />
                    </Field>
                  </div>
                )}

                {showLinkSettings && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="mb-3 text-sm font-semibold text-slate-800">
                      Link Submission
                    </h3>
                    <p className="text-sm text-slate-500">
                      Students will submit a URL. For GitHub type, the
                      repository URL will be requested. For Link type, a live
                      demo or reference URL can be submitted.
                    </p>
                  </div>
                )}

                {showTextSettings && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="mb-3 text-sm font-semibold text-slate-800">
                      Text Submission
                    </h3>
                    <p className="text-sm text-slate-500">
                      Students will receive a written-answer editor.
                    </p>
                  </div>
                )}

                <Checkbox
                  name="submission_required"
                  checked={form.submission_required}
                  onChange={handleChange}
                  label="Submission is required to complete this task"
                />
              </FormSection>

              <FormSection
                title="3. Requirements & Resources"
                description="Checklist and learning material"
              >
                <Field label="Task Requirements / Checklist">
                  <textarea
                    name="requirements"
                    value={form.requirements}
                    onChange={handleChange}
                    rows={5}
                    placeholder={
                      "Create the required page\nUse responsive layout\nSubmit source code"
                    }
                    className="form-input"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Enter one requirement per line. These can appear as a
                    checklist for students.
                  </p>
                </Field>

                <Field label="Reference Resources">
                  <textarea
                    name="resources"
                    value={form.resources}
                    onChange={handleChange}
                    rows={5}
                    placeholder={
                      "HTML Documentation|https://developer.mozilla.org|Documentation\nTutorial|https://example.com/tutorial|Video"
                    }
                    className="form-input"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    One resource per line: Title | URL | Type
                  </p>
                </Field>
              </FormSection>

              <FormSection
                title="4. Schedule & Submission Rules"
                description="Availability, deadlines and attempts"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Start Date">
                    <input
                      name="start_date"
                      type="date"
                      value={form.start_date}
                      onChange={handleChange}
                      className="form-input"
                    />
                  </Field>

                  <Field label="Deadline">
                    <input
                      name="due_date"
                      type="date"
                      value={form.due_date}
                      onChange={handleChange}
                      className="form-input"
                    />
                  </Field>
                </div>

                <Checkbox
                  name="allow_late_submission"
                  checked={form.allow_late_submission}
                  onChange={handleChange}
                  label="Allow late submissions"
                />

                {form.allow_late_submission && (
                  <Field label="Late Submission Grace Period (Days)">
                    <input
                      name="late_days"
                      type="number"
                      min="0"
                      value={form.late_days}
                      onChange={handleChange}
                      className="form-input"
                    />
                  </Field>
                )}

                <Checkbox
                  name="allow_resubmission"
                  checked={form.allow_resubmission}
                  onChange={handleChange}
                  label="Allow students to resubmit after submission"
                />

                {form.allow_resubmission && (
                  <Field label="Maximum Attempts">
                    <input
                      name="max_attempts"
                      type="number"
                      min="1"
                      value={form.max_attempts}
                      onChange={handleChange}
                      className="form-input"
                    />
                  </Field>
                )}
              </FormSection>

              <FormSection
                title="5. Evaluation"
                description="Marks and grading criteria"
              >
                <Field label="Maximum Marks">
                  <input
                    name="max_marks"
                    type="number"
                    min="0"
                    value={form.max_marks}
                    onChange={handleChange}
                    placeholder="100"
                    className="form-input"
                  />
                </Field>

                <Field label="Grading Criteria / Rubric">
                  <textarea
                    name="grading_criteria"
                    value={form.grading_criteria}
                    onChange={handleChange}
                    rows={5}
                    placeholder={
                      "Code correctness - 40\nDesign - 20\nDocumentation - 20\nPresentation - 20"
                    }
                    className="form-input"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Enter one grading criterion per line.
                  </p>
                </Field>
              </FormSection>

              <FormSection
                title="6. Publishing"
                description="Control task visibility"
              >
                <Field label="Task Status">
                  <select
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                    className="form-input"
                  >
                    <option value="draft">Draft — Hidden from students</option>
                    <option value="active">Active — Visible to students</option>
                    <option value="inactive">Inactive — Disabled</option>
                    <option value="completed">Completed</option>
                  </select>
                </Field>
              </FormSection>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    saving || programs.length === 0 || batches.length === 0
                  }
                  className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : editing
                    ? "Save Task Changes"
                    : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        .form-input {
          width: 100%;
          box-sizing: border-box;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          background: white;
          padding: 11px 13px;
          font-size: 14px;
          color: #334155;
          outline: none;
          transition: border .15s, box-shadow .15s;
        }
        .form-input:focus {
          border-color: #818cf8;
          box-shadow: 0 0 0 3px rgba(99,102,241,.1);
        }
        .form-input::placeholder {
          color: #94a3b8;
        }
      `}</style>
    </div>
  );
}

function ChipList({ items }) {
  if (!items || items.length === 0) {
    return <span className="text-sm text-slate-400">—</span>;
  }

  return (
    <div className="flex max-w-[220px] flex-wrap gap-1">
      {items.map((item) => (
        <span
          key={item}
          className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function FormSection({ title, description, children }) {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 p-4 sm:p-5">
      <div className="border-b border-slate-100 pb-3">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        {description && (
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
    </div>
  );
}

function Checkbox({ name, checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={onChange}
        className="mt-0.5 h-4 w-4 accent-indigo-600"
      />
      <span className="text-sm text-slate-700">{label}</span>
    </label>
  );
}

function StatCard({ title, value, color }) {
  const colors = {
    indigo: "bg-indigo-50",
    emerald: "bg-emerald-50",
    amber: "bg-amber-50",
    blue: "bg-blue-50",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
      <div className={`mt-3 h-1 w-12 rounded-full ${colors[color]}`} />
    </div>
  );
}

function StatusBadge({ status }) {
  const normalized = String(status).toLowerCase();

  const styles = {
    active: "bg-emerald-50 text-emerald-700",
    draft: "bg-amber-50 text-amber-700",
    inactive: "bg-slate-100 text-slate-600",
    completed: "bg-blue-50 text-blue-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[normalized] || styles.inactive
      }`}
    >
      {normalized.charAt(0).toUpperCase() + normalized.slice(1)}
    </span>
  );
}
