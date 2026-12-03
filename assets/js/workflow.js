// The seven-stage District → Division workflow: statuses, allowed moves and what each stage records.
// The database enforces the same moves (supabase/seven-stage-update.sql).

export const MAJOR_STAGES = [
  { key: "s1", name: "Submission to District", sub: "Research proposal received", color: "#64748B" },
  { key: "s2", name: "District Screening and Technical Review", sub: "Compliance checking and evaluation", color: "#2563EB" },
  { key: "s3", name: "District Approval", sub: "Approved for division endorsement", color: "#0F9488" },
  { key: "s4", name: "Submission to Division", sub: "Officially endorsed to the SDO", color: "#64748B" },
  { key: "s5", name: "Division Screening and Technical Review", sub: "Evaluation and validation", color: "#2563EB" },
  { key: "s6", name: "Division Acceptance", sub: "Accepted by the Schools Division Office", color: "#0F9488" },
  { key: "s7", name: "Division Approval", sub: "Official research approval", color: "#15803D" },
];
export const STAGE_COUNT = MAJOR_STAGES.length;
// short names for the small stage tracker on project cards
export const STAGE_SHORT = ["Submitted", "District review", "District approval", "To Division", "Division review", "Accepted", "Approved"];
// What comes after the Division decision (not counted in the seven).
export const AFTER_STAGES = [
  { key: "implementation", name: "Implementation and Monitoring" },
  { key: "final", name: "Final Evaluation" },
  { key: "dissemination", name: "Dissemination", cond: true },
  { key: "publication", name: "Publication", cond: true },
  { key: "archiving", name: "Digital Archiving" },
];
export const STAGES = [...MAJOR_STAGES, ...AFTER_STAGES];

