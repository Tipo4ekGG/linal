"use strict";

const main = document.querySelector("#main");
const search = document.querySelector("#query");
const storageKey = "linal-solved-v1";
const controlStorageKey = "linal-control-solved-v1";
const topicMap = new Map(topics.map(topic => [topic.id, topic]));
const formulaMap = new Map(formulas.map(formula => [formula.id, formula]));
const algorithmMap = new Map(algorithms.map(algorithm => [algorithm.id, algorithm]));
const taskMap = new Map(tasks.map(task => [task.id, task]));
const ticketParts = [
  ["1. Ранг, базис и разложение", "choose-basis"],
  ["2. Собственные значения и векторы", "eigenvectors"],
  ["3а. Метод Лагранжа", "lagrange-squares"],
  ["3б. Критерий Сильвестра", "apply-sylvester"]
];
const sections = ["theory","formulas","algorithms","practice"];
const filters = { formulas:"all", algorithms:"all", practice:"all" };
let practiceMode = "list";
let randomTask = null;
let solved = new Set();
let controlSolved = new Set();

try {
  const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(ids)) solved = new Set(ids.filter(id => tasks.some(task => task.id === id)));
} catch {}

try {
  const ids = JSON.parse(localStorage.getItem(controlStorageKey) || "[]");
  if (Array.isArray(ids)) controlSolved = new Set(ids);
} catch {}

