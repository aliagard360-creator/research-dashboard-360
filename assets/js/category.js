// Immersive, interactive page for each development initiative (Research, IGP, Innovation).
// Shown publicly at #/category/<ID> and inside the portals at #/t/category/<ID> and #/a/category/<ID>.
import { icon } from "./icons.js?v=202612040509";
import { db, CATEGORIES } from "./store.js?v=202612040509";
import { esc } from "./ui.js?v=202612040509";
import { LOGO } from "./shell.js?v=202612040509";
import { projectCard } from "./pages.js?v=202612040509";

/* ---------- content for each category ---------- */
export const CAT_CONTENT = {
  AR: {
    tagline: "Solve a real problem in your classroom or school.",
    intro: "Research comes in two types. Action Research is a cycle: you notice a learning problem, try a planned intervention, gather evidence and reflect on what changed. Applied Research studies a practical school or community question and uses the findings to improve programs and decisions. When you submit, choose which type yours is.",
    who: ["Classroom teachers", "Master teachers", "School heads", "Learning support staff"],
    steps: [
      ["Identify the problem", "Pick one specific, observable problem in your class or school, such as low reading fluency in one section. Gather baseline evidence so you can measure change later."],
      ["Plan the intervention", "Choose a strategy that could solve it, define your participants and instruments, and set your research questions. Plan how you will protect learners' privacy."],
      ["Act", "Carry out the intervention for the planned period. Keep notes and records as you go."],
      ["Observe and measure", "Collect the same evidence as your baseline: test scores, observation checklists, attendance or work samples."],
      ["Reflect and share", "Compare before and after, explain what worked and why, and share the results with your school. A good finding often becomes the next cycle."],
    ],
    needs: ["Statement of the problem", "Research questions", "Research design and participants", "Ethical considerations (consent and assent)", "Proposal manuscript (PDF or Word)"],
    topics: ["Reading fluency", "Numeracy skills", "Learner attendance", "Classroom management", "Formative assessment", "Inclusive education", "Learner well-being", "Science process skills"],
    tool: "cycle",
    example: ["Peer reading sessions and reading fluency of Grade 3 learners", "Many Grade 3 learners read below grade level, and peer reading may help."]
  },
  IGP: {
    tagline: "Turn school resources into support for learners.",
    intro: "An Income Generating Project is a small school enterprise. It uses school resources, skills or space to earn income that goes back into school programs, and it is documented and reported like research.",
    who: ["School heads", "TLE and livelihood teachers", "School finance staff", "Teachers with community partners"],
    steps: [
      ["Find the opportunity", "Look at what the school has (space, equipment, skills) and what the community needs."],
      ["Write the business plan", "Describe the product or service, target buyers, budget, funding source and who manages the money."],
      ["Get approval", "Submit the plan for screening and evaluation. IGPs need a clear budget before approval."],
      ["Operate and keep records", "Run the project and record all income, expenses and stock. Records are your evidence."],
      ["Report and reinvest", "Report results each period and show how income supported school programs."],
    ],
    needs: ["Target beneficiaries", "Funding source", "Budget in pesos", "Implementation plan and participants", "Proposal manuscript (PDF or Word)"],
    topics: ["School garden produce", "Seedling nursery", "Printing and binding", "Food processing", "Handicrafts", "Recycling and upcycling", "Tailoring services", "Hydroponics"],
    tool: "calculator",
    example: ["School seedling nursery for the community", "Selling vegetable seedlings can fund our feeding program supplies."]
  },
  INN: {
    tagline: "Build something new that makes learning better.",
    intro: "An Innovation is a new program, material, tool or practice that improves how learners learn or how schools run. It is designed, piloted, measured and then shared so other schools can adopt it.",
    who: ["Teachers with a new idea", "ICT coordinators", "School heads", "Teams across schools"],
    steps: [
      ["Spot the gap", "Name the problem current practice doesn't solve, and who it affects."],
      ["Design the innovation", "Describe what is new, how it works and what it needs. Keep a first version simple."],
      ["Pilot it", "Try it with a small group first and record what happens."],
      ["Measure results", "Compare against how things were before. Collect evidence that it works."],
      ["Scale and share", "Improve it, document it and help other schools adopt it."],
    ],
    needs: ["Target beneficiaries", "Design of the innovation", "Participants and pilot plan", "How results will be measured", "Proposal manuscript (PDF or Word)"],
    topics: ["Learning apps", "Contextualized materials", "QR learning stations", "Parent partnership programs", "Monitoring tools", "Gamified lessons", "Reading corners", "Learner tracking"],
    tool: "canvas",
    example: ["QR learning stations for Grade 5 numeracy", "QR-coded challenges around the campus can make fractions practice more engaging."]
  },
};