// group = badge color; done = major stages completed while in this status (null: depends on the history);
// text = what it means to the researcher; next = [researcher's next action, administrator's next action]
export const STATUSES = {
  "Draft": { group: "draft", done: 0, text: "This proposal has not been submitted yet.", next: ["Complete and submit your proposal", "Waiting for researcher to submit"] },
  "Received by District": { group: "recv", level: "district", done: 1, days: 7, text: "The District Research Office received your research proposal.", next: ["Await district screening", "Start district screening"] },
  "Under District Screening": { group: "under", level: "district", done: 1, days: 7, text: "The District Research Office is checking your submission for completeness and compliance.", next: ["Await the screening result", "Record the screening outcome"] },
  "Under District Technical Review": { group: "under", level: "district", done: 1, days: 14, text: "Research proposal is currently undergoing technical evaluation at the District level.", next: ["Await technical review results and comply with recommendations, if any", "Complete the district technical review"] },
  "Returned to Proponent": { group: "returned", level: "district", done: null, days: 14, text: "Please revise your research. Open it on the website to see what to change, then resubmit.", next: ["Revise and resubmit your research", "Waiting for the researcher's revision"] },
  "Resubmitted to District": { group: "recv", level: "district", done: null, days: 14, text: "The District Research Office received your revised research.", next: ["Await the review of your revision", "Review the revised submission"] },
  "District Approved": { group: "okay", level: "district", done: 3, days: 7, text: "Congratulations! The District approved your research for endorsement to the Division.", next: ["Await endorsement to the Division", "Endorse to the Division"] },
  "Endorsed to Division": { group: "recv", level: "division", done: 3, days: 7, text: "Your research was officially endorsed to the Schools Division Office.", next: ["Await receipt by the Division", "Record the Division's proof of receipt"] },
  "Received by Division": { group: "recv", level: "division", done: 4, text: "The Schools Division Office received your research.", next: ["Await division screening", "Record the start of division screening"] },
  "Under Division Screening": { group: "under", level: "division", done: 4, text: "The Schools Division Office is screening your research.", next: ["Await the division screening result", "Record the division screening outcome"] },
  "Under Division Technical Review": { group: "under", level: "division", done: 4, text: "Research proposal is currently undergoing technical evaluation at the Division level.", next: ["Await technical review results and comply with recommendations, if any", "Record the division review result"] },
  "Returned to District": { group: "returned", level: "division", done: 4, days: 7, text: "The Division returned your research to the District with recommendations.", next: ["Await instructions from the District Research Office", "Send the revisions to the researcher, or resubmit to the Division"] },
  "Resubmitted to Division": { group: "recv", level: "division", done: 4, text: "Your revised research was resubmitted to the Schools Division Office.", next: ["Await the Division's review of the revision", "Record the Division's next action"] },
  "Division Accepted": { group: "okay", level: "division", done: 6, text: "Congratulations! The Schools Division Office accepted your research.", next: ["Await the Division's approval", "Record the Division's approval"] },
  "Division Approved": { group: "okay", level: "division", done: 7, text: "Congratulations! The Schools Division Office approved your research.", next: ["Start implementation", "Confirm implementation start"] },
  "Ongoing Implementation": { group: "ongoing", done: 7, after: true, days: 90, text: "Your research is now in implementation.", next: ["Post milestone updates", "Monitor implementation"] },
  "For Final Evaluation": { group: "ongoing", done: 7, after: true, days: 14, text: "Your research is ready for final evaluation.", next: ["Submit completion evidence", "Conduct final evaluation"] },
  "For Dissemination": { group: "ongoing", done: 7, after: true, days: 30, text: "Your research is set for dissemination.", next: ["Disseminate findings", "Record dissemination"] },
  "Published": { group: "done", done: 7, after: true, text: "Your research is now published in the district repository.", next: ["Published", "Archive to repository"] },
  "Completed": { group: "done", done: 7, after: true, text: "Congratulations! Your research is completed.", next: ["Completed", "Archive to repository"] },
  "Archived": { group: "done", done: 7, after: true, text: "Your research record is in the district repository.", next: ["Archived in repository", "Archived in repository"] },
  "Rejected": { group: "stop", done: null, text: "Your research was not approved. Open it on the website to see the reason.", next: ["Closed: rejected", "Closed: rejected"] },
  "Withdrawn": { group: "stop", done: null, text: "This research was withdrawn.", next: ["Closed: withdrawn", "Closed: withdrawn"] },
};
export const TERMINAL = ["Archived", "Rejected", "Withdrawn"];
export const DISTRICT = Object.keys(STATUSES).filter((s) => STATUSES[s].level === "district");
export const DIVISION = Object.keys(STATUSES).filter((s) => STATUSES[s].level === "division");
export const DECIDED = ["Division Accepted", "Division Approved"];
export const AT_DIVISION = DIVISION.filter((s) => !DECIDED.includes(s));
export const IMPLEMENTING = ["Ongoing Implementation", "For Final Evaluation", "For Dissemination"];
export const DONE = ["Completed", "Published", "Archived"];
// decisions that send the research back or close it
export const NEGATIVE = ["Rejected", "Returned to Proponent", "Returned to District"];

// Allowed administrator moves.
export const ADMIN_TRANSITIONS = {
  "Received by District": ["Under District Screening", "Returned to Proponent"],
  "Under District Screening": ["Under District Technical Review", "Returned to Proponent", "Rejected"],
  "Under District Technical Review": ["District Approved", "Returned to Proponent", "Rejected"],
  "Resubmitted to District": ["Under District Screening", "Under District Technical Review", "Returned to Proponent", "Resubmitted to Division", "For Final Evaluation"],
  "District Approved": ["Endorsed to Division", "Returned to Proponent"],
  "Endorsed to Division": ["Received by Division"],
  "Received by Division": ["Under Division Screening"],
  "Under Division Screening": ["Under Division Technical Review", "Returned to District", "Rejected"],
  "Under Division Technical Review": ["Division Accepted", "Division Approved", "Returned to District", "Rejected"],
  "Returned to District": ["Returned to Proponent", "Resubmitted to Division"],
  "Resubmitted to Division": ["Under Division Screening", "Under Division Technical Review"],
  "Division Accepted": ["Division Approved", "Returned to District", "Rejected"],
  "Division Approved": ["Ongoing Implementation"],
  "Ongoing Implementation": ["For Final Evaluation"],
  "For Final Evaluation": ["Completed", "For Dissemination", "Returned to Proponent"],
  "For Dissemination": ["Published"],
  "Published": ["Archived"],
  "Completed": ["Archived"],
};