function escapeHTML(value) {
  const entities = {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
  return String(value).replace(/[&<>"']/g, char => entities[char]);
}

function readable(value, formatCell = matrixCell) {
  return escapeHTML(value).replace(/[|{]?\[\[[^\[\]]+\](?:,\[[^\[\]]+\])*\]\|?/g, matrix => {
    const system = matrix.startsWith("{");
    const determinant = matrix.startsWith("|") && matrix.endsWith("|");
    const rows = Array.from(matrix.matchAll(/\[([^\[\]]+)\]/g), ([, row]) => {
      const [left, right] = row.split("|");
      const leftCells = left.split(",").map(cell => formatCell(cell));
      const rightCells = right?.split(",").map((cell, index) => formatCell(cell, index === 0)) ?? [];
      return '<mtr>' + [...leftCells, ...rightCells].join("") + '</mtr>';
    });
    const open = system ? "{" : determinant ? "|" : "(";
    const close = system ? "" : '<mo>' + (determinant ? "|" : ")") + '</mo>';
    const tableClass = matrix.slice(1, -1).includes("|") ? ' class="augmented-matrix"' : "";
    const alignment = system ? ' columnalign="left"' : "";
    return '<math><mrow><mo>' + open + '</mo><mtable' + tableClass + alignment + ' columnspacing=".6em">'
      + rows.join("") + '</mtable>' + close + '</mrow></math>';
  }).replace(/([xb0])↓/g, (_, symbol) => {
    const base = symbol === "0" ? "<mn>0</mn>" : "<mi>" + symbol + "</mi>";
    return "<math><msup>" + base + "<mo>↓</mo></msup></math>";
  });
}

function matrixCell(cell, separated = false) {
  const fraction = cell.trim().match(/^([−-]?\d+)\/(\d+)$/);
  const value = fraction ? '<mfrac><mn>' + fraction[1] + '</mn><mn>' + fraction[2] + '</mn></mfrac>'
    : '<mtext>' + cell + '</mtext>';
  return '<mtd' + (separated ? ' class="matrix-divider"' : '') + '>' + value + '</mtd>';
}

function vectorCell(cell) {
  const terms = cell.trim().split(/(\d+\/\d+|[+−])/).filter(term => term.trim());
  const math = terms.map(term => {
    if (term === "+" || term === "−") return '<mo>' + term + '</mo>';
    const fraction = term.match(/^(\d+)\/(\d+)$/);
    if (fraction) return '<mfrac><mn>' + fraction[1] + '</mn><mn>' + fraction[2] + '</mn></mfrac>';
    return '<mtext>' + term.trim() + '</mtext>';
  }).join("");
  return '<mtd><mrow>' + math + '</mrow></mtd>';
}

function heading(title, body = "") {
  return '<div class="page-title"><h1>' + escapeHTML(title) + '</h1>'
    + (body ? '<p class="lead">' + escapeHTML(body) + '</p>' : "") + '</div>';
}

function topicList(active) {
  return '<div class="topic-list">' + topics.map((topic, index) =>
    '<a class="topic-row" href="#topic/' + topic.id + '"' + (active === topic.id ? ' aria-current="page"' : '') + '>'
      + '<span class="topic-number">' + (index + 1) + '</span><span><strong>' + escapeHTML(topic.title)
      + '</strong><small>' + escapeHTML(topic.lead) + '</small></span><span class="arrow" aria-hidden="true">→</span></a>'
  ).join("") + '</div>';
}

function home() {
  return `<section class="hero">
    <div><p class="eyebrow">Курс ВАВТ</p><h1>Линейная алгебра</h1><p class="lead">Конспекты лекций, формулы, алгоритмы решения и задачи для практики.</p></div>
    <div class="hero-equation"><span>Ax = λx</span><small>Собственные значения и векторы</small></div>
  </section>
  <div class="shortcuts">
    <a class="card" href="#formulas"><h3>Формулы <span class="arrow" aria-hidden="true">→</span></h3><p>Правила с примерами (${formulas.length})</p></a>
    <a class="card" href="#algorithms"><h3>Алгоритмы <span class="arrow" aria-hidden="true">→</span></h3><p>Решения по шагам (${algorithms.length})</p></a>
    <a class="card" href="#practice"><h3>Тренажёр <span class="arrow" aria-hidden="true">→</span></h3><p>Задачи с подсказками и проверкой (${tasks.length})</p></a>
  </div>
  <div class="task-actions">
    <a class="button primary" href="#control">Подготовка к контрольной</a>
    <a class="text-link" href="#ticket/19">Полное решение билета №19 матрицами</a>
  </div>
  <section class="contents"><h2>Темы курса</h2>${topicList()}</section>`;
}

function formulaCard(item) {
  const method = algorithms.find(algorithm => algorithm.topic === item.topic && algorithm.formulaIds.includes(item.id));
  return `<article class="card" id="formula-${item.id}">
    <h3>${escapeHTML(item.title)}</h3>
    <div class="formula math-scroll">${readable(item.formula)}</div>
    <p>${readable(item.rule)}</p>
    <p class="formula-example"><strong>Пример.</strong> ${readable(item.example)}</p>
    ${method ? `<p><a class="text-link" href="#algorithm/${method.id}">Посмотреть решение по шагам</a></p>` : ""}
  </article>`;
}

function topicPage(topic) {
  const index = topics.indexOf(topic);
  const topicFormulas = formulas.filter(item => item.topic === topic.id);
  const topicAlgorithms = algorithms.filter(item => item.topic === topic.id);
  const topicTasks = tasks.filter(task => task.topic === topic.id);
  const controlLinks = controlVariants.flatMap(group => group.tasks
    .filter(task => task.topics.includes(topic.id))
    .map(task => `<li><a class="text-link" href="#control/${group.id}/${task.number}">${escapeHTML(group.title)} · №${task.number}. ${escapeHTML(task.title)}</a></li>`));
  return `<div class="crumbs"><a class="text-link" href="#theory">Теория</a> / ${escapeHTML(topic.source)}</div>
    <div class="reader-layout">
      <article class="reader">
        <p class="eyebrow">${escapeHTML(topic.source)} · ${escapeHTML(topic.pages)}</p>
        <h1>${escapeHTML(topic.title)}</h1>
        <p class="lead">${escapeHTML(topic.lead)}</p>
        ${topic.sections.map(([title,body,example]) => `<section><h2>${escapeHTML(title)}</h2><div class="math-scroll">${readable(body)}</div><p class="formula math-scroll"><strong>Пример.</strong> ${readable(example)}</p></section>`).join("")}
        <div class="task-actions">
          ${topicFormulas.length ? `<a class="button" href="#formulas/${topic.id}">Формулы темы (${topicFormulas.length})</a>` : ""}
          ${topicAlgorithms.length ? `<a class="button" href="#algorithms/${topic.id}">Алгоритмы темы (${topicAlgorithms.length})</a>` : ""}
          ${topicTasks.length ? `<a class="button primary" href="#practice/${topic.id}">Решить задачи (${topicTasks.length})</a>` : ""}
        </div>
        ${controlLinks.length ? `<section><h2>Задачи с контрольной и дополнительных листов</h2><ul>${controlLinks.join("")}</ul></section>` : ""}
        <div class="task-actions">
          ${index > 0 ? '<a class="text-link" href="#topic/' + topics[index-1].id + '">← Предыдущая тема</a>' : ""}
          ${index + 1 < topics.length ? '<a class="text-link" href="#topic/' + topics[index+1].id + '">Следующая тема →</a>' : ""}
        </div>
      </article>
      <aside class="side" aria-label="Оглавление">${topicList(topic.id)}</aside>
    </div>`;
}

function filterControl(view) {
  return `<label>Тема <select id="topic-filter" data-view="${view}"><option value="all">Все темы</option>
  ${topics.map(topic => `<option value="${topic.id}" ${filters[view] === topic.id ? "selected" : ""}>${escapeHTML(topic.title)}</option>`).join("")}</select></label>`;
}

function formulaPage() {
  const list = formulas.filter(item => filters.formulas === "all" || item.topic === filters.formulas);
  return heading("Формулы", "К каждому правилу есть пример с числами.")
    + '<div class="controls">' + filterControl("formulas") + '</div><div class="formula-grid">' + list.map(formulaCard).join("") + '</div>';
}

function algorithmsPage() {
  const list = algorithms.filter(item => filters.algorithms === "all" || item.topic === filters.algorithms);
  const ticket = filters.algorithms === "all" ? `<section class="card ticket-links">
    <h2>Билет №19</h2>
    <a class="button primary" href="#ticket/19">Открыть полное решение матрицами</a>
    <ul>
      ${ticketParts.map(([title, id]) => `<li><a class="text-link" href="#algorithm/${id}">${escapeHTML(title)}</a></li>`).join("")}
    </ul>
  </section>` : "";
  return heading("Алгоритмы", "В каждом разборе есть порядок действий, промежуточные вычисления и проверка.")
    + ticket
    + '<div class="controls">' + filterControl("algorithms") + '</div>'
    + '<div class="results-grid">' + list.map(item => `
      <a class="card" href="#algorithm/${item.id}">
        <p class="algorithm-topic">${escapeHTML(topicMap.get(item.topic).title)}</p>
        <h3>${escapeHTML(item.title)} <span class="arrow" aria-hidden="true">→</span></h3>
        <p>${escapeHTML(item.when)}</p>
      </a>`).join("") + '</div>';
}

function workedLine(line) {
  const matrixCalculation = line.includes("[[") && !/[а-яё]/iu.test(line);
  const className = matrixCalculation ? "math-scroll matrix-line" : "math-scroll";
  return '<p class="' + className + '">' + readable(line) + '</p>';
}

function workedSteps(steps) {
  return `<ol class="algorithm-steps">${steps.map(([action, ...lines]) => `
    <li>
      <strong>${readable(action)}</strong>
      ${lines.map(workedLine).join("")}
    </li>`).join("")}</ol>`;
}

function complexPlot(points, caption = "Координаты на комплексной плоскости:", diagram) {
  const edges = diagram?.connect ? points.map(([, x, y], index) => {
    const [, nextX, nextY] = points[(index + 1) % points.length];
    const dx = 32 * (nextX - x);
    const dy = 32 * (y - nextY);
    return `<span class="complex-edge" style="left:${50+32*x}%;top:${50-32*y}%;width:${Math.hypot(dx, dy)}%;transform:rotate(${Math.atan2(dy, dx)}rad)"></span>`;
  }).join("") : "";
  const tick = diagram?.imaginaryTick;
  return `<figure class="complex-figure">
    <div class="complex-plot" aria-hidden="true">
      <span class="axis-label real-axis">Re</span><span class="axis-label imaginary-axis">Im</span>
      <span class="unit-circle"></span>
      ${edges}
      ${diagram ? '<span class="complex-origin-dot"></span>' : ""}
      <span class="axis-label origin">${diagram ? "O" : "0"}</span>
      ${tick ? `<span class="complex-axis-tick" style="top:${50-32*tick[0]}%"></span><span class="axis-label complex-tick-label" style="top:${50-32*tick[0]}%">${escapeHTML(tick[1])}</span>` : ""}
      ${points.map(([label, x, y]) => `<span class="complex-point" style="left:${50+32*x}%;top:${50-32*y}%"><span>${escapeHTML(label)}</span></span>`).join("")}
    </div>
    <figcaption>${escapeHTML(caption)} ${points.map(([label, , , coordinates]) =>
      `${escapeHTML(label)} ${escapeHTML(coordinates)}`).join(", ")}.</figcaption>
  </figure>`;
}

function algorithmPage(item) {
  const task = taskMap.get(item.taskId);
  return `<div class="crumbs"><a class="text-link" href="#algorithms/${item.topic}">← Алгоритмы темы</a></div>
    <article class="reader algorithm-reader">
      <p class="eyebrow">${escapeHTML(topicMap.get(item.topic).title)}</p>
      <h1>${escapeHTML(item.title)}</h1>
      <p class="lead">${escapeHTML(item.when)}</p>
      <div class="formula math-scroll"><strong>Пример.</strong> ${readable(item.example)}</div>
      ${item.source ? `<p class="task-meta">${escapeHTML(item.source)}</p>` : ""}
      ${workedSteps(item.steps)}
      ${item.points ? complexPlot(item.points) : ""}
      <p class="note">${readable(item.check)}</p>
      <h2>Формулы</h2>
      <ul class="related-formulas">${item.formulaIds.map(id => {
        const formula = formulaMap.get(id);
        return `<li><a class="text-link" href="#formula/${id}">${escapeHTML(formula.title)}</a></li>`;
      }).join("")}</ul>
      <div class="task-actions"><a class="button primary" href="#task/${task.id}">К задаче «${escapeHTML(task.title)}»</a></div>
    </article>`;
}

function ticketPage() {
  return `<div class="crumbs"><a class="text-link" href="#algorithms">← Алгоритмы</a></div>`
    + heading("Билет №19. Решение матрицами", "Зачёт по линейной алгебре, 2022–2023.")
    + `<div class="task-list">${ticketParts.map(([title, id]) => {
      const method = algorithmMap.get(id);
      const task = taskMap.get(method.taskId);
      return `<section class="reader solution-reader">
        <h2>${escapeHTML(title)}</h2>
        <div class="formula math-scroll">${readable(method.example)}</div>
        ${workedSteps(method.steps)}
        <p class="note"><strong>Ответ.</strong> ${readable(task.answer)}</p>
        <a class="text-link" href="#task/${task.id}">К задаче в тренажёре</a>
      </section>`;
    }).join("")}</div>`;
}

function taskSolution(task, method) {
  const steps = method ? method.steps : task.steps;
  const explanation = Array.isArray(steps[0]) ? workedSteps(steps)
    : `<ol class="algorithm-steps">${steps.map(step => '<li>' + workedLine(step) + '</li>').join("")}</ol>`;
  return explanation + `<p class="math-scroll"><strong>Ответ.</strong> ${readable(task.answer)}</p>`;
}

function solutionPage(task) {
  const method = algorithmMap.get(task.workedBy);
  return `<div class="crumbs"><a class="text-link" href="#task/${task.id}">← Задача в тренажёре</a></div>
    <article class="reader solution-reader">
      <p class="eyebrow">${escapeHTML(task.source)}</p>
      <h1>${escapeHTML(task.title)}. Решение</h1>
      <div class="formula math-scroll">${readable(task.prompt)}</div>
      ${taskSolution(task, method)}
    </article>`;
}

function taskCard(task) {
  const id = escapeHTML(task.id);
  const method = algorithmMap.get(task.workedBy);
  const field = Array.isArray(task.check)
    ? '<select name="answer" aria-label="Ответ" required><option value="" selected disabled>Выбери ответ</option>'
      + task.check.map(choice => '<option>' + escapeHTML(choice) + '</option>').join("") + '</select>'
    : '<input name="answer" type="text" placeholder="Например: −3 или 1/2" aria-label="Ответ" autocomplete="off" required>';
  return `<article class="task" id="task-${id}">
    <p class="task-meta">${escapeHTML(task.source)} · <a class="text-link" href="#topic/${task.topic}">${escapeHTML(topicMap.get(task.topic).title)}</a></p>
    <h2>${escapeHTML(task.title)}</h2>
    <span class="pill solved" data-solved="${id}" ${solved.has(task.id) ? "" : "hidden"}>Решено</span>
    <p class="math-scroll">${readable(task.prompt)}</p>
    <form data-task="${id}">${field}<button class="button primary">Проверить</button></form>
    <p class="feedback" role="status"></p>
    <details><summary>Подсказка</summary><p class="math-scroll">${readable(task.hint)}</p></details>
    <details><summary>Решение по шагам</summary>${taskSolution(task, method)}</details>
    <div class="task-actions">
      <a class="text-link" href="#solution/${id}">Открыть решение целиком</a>
      ${method ? `<a class="text-link" href="#algorithm/${method.id}">Алгоритм и формулы</a>` : ""}
    </div>
  </article>`;
}

function filteredTasks() {
  return tasks.filter(task => filters.practice === "all" || task.topic === filters.practice);
}

function practicePage() {
  const list = filteredTasks();
  const completed = list.filter(task => solved.has(task.id)).length;
  const card = list.find(task => task.id === randomTask);
  return heading("Тренажёр", "Решай задачи по темам в своём темпе. Начни самостоятельно и открой подсказку, когда она понадобится.")
    + `<div class="controls">${filterControl("practice")}
      <button class="button" id="mix">${practiceMode === "random" ? "Следующая случайная" : "Случайная задача"}</button>
      ${practiceMode === "random" ? '<button class="button" id="all-tasks">К списку задач</button>' : ""}
      <a class="button primary" href="#control">Контрольная</a>
    </div>
    <p class="muted" id="progress" role="status">Решено ${completed} из ${list.length}</p>
    <div class="task-list">${(practiceMode === "random" && card ? [card] : list).map(taskCard).join("")}</div>`;
}

function examLine(line) {
  if (typeof line === "string") return workedLine(line);
  if (line.vectorEquations) {
    return `<div class="exam-vector-equations">
      ${line.vectorEquations.map(terms => `<p class="exam-vector-equation math-scroll">
        ${terms.map(term => `<span>${readable(term, vectorCell)}</span>`).join("")}
      </p>`).join("")}
    </div>`;
  }
  const { root, coefficients, result } = line.horner;
  return `<div class="math-scroll">
    <table class="horner-table" aria-label="Схема Горнера">
      <tbody>
        <tr><td></td>${coefficients.map(value => `<td>${escapeHTML(value)}</td>`).join("")}</tr>
        <tr><th scope="row">${escapeHTML(root)}</th>${result.map(value => `<td>${escapeHTML(value)}</td>`).join("")}</tr>
      </tbody>
    </table>
  </div>`;
}

function examSolutions(part, key) {
  const plot = part.points ? complexPlot(part.points, "Координаты точек (Re, Im)", part.diagram) : "";
  const views = [["Как оформить на зачёте", false], ["Показать решение по шагам", true]];
  return views.map(([label, explained]) => `
    <details class="exam-solution" name="exam-${escapeHTML(key)}">
      <summary>${label}</summary>
      <div class="exam-solution-body">
        <ol class="exam-stages" role="list">
          ${part.stages.map(([title, explanation, lines, checks = []]) => `
            <li class="exam-stage">
              <h3>${escapeHTML(title)}</h3>
              ${explained ? `<p class="exam-explanation">${readable(explanation)}</p>` : ""}
              <div class="exam-calculations">${lines.map(examLine).join("")}</div>
              ${checks.length ? `<div class="exam-check"><strong>Проверка</strong>${checks.map(workedLine).join("")}</div>` : ""}
            </li>`).join("")}
        </ol>
        ${plot}
        <div class="exam-answer"><h3>Ответ</h3>${part.answer.map(workedLine).join("")}</div>
      </div>
    </details>`).join("");
}

function controlSolutions(group, task, part, key) {
  if (group.kind === "exam") return examSolutions(part, key);
  const written = part.written ?? writtenControl[group.id]?.[Number(task.number) - 1];
  const plot = part.points ? complexPlot(part.points, "Полярные координаты (модуль; угол):") : "";
  return `${written ? `<details>
    <summary>Как оформить в контрольной</summary>
    ${written.trim().split("\n").map(workedLine).join("")}
    ${plot}
  </details>` : ""}
  <details>
    <summary>${part.title ? "Разбор · " + escapeHTML(part.title) : "Показать решение по шагам"}</summary>
    ${workedSteps(part.steps)}
    ${plot}
  </details>`;
}

function controlCard(group, task) {
  const key = group.id + "/" + task.number;
  const completed = controlSolved.has(key);
  return `<article class="task control-task">
    <h2>№${task.number}. ${escapeHTML(task.title)}</h2>
    ${task.parts.map(part => `<section class="control-part">
        ${part.title ? `<h3>${escapeHTML(part.title)}</h3>` : ""}
        ${part.prompt.map(workedLine).join("")}
        ${controlSolutions(group, task, part, key)}
      </section>`).join("")}
    <div class="task-actions">
      ${task.topics.map(id => `<a class="text-link" href="#topic/${id}">${escapeHTML(topicMap.get(id).title)}</a>`).join("")}
      <button class="button" data-control-mark="${key}" aria-pressed="${completed}">Решено</button>
    </div>
  </article>`;
}

function controlProgress(group) {
  const total = group.tasks.filter(task => controlSolved.has(group.id + "/" + task.number)).length;
  return "Решено " + total + " из " + group.tasks.length;
}

function controlPage(group, number) {
  const back = '<div class="crumbs"><a class="text-link" href="#practice">Тренажёр</a>'
    + (group ? ' / <a class="text-link" href="#control">Контрольная</a>' : "") + '</div>';
  if (!group) {
    return back + heading("Контрольная", "Три тренировочных варианта к зачёту, варианты контрольной и дополнительные задания по темам.")
      + '<div class="results-grid">' + controlVariants.map(item => `
        <a class="card" href="#control/${item.id}">
          <h3>${escapeHTML(item.title)} <span class="arrow" aria-hidden="true">→</span></h3>
          <p>${controlProgress(item)}</p>
        </a>`).join("") + '</div>';
  }
  const selected = group.tasks.find(task => task.number === number);
  return back + heading(group.title, group.description || "Реши задачу на бумаге, затем сверь ход решения и отметь её как решённую.")
    + (selected ? `<p><a class="text-link" href="#control/${group.id}">← Все задания этого листа</a></p>`
      : `<nav class="control-numbers" aria-label="Номера задач">${group.tasks.map(task =>
        `<a class="button" href="#control/${group.id}/${task.number}">№${task.number}</a>`).join("")}</nav>`)
    + `<p class="muted" id="control-progress" data-group="${group.id}" role="status">${controlProgress(group)}</p>
      <div class="task-list">${(selected ? [selected] : group.tasks).map(task => controlCard(group, task)).join("")}</div>`;
}

function normalize(value) {
  return String(value).toLocaleLowerCase("ru").replaceAll("ё","е").replace(/[^\p{L}\p{N}]+/gu," ").trim();
}

function searchPage(query) {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  const source = [
    ...topics.map(topic => [topic.title,topic.lead,"Теория","topic/" + topic.id,topic.sections.flat().join(" ")]),
    ...formulas.map(item => [item.title,item.formula,"Формула","formula/" + item.id,item.rule + " " + item.example]),
    ...algorithms.map(item => [item.title,item.when,"Алгоритм","algorithm/" + item.id,[item.source,item.example,item.check,...item.steps.flat()].join(" ")]),
    ...tasks.map(task => [task.title,task.prompt,"Задача","task/" + task.id,task.source]),
    ...controlVariants.flatMap(group => group.tasks.map(task => [
      task.title, group.title + " · №" + task.number, "Контрольная",
      "control/" + group.id + "/" + task.number, task.parts.flatMap(part => part.prompt).join(" ")
    ]))
  ];
  const results = tokens.length ? source.filter(([title,body,kind,route,extra]) =>
    tokens.every(token => normalize(title + " " + body + " " + extra).includes(token))
  ) : [];
  return heading("Поиск", query ? "«" + query + "» · найдено " + results.length : "Введи название темы, формулы, алгоритма или задачи.")
    + (results.length ? '<div class="results-grid">' + results.map(([title,body,kind,route]) =>
      `<a class="card" href="#${route}"><span class="pill">${kind}</span><h3>${escapeHTML(title)}</h3><p>${readable(body)}</p></a>`
    ).join("") + '</div>' : '<p>Попробуй «Гаусс», «ранг» или «сопряжённое».</p>');
}

function route() {
  const [view, ...parts] = location.hash.slice(1).split("/");
  let id = parts.join("/");
  try { id = decodeURIComponent(id); } catch {}
  const parentSection = { topic:"theory", task:"practice", solution:"practice", formula:"formulas", algorithm:"algorithms", ticket:"algorithms", control:"practice" };
  const nav = parentSection[view] || view;
  for (const item of document.querySelectorAll(".top nav a")) {
    if (sections.includes(nav) && item.hash === "#" + nav) item.setAttribute("aria-current","page");
    else item.removeAttribute("aria-current");
  }
  if (view === "theory") main.innerHTML = heading("Теория", "Семь лекций по линейной алгебре, семинары и пределы последовательностей.") + topicList();
  else if (view === "topic" && topicMap.has(id)) main.innerHTML = topicPage(topicMap.get(id));
  else if (view === "formulas") {
    filters.formulas = topicMap.has(id) ? id : "all";
    main.innerHTML = formulaPage();
  } else if (view === "algorithms") {
    filters.algorithms = topicMap.has(id) ? id : "all";
    main.innerHTML = algorithmsPage();
  } else if (view === "algorithm" && algorithmMap.has(id)) {
    main.innerHTML = algorithmPage(algorithmMap.get(id));
  } else if (view === "ticket" && id === "19") {
    main.innerHTML = ticketPage();
  } else if (view === "control") {
    const [group, number] = id.split("/");
    main.innerHTML = controlPage(controlVariants.find(item => item.id === group), number);
  } else if (view === "practice") {
    filters.practice = topicMap.has(id) ? id : "all";
    practiceMode = "list";
    main.innerHTML = practicePage();
  } else if (view === "solution" && taskMap.has(id)) {
    main.innerHTML = solutionPage(taskMap.get(id));
  } else if (view === "task" && taskMap.has(id)) {
    const task = taskMap.get(id);
    main.innerHTML = '<div class="crumbs"><a class="text-link" href="#practice/' + task.topic + '">← Задачи темы</a></div>' + taskCard(task);
  } else if (view === "formula" && formulaMap.has(id)) {
    const item = formulaMap.get(id);
    main.innerHTML = '<div class="crumbs"><a class="text-link" href="#formulas/' + item.topic + '">← Формулы темы</a></div>' + formulaCard(item);
  } else if (view === "search") {
    search.value = id;
    main.innerHTML = searchPage(id);
  } else main.innerHTML = home();
}

function numericAnswer(value) {
  const clean = value.trim().replaceAll("−","-").replaceAll(",","." ).replace(/°$/,"").trim();
  const fraction = clean.match(/^([+-]?\d+(?:\.\d+)?)\s*\/\s*([+-]?\d+(?:\.\d+)?)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean) ? Number(clean) : NaN;
}

document.querySelector("#search").addEventListener("submit", event => {
  event.preventDefault();
  const query = search.value.trim();
  location.hash = "#search/" + encodeURIComponent(query);
});

main.addEventListener("change", event => {
  if (event.target.id !== "topic-filter") return;
  const view = event.target.dataset.view;
  location.hash = "#" + view + (event.target.value === "all" ? "" : "/" + event.target.value);
});

main.addEventListener("click", event => {
  const mark = event.target.closest("[data-control-mark]");
  if (mark) {
    const key = mark.dataset.controlMark;
    const completed = !controlSolved.has(key);
    if (completed) controlSolved.add(key);
    else controlSolved.delete(key);
    try { localStorage.setItem(controlStorageKey, JSON.stringify([...controlSolved])); } catch {}
    mark.setAttribute("aria-pressed", String(completed));
    const progress = document.querySelector("#control-progress");
    progress.textContent = controlProgress(controlVariants.find(group => group.id === progress.dataset.group));
  } else if (event.target.id === "mix") {
    const list = filteredTasks();
    const remaining = list.filter(task => !solved.has(task.id) && task.id !== randomTask);
    const alternatives = list.filter(task => task.id !== randomTask);
    const pool = remaining.length ? remaining : alternatives.length ? alternatives : list;
    randomTask = pool[Math.floor(Math.random() * pool.length)].id;
    practiceMode = "random";
    main.innerHTML = practicePage();
    document.querySelector("#mix").focus();
  } else if (event.target.id === "all-tasks") {
    practiceMode = "list";
    main.innerHTML = practicePage();
    document.querySelector("#mix").focus();
  }
});

main.addEventListener("submit", event => {
  const form = event.target;
  if (!form.dataset.task) return;
  event.preventDefault();
  const task = tasks.find(item => item.id === form.dataset.task);
  const feedback = form.nextElementSibling;
  const value = form.elements.answer.value;
  const number = Array.isArray(task.check) ? null : numericAnswer(value);
  if (number !== null && !Number.isFinite(number)) {
    feedback.className = "feedback bad";
    feedback.textContent = "Введи число или дробь, например −3 или 1/2.";
    return;
  }
  const correct = number === null ? value === task.answer : Math.abs(number-task.check) <= 1e-8;
  feedback.className = correct ? "feedback good" : "feedback bad";
  feedback.textContent = correct ? "Верно." : "Пока не сходится. Проверь вычисления или открой подсказку.";
  if (!correct) return;
  solved.add(task.id);
  try { localStorage.setItem(storageKey, JSON.stringify([...solved])); } catch {}
  document.querySelector('[data-solved="' + task.id + '"]').hidden = false;
  const progress = document.querySelector("#progress");
  if (progress) {
    const list = filteredTasks();
    progress.textContent = "Решено " + list.filter(item => solved.has(item.id)).length + " из " + list.length;
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey
      && !event.target.closest("input, textarea, select, [contenteditable]")) {
    event.preventDefault();
    search.focus();
  }
});

window.addEventListener("hashchange", () => {
  if (location.hash === "#main") return;
  route();
  window.scrollTo(0,0);
  main.focus({preventScroll:true});
});
route();
