// ===== 1. DATA =====
// Everything the app knows lives in these two arrays.
let subjects = load("studytrack-subjects"); // { id, name }
let tasks = load("studytrack-tasks");       // { id, title, subjectId, type, date, done }

// The id being edited, or null when we are adding something new
let editingSubject = null;
let editingTask = null;

const $ = (id) => document.getElementById(id);

// ===== 2. STORAGE =====
// localStorage only holds text, so we convert with JSON
function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

function save() {
  localStorage.setItem("studytrack-subjects", JSON.stringify(subjects));
  localStorage.setItem("studytrack-tasks", JSON.stringify(tasks));
}

// Call this after every change
function update() {
  save();
  render();
}

// ===== 3. HELPERS =====
// Today as YYYY-MM-DD in your local time
function today() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

function subjectName(id) {
  const subject = subjects.find((s) => s.id === id);
  return subject ? subject.name : "Unknown";
}

// textContent treats input as plain text, never as HTML (prevents XSS)
function make(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text || "";
  if (className) el.className = className;
  return el;
}

function button(label, onClick, className) {
  const btn = make("button", label, className);
  btn.type = "button";
  btn.addEventListener("click", onClick);
  return btn;
}

function info(title, details) {
  const box = make("div", "", "info");
  box.append(make("strong", title), make("small", details));
  return box;
}

// ===== 4. RENDER (draw the page from the data) =====
function render() {
  renderSubjects();
  renderDropdowns();
  renderTasks();
  renderUpcoming();
  renderProgress();
}

function renderSubjects() {
  const list = $("subjectList");
  list.replaceChildren(); // clear the old items

  subjects.forEach((s) => {
    const li = make("li");
    li.append(
      make("span", s.name, "info"),
      button("Edit", () => {
        editingSubject = s.id;
        $("subjectName").value = s.name;
        $("subjectSubmit").textContent = "Save subject";
        $("subjectName").focus();
      }),
      button("Delete", () => deleteSubject(s.id), "delete")
    );
    list.append(li);
  });

  if (!subjects.length) list.append(make("li", "Add your first subject above."));
}

function renderDropdowns() {
  fillSelect($("taskSubject"), "Choose subject", "");
  fillSelect($("filterSubject"), "All subjects", "all");
}

function fillSelect(select, firstLabel, firstValue) {
  const previous = select.value; // remember the current choice
  select.replaceChildren(new Option(firstLabel, firstValue));
  subjects.forEach((s) => select.add(new Option(s.name, s.id)));
  const stillExists = [...select.options].some((o) => o.value === previous);
  select.value = stillExists ? previous : firstValue;
}

function renderTasks() {
  const subject = $("filterSubject").value;
  const status = $("filterStatus").value;

  // filter() keeps only the items that pass the test
  const visible = tasks
    .filter((t) => subject === "all" || t.subjectId === subject)
    .filter((t) => status === "all" || t.done === (status === "done"))
    .sort((a, b) => a.date.localeCompare(b.date));

  const list = $("taskList");
  list.replaceChildren();

  visible.forEach((t) => {
    const overdue = !t.done && t.date < today();
    const li = make("li", "", t.done ? "done" : overdue ? "overdue" : "");

    const check = make("input");
    check.type = "checkbox";
    check.checked = t.done;
    check.setAttribute("aria-label", "Completed: " + t.title);
    check.addEventListener("change", () => {
      t.done = check.checked;
      update();
    });

    const details = `${t.type}, ${subjectName(t.subjectId)}, due ${t.date}${overdue ? " (overdue)" : ""}`;

    li.append(
      check,
      info(t.title, details),
      button("Edit", () => editTask(t)),
      button("Delete", () => deleteTask(t.id), "delete")
    );
    list.append(li);
  });

  if (!visible.length) list.append(make("li", "No tasks to show."));
}

function renderUpcoming() {
  const next = tasks
    .filter((t) => !t.done && t.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5); // the nearest five

  const list = $("upcomingList");
  list.replaceChildren();

  next.forEach((t) => {
    const days = Math.round((new Date(t.date) - new Date(today())) / 86400000);
    const when = days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `In ${days} days`;
    const li = make("li");
    li.append(info(t.title, `${when}, ${subjectName(t.subjectId)}`));
    list.append(li);
  });

  if (!next.length) list.append(make("li", "Nothing coming up."));
}

function renderProgress() {
  const done = tasks.filter((t) => t.done).length;
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  $("progressBar").value = percent;
  $("progressText").textContent = tasks.length
    ? `${done} of ${tasks.length} tasks done (${percent}%)`
    : "No tasks yet";
}

// ===== 5. ACTIONS =====
function deleteSubject(id) {
  if (!confirm("Delete this subject and all its tasks?")) return;
  subjects = subjects.filter((s) => s.id !== id);
  tasks = tasks.filter((t) => t.subjectId !== id);
  resetForms();
  update();
}

function editTask(t) {
  editingTask = t.id;
  $("taskTitle").value = t.title;
  $("taskSubject").value = t.subjectId;
  $("taskType").value = t.type;
  $("taskDate").value = t.date;
  $("taskSubmit").textContent = "Save task";
  $("taskTitle").focus();
}

function deleteTask(id) {
  if (!confirm("Delete this task?")) return;
  tasks = tasks.filter((t) => t.id !== id);
  resetForms();
  update();
}

function resetForms() {
  editingSubject = editingTask = null;
  $("subjectForm").reset();
  $("taskForm").reset();
  $("subjectSubmit").textContent = "Add subject";
  $("taskSubmit").textContent = "Add task";
}

// ===== 6. EVENTS =====
$("subjectForm").addEventListener("submit", (event) => {
  event.preventDefault(); // stop the page from reloading
  const name = $("subjectName").value.trim();
  if (!name) return;

  if (editingSubject) {
    subjects.find((s) => s.id === editingSubject).name = name;
  } else {
    subjects.push({ id: String(Date.now()), name });
  }
  editingSubject = null;
  event.target.reset();
  $("subjectSubmit").textContent = "Add subject";
  update();
});

$("taskForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = {
    title: $("taskTitle").value.trim(),
    subjectId: $("taskSubject").value,
    type: $("taskType").value,
    date: $("taskDate").value,
  };
  if (!data.title) return;

  if (editingTask) {
    Object.assign(tasks.find((t) => t.id === editingTask), data);
  } else {
    tasks.push({ id: String(Date.now()), done: false, ...data });
  }
  editingTask = null;
  event.target.reset();
  $("taskSubmit").textContent = "Add task";
  update();
});

$("filterSubject").addEventListener("change", renderTasks);
$("filterStatus").addEventListener("change", renderTasks);

// ===== 7. THEME =====
function setTheme(dark) {
  document.body.classList.toggle("dark", dark);
  $("themeBtn").textContent = dark ? "Light mode" : "Dark mode";
  localStorage.setItem("studytrack-theme", dark ? "dark" : "light");
}

$("themeBtn").addEventListener("click", () => {
  setTheme(!document.body.classList.contains("dark"));
});

// ===== START =====
setTheme(localStorage.getItem("studytrack-theme") === "dark");
render();