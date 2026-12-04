// "Stage records" tab: what each of the seven stages records. Administrators edit; the researcher and evaluator read.
import { icon } from "./icons.js?v=202612040303";
import { db, catById, stageStates, STATE_LABEL, STAGE_FIELDS, CHECKLIST, stageValue, wasReturned, canon } from "./store.js?v=202612040303";
import { PREVIEW_MODE } from "./config.js?v=202612040303";
import { esc, fmtDate, toast, modal } from "./ui.js?v=202612040303";

const MAX_MB = 10;
const ALLOWED = [".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png"];
const fire = () => window.dispatchEvent(new Event("rd360:render"));
const dateText = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDate(v + "T00:00:00") : v);
const row = (label, v) => `<div class="sr-row"><dt>${esc(label)}</dt><dd>${v ? v : `<span class="muted">—</span>`}</dd></div>`;
const text = (v) => esc(v || "").replace(/\n/g, "<br>");

function fileRow(f, remove = "") {
  return `<div class="file-item">${icon("file")}<span class="grow">${esc(f.name)}</span><span class="small muted">${fmtDate(f.uploaded_at)}</span>${f.path ? `<button class="btn btn-ghost btn-sm" data-openfile="${esc(f.path)}">${icon("eye")}Open</button>` : ""}${remove}</div>`;
}

function stageBody(p, key, canEdit) {
  if (key === "s1") {
    return `<dl>${row("Research Tracking ID", `<span class="mono">${esc(p.research_id || "")}</span>`)}${row("Research title", esc(p.title))}${row("Proponent/s", esc(p.team ? p.team.split(/\n+/).filter(Boolean).join(", ") : db.user(p.owner_id)?.name))}
      ${row("School", esc(db.school(p.school_id)?.name))}${row("Development initiative", esc(catById(p.category).name + (p.category === "AR" && p.research_type ? ` · ${p.research_type}` : "")))}${row("Date submitted", p.submitted_at ? fmtDate(p.submitted_at) : "")}</dl>
      <small class="track-lv">Uploaded proposal and appendices</small><div class="file-list">${(p.files || []).map((f) => fileRow(f)).join("") || `<p class="small muted">No files.</p>`}</div>`;
  }
  const def = STAGE_FIELDS[key], rec = p.stages?.[key] || {};
  let html = "";
  if (key === "s2") {
    const ck = rec.checklist || {};
    html += `<small class="track-lv">Compliance checklist</small><ul class="sr-check">${CHECKLIST.map(([k, l]) => `<li class="${ck[k] ? "yes" : ""}">${icon(ck[k] ? "check" : "clock")}<span>${esc(l)}</span><em>${ck[k] ? "Complied" : "Not yet checked"}</em></li>`).join("")}</ul>`;
  }
  html += `<dl>${key === "s2" ? row("Assigned reviewer", esc(db.user(p.evaluator_id)?.name || "")) : ""}${def.fields.map((f) => row(f.label, f.type === "date" ? esc(dateText(stageValue(p, key, f))) : text(stageValue(p, key, f)))).join("")}</dl>`;
  if (key === "s2" && wasReturned(p)) {
    const since = p.history.find((h) => canon(h.to) === "Returned to Proponent")?.at;
    const revised = (p.files || []).filter((f) => f.uploaded_at > since);
    html += `<small class="track-lv">Revised manuscript from the proponent</small><div class="file-list">${revised.map((f) => fileRow(f)).join("") || `<p class="small muted">Not uploaded yet.</p>`}</div>`;
  }
  html += def.docs.map(([slot, label]) => {
    const files = rec.files?.[slot] || [];
    if (!files.length && !canEdit) return row(label, "");
    return `<div class="sr-doc"><div class="row between"><small class="track-lv">${esc(label)}</small>${canEdit ? `<label class="btn btn-ghost btn-sm" style="cursor:pointer">${icon("upload")}Attach<input type="file" hidden accept="${ALLOWED.join(",")}" data-stfile="${key}:${slot}" aria-label="Attach ${esc(label)}"></label>` : ""}</div>
      <div class="file-list">${files.map((f, i) => fileRow(f, canEdit ? `<button class="icon-btn" data-strm="${key}:${slot}:${i}" aria-label="Remove ${esc(f.name)}">${icon("x")}</button>` : "")).join("") || `<p class="small muted">No file yet.</p>`}</div></div>`;
  }).join("");
  return html;
}