// Names used before the six- and seven-stage workflow; old history entries still carry them.
export const LEGACY = {
  "Submitted": "Received by District", "Under Initial Screening": "Under District Screening", "Under Technical Review": "Under District Technical Review",
  "Returned for Revision": "Returned to Proponent", "Revision Resubmitted": "Resubmitted to District", "Pending Ethics Review": "Under District Technical Review",
  "Pending Approval": "Under District Technical Review", "Approved": "District Approved",
};
export const canon = (s) => LEGACY[s] || s;

const newestFirst = (p) => [...(p.history || [])].reverse();
// the status this project was in just before it last entered `status`
const before = (p, status) => canon(newestFirst(p).find((h) => h.to && canon(h.to) === status)?.from || "");
const everIn = (p, list) => (p.history || []).some((h) => h.to && list.includes(canon(h.to)));
export const wasReturned = (p) => everIn(p, ["Returned to Proponent"]);

// Moves offered for this project: a revised study goes back to whoever asked for the revision.
export function adminMoves(p) {
  const all = ADMIN_TRANSITIONS[p.status] || [];
  if (p.status !== "Resubmitted to District") return all;
  const from = before(p, "Returned to Proponent");
  if (from === "Returned to District") return ["Resubmitted to Division", "Under District Technical Review", "Returned to Proponent"];
  if (from === "For Final Evaluation") return ["For Final Evaluation", "Returned to Proponent"];
  return ["Under District Screening", "Under District Technical Review", "Returned to Proponent"];
}
export function majorDone(p, status = p.status, depth = 0) {
  const s = STATUSES[status];
  if (!s) return 0;
  if (s.done !== null) return s.done;
  const floor = ["Withdrawn", "Rejected"].includes(status) ? 0 : 1;
  const from = before(p, status);
  if (!from || depth > 5) return floor;
  return Math.max(floor, majorDone(p, from, depth + 1));
}
// One entry per major stage: done | current | returned | pending | closed | none.
// "none" = older records that were implemented before the Division stages were tracked here.
export function stageStates(p) {
  const n = majorDone(p), st = STATUSES[p.status] || {};
  const closed = ["Rejected", "Withdrawn"].includes(p.status);
  const skipped = n === STAGE_COUNT && st.after && !everIn(p, DIVISION);
  const waiting = ["Received by District", "District Approved", "Received by Division", "Division Accepted"].includes(p.status); // the next stage hasn't started
  return MAJOR_STAGES.map((s, i) => {
    let state = "pending";
    if (i < n) state = skipped && i >= 3 ? "none" : "done";
    else if (closed) state = "closed";
    else if (i === n && p.status !== "Draft") state = st.group === "returned" ? "returned" : waiting ? "next" : "current";
    return { ...s, state };
  });
}
export const STATE_LABEL = { done: "Completed", current: "In Progress", next: "Pending", returned: "Returned", pending: "Pending", closed: "Closed", none: "Not recorded" };
export function nextAction(p, role = "teacher") { return (STATUSES[p.status]?.next || ["", ""])[role === "teacher" ? 0 : 1]; }
// Feedback released since the latest move, otherwise what the status means.
export function latestRemarks(p) {
  const moved = newestFirst(p).find((h) => h.to);
  const fb = (p.feedback || []).at(-1);
  if (fb && (!moved || new Date(fb.at) >= new Date(moved.at) - 1000)) return { text: fb.text, at: fb.at, by: fb.by };
  return { text: STATUSES[p.status]?.text || "", at: moved?.at || p.updated_at, by: null };
}

// Every decision on the study, newest first: the status it moved to, the reason / basis, and the feedback released with it.
export function decisions(p) {
  const list = (p.history || []).filter((h) => h.to && h.actor !== p.owner_id)
    .map((h) => ({ to: h.to, from: h.from, reason: h.note || "", feedback: "", at: h.at, by: h.actor }));
  for (const f of p.feedback || []) {
    // feedback is saved in the same moment as its decision: pair it with the closest one by the same person
    let best = null, gap = 3000;
    for (const d of list) { const g = Math.abs(new Date(f.at) - new Date(d.at)); if (d.by === f.by && !d.feedback && g < gap) { best = d; gap = g; } }
    if (best) best.feedback = f.text;
    else list.push({ to: "", reason: "", feedback: f.text, at: f.at, by: f.by }); // an evaluator's recommendation
  }
  return list.sort((a, b) => new Date(b.at) - new Date(a.at));
}