const counts = (list) => ({
  total: list.length,
  active: list.filter((p) => !["Draft", "Completed", "Published", "Archived", "Rejected", "Withdrawn"].includes(p.status)).length,
  done: list.filter((p) => ["Completed", "Published", "Archived"].includes(p.status)).length,
});

/* ---------- page ---------- */
const TYPE_PAGES = {
  action: { name: "Action Research", type: "Action Research", tagline: "Solve a real problem in your classroom or school.", intro: "Action Research is a cycle: you notice a learning problem in your class or school, try a planned intervention, gather evidence and reflect on what changed." },
  applied: { name: "Applied Research", type: "Applied Research", tagline: "Answer a practical question that improves school programs.", intro: "Applied Research studies a practical school or community question and uses the findings to improve programs, services and decisions." },
};

export function categoryPage(portal, user, id, q) {
  const cat = CATEGORIES.find((c) => c.id === String(id || "").toUpperCase());
  if (!cat) return null;
  const tp = cat.id === "AR" ? TYPE_PAGES[q?.get?.("type")] : null;
  const k = tp ? { ...CAT_CONTENT[cat.id], tagline: tp.tagline, intro: tp.intro } : CAT_CONTENT[cat.id];
  const nm = tp ? tp.name : cat.name;
  const ofType = (p) => !tp || p.research_type === tp.type;
  const isTeacher = user?.role === "teacher" && portal === "t";
  const isAdmin = portal === "a" && ["admin", "superadmin"].includes(user?.role);
  const mine = isTeacher || isAdmin ? db.visibleProjects(user).filter((p) => p.category === cat.id && ofType(p)) : [];
  const repo = db.repositoryItems(portal ? user : null).filter((p) => p.category === cat.id && ofType(p));
  const district = db.projects().filter((p) => p.status !== "Draft" && p.category === cat.id && ofType(p));
  const n = isTeacher ? counts(mine) : counts(district);
  const scopeWord = isTeacher ? "Your" : "District";
  const startHref = isTeacher ? `#/t/submit?cat=${cat.id}${tp ? `&type=${q.get("type")}` : ""}` : user ? null : "#/login/teacher";

  const switcher = `<nav class="cat-switch" aria-label="Development initiatives">${CATEGORIES.map((c) => `<a href="${portal ? `#/${portal}/category/${c.id}` : `#/category/${c.id}`}" style="--c:${c.color}" class="${c.id === cat.id ? "on" : ""}" ${c.id === cat.id ? 'aria-current="page"' : ""}>${icon(c.icon)}<span>${esc(c.name)}</span></a>`).join("")}</nav>`;

  const projectList = isTeacher || isAdmin
    ? (mine.length ? `<div class="proj-grid">${mine.slice(0, 6).map((p) => projectCard(p, portal)).join("")}</div>${mine.length > 6 ? `<p class="small"><a href="${isTeacher ? "#/t/projects" : "#/a/research"}?cat=${cat.id}">See all ${mine.length} projects</a></p>` : ""}`
      : `<div class="empty"><div class="ic" style="background:color-mix(in srgb, var(--c) 14%, transparent);color:var(--c)">${icon(cat.icon)}</div><h3>${isTeacher ? `Start your first ${esc(nm)}` : `No ${esc(nm)} submissions yet`}</h3><p>${isTeacher ? "Open the submission wizard to begin." : "Submitted projects in this category will appear here."}</p>${isTeacher ? `<a class="btn btn-cat" href="${startHref}">${icon("plus")}Start a submission</a>` : ""}</div>`)
    : (repo.length ? `<div class="card-grid">${repo.slice(0, 6).map((p) => `<article class="content-card"><div class="body"><h3>${esc(p.title)}</h3><p class="small muted">${esc((p.abstract || "").slice(0, 160))}</p><div class="meta">${esc(db.school(p.school_id)?.name || "")} · ${new Date(p.submitted_at).getFullYear()}</div></div></article>`).join("")}</div>`
      : `<p class="muted">Completed ${esc(nm)} studies approved for public viewing will appear here.</p>`);

  const base = portal ? `#/${portal}/category/AR` : "#/category/AR";
  const typeSwitch = cat.id === "AR" ? `<nav class="type-switch" aria-label="Type of research">${[["", "All research"], ["action", "Action Research"], ["applied", "Applied Research"]].map(([t, l]) => { const on = (tp ? q.get("type") : "") === t; return `<a href="${base}${t ? `?type=${t}` : ""}" class="${on ? "on" : ""}" ${on ? 'aria-current="page"' : ""}>${l}</a>`; }).join("")}</nav>` : "";

  const html = `<div class="cat-page" style="--c:${cat.color}">
    ${switcher}${typeSwitch}
    <section class="cat-hero">
      <div class="cat-hero-txt">
        <span class="cat-kicker">${icon(cat.icon)} Development initiative</span>
        <h1>${esc(nm)}</h1>
        <p class="cat-tag">${esc(k.tagline)}</p>
        <p class="cat-intro">${esc(k.intro)}</p>
        <div class="row">${startHref ? `<a class="btn btn-onc" href="${startHref}">${icon("plus")}${isTeacher ? `Start ${esc(tp ? nm : cat.short)} submission` : "Sign in to submit"}</a>` : ""}</div>
      </div>
      <div class="cat-orb" aria-hidden="true"><span class="ring r1"></span><span class="ring r2"></span><span class="dot d1"></span><span class="dot d2"></span><span class="dot d3"></span><span class="core">${icon(cat.icon)}</span></div>
      <div class="cat-stats">
        <div><b data-count="${n.total}">0</b><span>${scopeWord} ${isTeacher ? "projects" : "submissions"}</span></div>
        <div><b data-count="${n.active}">0</b><span>In progress</span></div>
        <div><b data-count="${n.done}">0</b><span>Completed</span></div>
      </div>
    </section>

    <section class="reveal cat-panel"><div class="cat-panel-head"><h2>${isTeacher ? `Your ${esc(nm)} projects` : isAdmin ? `District ${esc(nm)} projects` : `Completed ${esc(nm)} studies`}</h2></div>${projectList}</section>
  </div>`;

  return {
    title: nm,
    crumbs: [["Development Initiatives", portal ? `#/${portal}/category/${cat.id}` : "#/"], ...(tp ? [["Research", portal ? `#/${portal}/category/AR` : "#/category/AR"]] : [])],
    html,
    bind(root) { bindCategory(root); },
  };
}