export function stageRecords(p, canEdit) {
  return `<div class="sr">${stageStates(p).map((s, i) => {
    const reached = !["pending"].includes(s.state);
    const editable = canEdit && s.key !== "s1" && p.status !== "Draft";
    return `<details class="sr-stage ${s.state}" style="--sc:${s.color}" ${reached && s.state !== "none" && s.state !== "closed" ? "open" : ""}><summary><span class="flow-n">0${i + 1}</span><span class="grow"><b>${esc(s.name)}</b><small>${esc(s.sub)}</small></span><em>${STATE_LABEL[s.state]}</em></summary>
      <div class="sr-body">${stageBody(p, s.key, editable)}${editable ? `<button class="btn btn-primary btn-sm" data-stedit="${s.key}" style="justify-self:start">${icon("edit")}Record details</button>` : ""}</div></details>`;
  }).join("")}</div>`;
}

export function bindStageRecords(root, user, p) {
  const stage = (key) => stageStates(p).find((s) => s.key === key);
  const docLabel = (key, slot) => STAGE_FIELDS[key].docs.find(([k]) => k === slot)[1];
  root.querySelectorAll("[data-stedit]").forEach((b) => b.addEventListener("click", async () => {
    const key = b.dataset.stedit, def = STAGE_FIELDS[key], rec = p.stages?.[key] || {};
    const fields = def.fields.map((f) => ({ name: f.k, label: f.label, type: f.type, value: stageValue(p, key, f), ...(f.options ? { options: f.options.map((o) => ({ value: o, label: o || "Not decided yet" })) } : {}) }));
    if (key === "s2") fields.unshift(...CHECKLIST.map(([k, l]) => ({ name: "ck_" + k, label: l, type: "checkbox", value: !!rec.checklist?.[k], span: true })));
    const r = await modal({ title: stage(key).name, body: `${esc(p.research_id)} · The researcher can see what you record here.${key === "s2" ? " Tick what the submission complies with." : ""}`, fields, confirm: "Save record" });
    if (!r) return;
    const values = Object.fromEntries(def.fields.map((f) => [f.k, String(r[f.k] || "").trim()]));
    if (key === "s2") values.checklist = Object.fromEntries(CHECKLIST.filter(([k]) => r["ck_" + k]).map(([k]) => [k, true]));
    try { db.saveStage(user, p.id, key, values, stage(key).name); toast("Stage record saved."); fire(); } catch (e) { toast(e.message, "err"); }
  }));
  root.querySelectorAll("[data-stfile]").forEach((inp) => inp.addEventListener("change", async () => {
    const f = inp.files[0]; if (!f) return;
    const [key, slot] = inp.dataset.stfile.split(":");
    const ext = "." + f.name.split(".").pop().toLowerCase();
    if (!ALLOWED.includes(ext)) return toast(`${f.name}: only PDF, Word, JPG and PNG files are accepted.`, "err");
    if (f.size > MAX_MB * 1024 * 1024) return toast(`${f.name} is larger than ${MAX_MB} MB.`, "err");
    const btn = inp.closest("label"); btn.classList.add("busy"); inp.disabled = true;
    try {
      const path = PREVIEW_MODE ? null : await db.uploadFile(p.id, f);
      db.addStageFile(user, p.id, key, slot, { name: f.name, size: f.size, type: f.type, uploaded_at: new Date().toISOString(), ...(path ? { path } : {}) }, docLabel(key, slot));
      toast(`${docLabel(key, slot)} attached.`); fire();
    } catch (e) { btn.classList.remove("busy"); inp.disabled = false; toast(e.message, "err"); }
  }));
  root.querySelectorAll("[data-strm]").forEach((b) => b.addEventListener("click", async () => {
    const [key, slot, i] = b.dataset.strm.split(":");
    const f = p.stages?.[key]?.files?.[slot]?.[Number(i)]; if (!f) return;
    if (!(await modal({ title: "Remove this document?", body: `${esc(f.name)} will no longer be listed under ${esc(docLabel(key, slot))}. The removal stays in the project's activity.`, confirm: "Remove", danger: true }))) return;
    try { db.removeStageFile(user, p.id, key, slot, Number(i), docLabel(key, slot)); toast("Document removed."); fire(); } catch (e) { toast(e.message, "err"); }
  }));
}