/* ---------------- what each stage records ---------------- */
export const CHECKLIST = [
  ["manuscript", "Complete research proposal"], ["appendices", "Required forms and appendices"], ["agenda", "Aligned with the research agenda"],
  ["ethics", "Ethics and informed consent"], ["format", "Format, citations and originality"],
];
// auto = the status whose date fills the field when it's left blank
export const STAGE_FIELDS = {
  s2: {
    fields: [{ k: "review_date", label: "Review date", type: "date" }, { k: "comments", label: "Comments and suggestions", type: "textarea" }, { k: "revisions", label: "Revision requirements", type: "textarea" }],
    docs: [["review_form", "Accomplished review form"]],
  },
  s3: {
    fields: [{ k: "date", label: "Date approved", type: "date", auto: ["District Approved"] }, { k: "authority", label: "Approving authority" }],
    docs: [["manuscript", "Final reviewed manuscript"], ["endorsement", "District endorsement"]],
  },
  s4: {
    fields: [{ k: "date", label: "Date endorsed", type: "date", auto: ["Endorsed to Division"] }, { k: "number", label: "Transmittal / endorsement number" }],
    docs: [["submitted", "Submitted documents"], ["receipt", "Proof of receipt"]],
  },
  s5: {
    fields: [{ k: "review_date", label: "Review date", type: "date" }, { k: "comments", label: "Technical comments", type: "textarea" }, { k: "revisions", label: "Required revisions", type: "textarea" }, { k: "action", label: "Compliance or action taken", type: "textarea" }],
    docs: [["matrix", "Compliance / action taken matrix"], ["manuscript", "Revised manuscript"]],
  },
  s6: {
    fields: [{ k: "date", label: "Date accepted", type: "date", auto: ["Division Accepted"] }, { k: "remarks", label: "Acceptance remarks", type: "textarea" }],
    docs: [["acceptance", "Acceptance document"]],
  },
  s7: {
    fields: [{ k: "decision", label: "Final decision", type: "select", options: ["", "Approved", "Not approved"] }, { k: "date", label: "Date approved", type: "date", auto: ["Division Approved"] }],
    docs: [["approval", "Official approval document"], ["manuscript", "Approved manuscript"]],
  },
};
// asked for in the decision window itself: [stage, field keys]
export const MOVE_FIELDS = {
  "District Approved": ["s3", ["date", "authority"]],
  "Endorsed to Division": ["s4", ["date", "number"]],
  "Division Accepted": ["s6", ["date"]],
  "Division Approved": ["s7", ["date"]],
};
const ymd = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const today = () => ymd(new Date());
export function stageValue(p, key, f) {
  const v = p.stages?.[key]?.[f.k];
  if (v) return v;
  for (const st of f.auto || []) { const h = newestFirst(p).find((x) => x.to && canon(x.to) === st); if (h) return ymd(h.at); }
  if (key === "s7" && f.k === "decision") {
    if (everIn(p, ["Division Approved"])) return "Approved";
    return p.status === "Rejected" && majorDone(p) >= 4 ? "Not approved" : "";
  }
  return "";
}

/* ---------------- files given back for revision ---------------- */
// Administrators attach the corrected / commented file when they return a study; stored under stages.rv (administrators only).
export const returnedFiles = (p) => p.stages?.rv?.files || [];
// the newest return to the researcher: reason, revision items and the files that came with it
export function latestReturn(p) {
  const d = decisions(p).find((x) => canon(x.to) === "Returned to Proponent");
  if (!d) return null;
  const files = returnedFiles(p).filter((f) => Math.abs(new Date(f.uploaded_at) - new Date(d.at)) < 600000 || f.at === d.at);
  return { ...d, files };
}
