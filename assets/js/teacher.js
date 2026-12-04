// Teacher / Researcher portal: dashboard and the three-step submission wizard.
import { icon } from "./icons.js?v=202612040303";
import { db, CATEGORIES, catById, RESEARCH_TYPES, isOverdue, nextAction, TERMINAL, latestReturn } from "./store.js?v=202612040303";
import { PREVIEW_MODE } from "./config.js?v=202612040303";
import { esc, fmtDate, fmtDateTime, relTime, toast, modal, emptyState, debounce, daysLeft, statusBadge } from "./ui.js?v=202612040303";
import { FILTERS, matchStatus, projectCard } from "./pages.js?v=202612040303";

/* ======================= dashboard ======================= */
export function teacherDashboard(user) {
  const mine = db.visibleProjects(user);
  const school = db.school(user.school_id);
  const kpis = [
    ["", "Total projects", "folder", "k-ink"],
    ["draft", "Drafts", "file", "k-white"],
    ["submitted", "Received by District", "send", "k-sky"],
    ["pending", "Under district review", "clock", "k-cream"],
    ["returned", "Returned to you", "left", "k-peach"],
    ["approved", "District approved", "check", "k-lav"],
    ["division", "At the Division", "school", "k-sky"],
    ["accepted", "Division accepted / approved", "award", "k-mint"],
    ["ongoing", "Ongoing implementation", "activity", "k-mint"],
    ["completed", "Completed / archived", "library", "k-mint"],
  ];
  const priority = mine.filter((p) => ["Draft", "Returned to Proponent", "Ongoing Implementation", "For Final Evaluation", "Division Approved"].includes(p.status) || isOverdue(p))
    .sort((a, b) => (a.status === "Returned to Proponent" ? -1 : 0) - (b.status === "Returned to Proponent" ? -1 : 0) || new Date(a.deadline || "2999") - new Date(b.deadline || "2999")).slice(0, 5);
  const notes = db.notificationsFor(user.id).slice(0, 5);
  const hr = new Date().getHours();
  const greet = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  const first = user.name.split(" ")[0];

  return {
    title: "Dashboard",
    html: `<section class="welcome"><div><h2>${greet}, ${esc(first)}.</h2><p>${esc(school?.name || "")} · ${esc(user.position || "")}${priority.length ? ` · ${priority.length} item${priority.length === 1 ? "" : "s"} need your attention` : " · You're all caught up"}</p></div>
      <div class="row"><a class="btn btn-ghost" href="#/t/projects">${icon("folder")}My projects</a><a class="btn btn-gold" href="#/t/submit">${icon("plus")}Submit new research</a></div></section>
    <section class="kpi-grid" aria-label="Project counts">${kpis.map(([k, label, ic, color]) => {
      const n = mine.filter((p) => matchStatus(p, k)).length;
      return `<a class="kpi ${color}" href="#/t/projects${k ? "?status=" + k : ""}"><div class="top"><span class="lbl">${esc(label)}</span><span class="ic">${icon(ic)}</span></div><span class="val">${n}</span><span class="foot">View list ${icon("chevron")}</span></a>`;
    }).join("")}</section>
    <section><div class="card-head"><h2 style="font-size:17px">Development Initiatives</h2><span class="sub">Live counts of your projects</span></div>
      <div class="cat-cards">${CATEGORIES.map((c) => `<article class="cat-card" style="--c:${c.color}"><div class="top"><span class="ic">${icon(c.icon)}</span><h3><a href="#/t/category/${c.id}" style="color:inherit">${esc(c.name)}</a></h3><span class="count">${mine.filter((p) => p.category === c.id).length}</span></div>
        <p>${esc(c.desc)}</p><div class="row"><a class="btn btn-ghost btn-sm" href="#/t/category/${c.id}">Explore</a><a class="btn btn-sm" style="background:${c.color};color:#fff" href="#/t/submit?cat=${c.id}">${icon("plus")}Start</a></div></article>`).join("")}</div></section>
    <div class="charts">
      <section class="card"><div class="card-head"><h2>Priority actions</h2><span class="sub">Tasks that need you</span></div>
        ${priority.length ? `<div class="stack" style="gap:10px">${priority.map((p) => `<a class="notif" style="color:var(--text);text-decoration:none;border-left:4px solid ${catById(p.category).color}" href="${["Draft", "Returned to Proponent"].includes(p.status) ? `#/t/submit?id=${p.id}${p.status === "Returned to Proponent" ? "&step=2" : ""}` : `#/t/project/${p.id}`}">
          <div class="grow"><b class="small">${esc(nextAction(p, "teacher"))}</b><div class="small muted">${esc(p.title || "Untitled draft")}</div></div>
          <div style="text-align:right">${statusBadge(p.status)}${p.deadline ? `<div class="small ${isOverdue(p) ? "overdue" : "muted"}" style="margin-top:4px">${daysLeft(p.deadline)}</div>` : ""}</div></a>`).join("")}</div>`
        : emptyState("Nothing urgent", "New tasks appear here when a deadline approaches or feedback arrives.")}</section>
      <section class="card"><div class="card-head"><h2>Recent updates</h2><a class="small" href="#/t/notifications">All notifications</a></div>
        ${notes.length ? `<div class="activity">${notes.map((n) => `<div class="act"><span class="ic">${icon("bell")}</span><div><div class="small">${esc(n.message)}</div><time>${relTime(n.at)}</time></div></div>`).join("")}</div>` : `<p class="muted small">No updates yet.</p>`}</section>
    </div>
    ${mine.length ? `<section><div class="card-head"><h2 style="font-size:17px">Latest projects</h2><a class="small" href="#/t/projects">See all</a></div><div class="proj-grid">${[...mine].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).slice(0, 3).map((p) => projectCard(p, "t")).join("")}</div></section>` : ""}`,
  };
}

/* ======================= submission wizard (3 steps) ======================= */
const STEPS = [
  { title: "Initiative details", why: "Identify the development initiative, its proponents and who to contact about it." },
  { title: "Attachments", why: "Upload the full manuscript or proposal. PDF, DOC or DOCX, up to 30 MB each." },
  { title: "Review and submit", why: "Check everything once more. The checklist shows anything still missing." },
];
const ALLOWED = [".pdf", ".doc", ".docx"];
const MAX_MB = 30;
const MOBILE = /^(\+?63|0)9\d{9}$/;
let wiz = null; // the draft being edited
let saveTimer = null;

function blank(user, cat) {
  let st = null;
  try { st = JSON.parse(sessionStorage.getItem("rd360.starter") || "null"); sessionStorage.removeItem("rd360.starter"); } catch { /* ignore */ }
  const school = db.school(user.school_id);
  const base = { research_type: "", school_id: user.school_id || "", school_code: school?.code || "", school_year: "2026-2027", team: user.name || "", contact_name: user.name || "", contact_mobile: "", files: [] };
  if (st && st.category === cat) return { ...base, category: cat, title: st.title || "", abstract: st.idea || "" };
  return { ...base, category: cat && CATEGORIES.some((c) => c.id === cat) ? cat : "", title: "" };
}
const isResearch = (d) => d.category === "AR";
const has = (v) => String(v || "").trim() !== "";
export function missingFields(d) {
  const miss = [];
  const need = (ok, label, step = 1) => { if (!ok) miss.push({ step, label }); };
  need(has(d.title), "Title");
  need(has(d.category), "Category");
  if (isResearch(d)) need(RESEARCH_TYPES.includes(d.research_type), "Type of research (Action or Applied)");
  need(has(d.team), "Name of proponent/s");
  need(has(d.school_id), "School");
  need(has(d.school_code), "School ID");
  need(has(d.school_year), "School year");
  need(has(d.contact_name), "Designated contact name");
  need(MOBILE.test(String(d.contact_mobile || "").replace(/[\s-]/g, "")), has(d.contact_mobile) ? "Designated contact mobile (use 09XXXXXXXXX)" : "Designated contact mobile");
  need((d.files || []).length, "Attachment (at least one PDF, DOC or DOCX file)", 2);
  return miss;
}

export function wizardPage(user, q) {
  const id = q.get("id");
  if (!wiz || (id && wiz.id !== id) || (!id && wiz.id)) {
    const existing = id ? db.project(id) : null;
    if (id && (!existing || existing.owner_id !== user.id)) return { title: "Submit New Research", html: `<div class="card">${emptyState("Draft not found", "This draft may have been deleted or belongs to another account.", `<a class="btn btn-primary" href="#/t/submit">Start a new submission</a>`)}</div>` };
    if (existing && !["Draft", "Returned to Proponent"].includes(existing.status)) return { title: "Submit New Research", html: `<div class="card">${emptyState("This project is locked", "Submitted projects can only be edited when they are returned for revision.", `<a class="btn btn-ghost" href="#/t/project/${existing.id}">Open project</a>`)}</div>` };
    wiz = existing ? JSON.parse(JSON.stringify(existing)) : blank(user, q.get("cat"));
    if (!existing && wiz.category === "AR") wiz.research_type = { action: "Action Research", applied: "Applied Research" }[q.get("type")] || "";
    if (!wiz.school_code && wiz.school_id) wiz.school_code = db.school(wiz.school_id)?.code || "";
    if (!wiz.contact_name && wiz.contact) wiz.contact_name = wiz.contact; // older drafts had one contact field
  }
  const step = Math.min(STEPS.length, Math.max(1, Number(q.get("step")) || 1));
  const d = wiz;
  const revising = d.status === "Returned to Proponent";
  const ret = revising ? latestReturn(d) : null;
  const schools = db.schools().filter((s) => s.active || s.id === d.school_id);
  const fileRow = (f, rm = "") => `<div class="file-item">${icon("file")}<span class="grow">${esc(f.name)}</span><span class="small muted">${f.version ? `v${f.version} · ` : ""}${f.size ? (f.size / 1024 / 1024).toFixed(2) + " MB · " : ""}${fmtDate(f.uploaded_at)}</span>${f.path ? `<button type="button" class="btn btn-ghost btn-sm" data-openfile="${esc(f.path)}">${icon("eye")}Open</button>` : ""}${rm}</div>`;
  const returnBox = ret ? `<div class="return-box"><h4>${icon("left")}Returned for revision · ${fmtDate(ret.at)}</h4>
      ${ret.reason ? `<p><b>Latest remark:</b> ${esc(ret.reason)}</p>` : ""}${ret.feedback ? `<p><b>Comment / revision items:</b> ${esc(ret.feedback)}</p>` : ""}
      ${ret.files.length ? `<small class="track-lv">File given back to you</small><div class="file-list">${ret.files.map((f) => fileRow(f)).join("")}</div>` : ""}
      <p class="small muted">Make the corrections, upload your revised file in Step 2, then click Resubmit in Step 3.</p></div>` : "";

  const stepBar = `<nav class="wizard-steps three" aria-label="Submission steps">${STEPS.map((s, i) => `<button type="button" class="wstep ${i + 1 === step ? "on" : i + 1 < step ? "done" : ""}" data-step="${i + 1}" ${i + 1 === step ? 'aria-current="step"' : ""}><span class="bar"></span><b>Step ${i + 1}</b><span>${esc(s.title)}</span></button>`).join("")}</nav>`;
  const field = (k, label, el, { req = true, span = false, hint = "" } = {}) => `<label class="field ${span ? "span-2" : ""}" ${k ? `data-f="${k}"` : ""}><span class="${req ? "req" : ""}">${esc(label)}</span>${el}${hint ? `<span class="hint">${hint}</span>` : ""}</label>`;
  const text = (k, ph = "", type = "text", extra = "") => `<input name="${k}" type="${type}" value="${esc(d[k] ?? "")}" placeholder="${esc(ph)}" ${extra}>`;

  let body = "";
  if (step === 1) {
    const c = d.category ? catById(d.category) : null;
    const sc = db.school(d.school_id);
    body = `${c ? `<div class="notice" style="border-left:4px solid ${c.color}">${icon(c.icon)}<span><b>${esc(c.name)}:</b> ${esc(c.desc)}</span></div>` : ""}
      <div class="grid-2">
      ${field("title", "Title", text("title", "Title of the research, project or innovation"), { span: true })}
      ${field("category", "Category", `<select name="category" required><option value="">Select…</option>${CATEGORIES.map((x) => `<option value="${x.id}" ${x.id === d.category ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>`, { hint: "Development initiative: Research, Income Generating Project or Innovation." })}
      ${isResearch(d) ? `<fieldset class="field type-pick" data-f="research_type"><legend class="req">Type of research</legend><div class="row">${RESEARCH_TYPES.map((t) => `<label class="pick ${d.research_type === t ? "on" : ""}"><input type="radio" name="research_type" value="${t}" ${d.research_type === t ? "checked" : ""} required><span>${t}</span></label>`).join("")}</div><span class="hint">Required for Research.</span></fieldset>` : `<div class="field"><span class="muted small" style="align-self:end">Type of research is asked only when the category is Research.</span></div>`}
      ${field("team", "Name of proponent/s", `<textarea name="team" rows="3" placeholder="One name per line">${esc(d.team || "")}</textarea>`, { span: true, hint: "One name per line." })}
      ${field("school_id", "School", `<select name="school_id" required><option value="">Select your school…</option>${["Elementary", "Secondary", "Integrated"].filter((t) => schools.some((s) => s.type === t)).map((t) => `<optgroup label="${t}">${schools.filter((s) => s.type === t).sort((a, b) => a.name.localeCompare(b.name)).map((s) => `<option value="${s.id}" ${s.id === d.school_id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</optgroup>`).join("")}</select>`)}
      ${field("school_code", "School ID", text("school_code", "6-digit DepEd School ID", "text", `inputmode="numeric" ${sc?.code ? "readonly" : ""}`), { hint: sc?.code ? "Filled in from the school you chose." : "Type your school's DepEd School ID." })}
      ${field("school_year", "School year", text("school_year", "2026-2027"))}
      <div></div>
      ${field("contact_name", "Designated contact · name", text("contact_name", "Full name"))}
      ${field("contact_mobile", "Designated contact · mobile", text("contact_mobile", "09XXXXXXXXX", "tel", 'inputmode="tel" autocomplete="tel"'), { hint: "11 digits, starting with 09." })}
      </div>`;
  } else if (step === 2) {
    body = `<div class="stack">${returnBox}
      <label class="dropzone" data-drop>${icon("upload")}<b>${revising ? "Upload your revised file" : "Drop files here or click to choose"}</b><span class="small">PDF, DOC or DOCX, up to ${MAX_MB} MB each.</span><input type="file" multiple accept="${ALLOWED.join(",")}" hidden data-files></label>
      <div class="file-list">${(d.files || []).map((f, i) => fileRow(f, `<button type="button" class="icon-btn" data-rmfile="${i}" aria-label="Remove ${esc(f.name)}">${icon("x")}</button>`)).join("") || `<p class="small muted">No files attached yet.</p>`}</div>
      ${PREVIEW_MODE ? `<div class="notice">${icon("info")}<span>Preview mode records file names and sizes only. Real uploads go to secure storage once the database is connected.</span></div>` : ""}</div>`;
  } else {
    const miss = missingFields(d);
    const c = d.category ? catById(d.category) : null;
    const dl = (pairs) => `<dl>${pairs.filter(([, v]) => v).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("") || "<dd class='muted'>Nothing entered yet.</dd>"}</dl>`;
    body = `<div class="stack">${returnBox}
      <div class="review-block" style="border-color:${miss.length ? "#f3c1b5" : "#b7e4c7"}"><h4 style="color:${miss.length ? "var(--ar)" : "var(--ok)"}">Checklist</h4>
        <div class="checklist">${miss.length ? miss.map((m) => `<div class="no">${icon("x")}<span>${esc(m.label)} <a href="#" data-step="${m.step}">(step ${m.step})</a></span></div>`).join("") : `<div class="yes">${icon("check")}<span>All required information and attachments are complete.</span></div>`}</div></div>
      <div class="review-block"><h4>Initiative details <a class="small" href="#" data-step="1">Edit</a></h4>${dl([["Title", d.title], ["Category", c?.name], ["Type of research", isResearch(d) ? d.research_type : ""], ["Proponent/s", d.team], ["School", db.school(d.school_id)?.name], ["School ID", d.school_code], ["School year", d.school_year], ["Designated contact", [d.contact_name, d.contact_mobile].filter(Boolean).join(" · ")]])}</div>
      <div class="review-block"><h4>Attachments <a class="small" href="#" data-step="2">Edit</a></h4>${dl([["Files", (d.files || []).map((f) => f.name).join("\n")]])}</div>
      <label class="row" style="font-size:14px;align-items:flex-start"><input type="checkbox" data-declare style="width:auto;margin-top:3px"><span>I declare that this work is original, the information is true and correct, and I have the consent needed to collect data from participants in line with the Data Privacy Act of 2012.</span></label>
    </div>`;
  }

  const saved = d.updated_at ? `${icon("check")}Saved ${relTime(d.updated_at)}` : "Not saved yet";
  return {
    title: revising ? "Revise and Resubmit" : d.id ? "Edit Draft" : "Submit New Research",
    crumbs: [["My Research Projects", "#/t/projects"]],
    desc: STEPS[step - 1].why,
    html: `<section class="card stack">
      <div class="row between"><div><h2 style="font-size:17px">${esc(d.title || "New development initiative")}</h2><p class="small muted">Step ${step} of ${STEPS.length} · ${esc(STEPS[step - 1].title)}${step === 1 ? ` · Fields marked <span style="color:var(--ar)">*</span> are required` : ""}</p></div>
        <span class="save-state ${d.updated_at ? "saved" : ""}" data-save aria-live="polite">${saved}</span></div>
      ${stepBar}
      <form data-wiz class="stack" novalidate>${body}</form>
      <div class="row between" style="border-top:1px solid var(--border);padding-top:16px">
        <button class="btn btn-ghost" data-nav="${step - 1}" ${step === 1 ? "disabled" : ""}>${icon("left")}Back</button>
        <div class="row"><button class="btn btn-ghost" data-savenow>${icon("save")}Save draft</button>
        ${step < STEPS.length ? `<button class="btn btn-primary" data-nav="${step + 1}">Next${icon("chevron")}</button>` : `<button class="btn btn-primary" data-submit disabled>${icon("send")}${revising ? "Resubmit" : "Submit"}</button>`}</div>
      </div></section>`,
    bind(root) {
      const form = root.querySelector("[data-wiz]");
      const state = root.querySelector("[data-save]");
      const persist = (quiet) => {
        if (!d.title?.trim() && !d.id) { if (!quiet) toast("Add a title before saving.", "err"); return false; }
        try {
          const p = db.saveDraft(user, d);
          d.id = p.id; d.updated_at = p.updated_at; d.status = p.status;
          if (!q.get("id")) history.replaceState(null, "", `#/t/submit?id=${p.id}&step=${step}`);
          state.className = "save-state saved"; state.innerHTML = `${icon("check")}Saved ${fmtDateTime(p.updated_at)}`;
          window.__rd360Dirty = false;
          if (!quiet) toast("Draft saved.");
          return true;
        } catch (e) {
          state.className = "save-state failed"; state.innerHTML = `${icon("alert")}Unable to save <button type="button" class="btn btn-ghost btn-sm" data-retry>Retry</button>`;
          state.querySelector("[data-retry]").addEventListener("click", () => persist(false));
          toast(e.message, "err"); return false;
        }
      };
      const autosave = debounce(() => persist(true), 900);
      form.addEventListener("input", (e) => {
        const el = e.target; if (!el.name || el.type === "radio") return;
        d[el.name] = el.value;
        window.__rd360Dirty = true;
        state.className = "save-state saving"; state.textContent = "Saving…";
        autosave();
      });
      form.addEventListener("change", (e) => {
        const n = e.target.name;
        if (n === "category") { d.category = e.target.value; if (!isResearch(d)) d.research_type = ""; }
        else if (n === "research_type") d.research_type = e.target.value;
        else if (n === "school_id") { d.school_id = e.target.value; d.school_code = db.school(d.school_id)?.code || ""; }
        else return;
        persist(true); window.dispatchEvent(new Event("rd360:render"));
      });
      const go = (n) => { if (window.__rd360Dirty) persist(true); location.hash = `#/t/submit?${d.id ? `id=${d.id}&` : ""}step=${n}`; };
      root.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); go(b.dataset.step); }));
      root.querySelectorAll("[data-nav]").forEach((b) => b.addEventListener("click", () => go(b.dataset.nav)));
      root.querySelector("[data-savenow]").addEventListener("click", () => persist(false));
      root.querySelectorAll("[data-openfile]").forEach((b) => b.addEventListener("click", async () => {
        const w = window.open("", "_blank", "noopener");
        try { const url = await db.fileUrl(b.dataset.openfile); if (w) w.location = url; else location.href = url; } catch (e) { w?.close(); toast(e.message, "err"); }
      }));

      // attachments
      const addFiles = async (list) => {
        if (db.cloudMode && !d.id && !persist(false)) return; // the draft must exist before its files
        if (db.cloudMode) await db.flush();
        for (const f of list) {
          const ext = "." + f.name.split(".").pop().toLowerCase();
          if (!ALLOWED.includes(ext)) { toast(`${f.name}: only PDF, DOC and DOCX files are accepted.`, "err"); continue; }
          if (f.size > MAX_MB * 1024 * 1024) { toast(`${f.name} is larger than ${MAX_MB} MB.`, "err"); continue; }
          let path = null;
          if (db.cloudMode) {
            const st = root.querySelector("[data-save]"); if (st) { st.className = "save-state saving"; st.textContent = `Uploading ${f.name}…`; }
            try { path = await db.uploadFile(d.id, f); } catch (err) { toast(err.message, "err"); continue; }
          }
          const prev = (d.files || []).filter((x) => x.name === f.name);
          d.files = [...(d.files || []), { name: f.name, size: f.size, type: f.type, uploaded_at: new Date().toISOString(), version: prev.length + 1, ...(path ? { path } : {}) }];
        }
        if (persist(true) || !d.id) window.dispatchEvent(new Event("rd360:render"));
      };
      const drop = root.querySelector("[data-drop]");
      if (drop) {
        root.querySelector("[data-files]").addEventListener("change", (e) => addFiles(e.target.files));
        drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("drag"); });
        drop.addEventListener("dragleave", () => drop.classList.remove("drag"));
        drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("drag"); addFiles(e.dataTransfer.files); });
        root.querySelectorAll("[data-rmfile]").forEach((b) => b.addEventListener("click", () => { d.files.splice(Number(b.dataset.rmfile), 1); persist(true); window.dispatchEvent(new Event("rd360:render")); }));
      }

      // submit
      const submitBtn = root.querySelector("[data-submit]");
      if (submitBtn) {
        const ready = () => { submitBtn.disabled = !(root.querySelector("[data-declare]").checked && !missingFields(d).length); };
        root.querySelector("[data-declare]").addEventListener("change", ready);
        submitBtn.addEventListener("click", async () => {
          if (!persist(true)) return;
          const ok = await modal({ title: revising ? "Resubmit this revision?" : "Submit this initiative?", body: "After submitting, it is locked until the District Research Office returns it for revision.", confirm: revising ? "Resubmit" : "Submit" });
          if (!ok) return;
          try {
            const p = db.submit(user, d.id);
            await db.flush(); // in connected mode the database issues the Research ID
            wiz = null; window.__rd360Dirty = false;
            await modal({ title: "Submission received", body: `<b>Research ID:</b> <span class="mono">${esc(p.research_id)}</span><br><b>Title:</b> ${esc(p.title)}<br><b>Status:</b> ${esc(p.status)}<br><b>Received:</b> ${fmtDateTime(p.history.at(-1).at)}<br><br>You'll be notified when screening is complete.`, confirm: "View project", cancel: "Close" });
            location.hash = `#/t/project/${p.id}`;
          } catch (e) { toast(e.message, "err"); }
        });
      }
    },
  };
}
export function resetWizard() { wiz = null; }