/* ---------- public wrapper (no portal shell) ---------- */
export function publicCategoryHtml(user, page) {
  return `<header class="home-header"><div class="inner">
      <a class="brand" href="#/"><img class="brand-logo" src="${LOGO}" alt="Aliaga District seal"><div><b>RESEARCH DASHBOARD 360</b><small>Schools District of Aliaga</small></div></a>
      <div class="row"><a class="btn btn-ghost btn-sm" href="#/">${icon("left")}Home</a>${user ? `<a class="btn btn-ink btn-sm" href="${user.role === "teacher" ? "#/t/dashboard" : "#/a/dashboard"}">My workspace</a>` : `<a class="btn btn-ink btn-sm" href="#/login/teacher">Sign in</a>`}</div></div></header>
    <main class="wrap" style="padding-top:12px;padding-bottom:40px">${page.html}</main>`;
}

/* ---------- interactions ---------- */
function bindCategory(root) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // count-up numbers and scroll reveal
  const countUp = (el) => {
    const target = Number(el.dataset.count) || 0;
    if (reduce || !target) { el.textContent = target; return; }
    const t0 = performance.now();
    const tick = (t) => { const p = Math.min(1, (t - t0) / 900); el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  root.querySelectorAll("[data-count]").forEach(countUp);
  const reveals = root.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) reveals.forEach((r) => r.classList.add("in"));
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
    reveals.forEach((r) => io.observe(r));
    setTimeout(() => reveals.forEach((r) => r.classList.add("in")), 4000); // never leave a section hidden
  }
}
