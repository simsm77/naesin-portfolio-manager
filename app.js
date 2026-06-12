const STORAGE_KEY = "naesinPortfolioManagerData";

const state = {
  settings: {
    totalHours: 60,
    step: 1,
    b: 1,
    careerType: "medical",
    priorityMode: "discrete"
  },
  subjects: []
};

const chartInstances = {};

const careerWeights = {
  medical: {
    "미적분Ⅰ": 1.0,
    "생명과학": 1.0,
    "화학": 0.9,
    "영어": 0.8,
    "통합사회": 0.4,
    "한국사": 0.4
  },
  engineering: {
    "미적분Ⅰ": 1.0,
    "물리학": 1.0,
    "화학": 0.7,
    "영어": 0.7,
    "통합사회": 0.4,
    "한국사": 0.4
  },
  balanced: {}
};

const defaultSubjectNames = ["미적분Ⅰ", "생명과학", "영어", "통합사회"];

document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  loadSampleData();
});

function bindEvents() {
  document.getElementById("loadSampleBtn").addEventListener("click", loadSampleData);
  document.getElementById("addSubjectBtn").addEventListener("click", () => {
    state.subjects.push(createEmptySubject());
    applyCareerWeights();
    renderSubjects();
  });
  document.getElementById("calculateBtn").addEventListener("click", handleCalculate);
  document.getElementById("saveDataBtn").addEventListener("click", saveToLocalStorage);
  document.getElementById("loadSavedBtn").addEventListener("click", loadFromLocalStorage);
  document.getElementById("clearDataBtn").addEventListener("click", clearData);

  ["totalHours", "stepSize", "gradeBonusB", "careerType", "priorityMode"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      readSettingsFromUI();
      if (id === "careerType") {
        applyCareerWeights();
        renderSubjects();
      }
    });
  });

  document.getElementById("subjectsContainer").addEventListener("input", handleSubjectInput);
  document.getElementById("subjectsContainer").addEventListener("click", handleSubjectClick);
}

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptySubject(name = "새 과목") {
  return {
    id: uid(),
    name,
    currentScore: 80,
    currentGrade: 3,
    currentRank: 20,
    distanceToNextGrade: 5,
    weight: 0.8,
    targetScore: 90,
    targetGrade: 2,
    records: [
      { id: uid(), name: "이전 시험", score: 78, grade: 3, rank: 25, hours: 0 },
      { id: uid(), name: "최근 시험", score: 80, grade: 3, rank: 20, hours: 10 }
    ]
  };
}

function readSettingsFromUI() {
  state.settings.totalHours = toNumber(document.getElementById("totalHours").value, 0);
  state.settings.step = toNumber(document.getElementById("stepSize").value, 1);
  state.settings.b = toNumber(document.getElementById("gradeBonusB").value, 1);
  state.settings.careerType = document.getElementById("careerType").value;
  state.settings.priorityMode = document.getElementById("priorityMode").value;
}

function writeSettingsToUI() {
  document.getElementById("totalHours").value = state.settings.totalHours;
  document.getElementById("stepSize").value = state.settings.step;
  document.getElementById("gradeBonusB").value = state.settings.b;
  document.getElementById("careerType").value = state.settings.careerType;
  document.getElementById("priorityMode").value = state.settings.priorityMode;
}

function applyCareerWeights() {
  const type = state.settings.careerType;
  if (type === "custom") return;

  state.subjects.forEach((subject) => {
    if (type === "balanced") {
      subject.weight = 0.8;
      return;
    }
    const suggested = careerWeights[type][subject.name];
    if (typeof suggested === "number") {
      subject.weight = suggested;
    }
  });
}

function handleSubjectInput(event) {
  const input = event.target;
  const subjectCard = input.closest("[data-subject-id]");
  if (!subjectCard) return;

  const subject = state.subjects.find((item) => item.id === subjectCard.dataset.subjectId);
  if (!subject) return;

  const recordRow = input.closest("[data-record-id]");
  const key = input.dataset.field;
  if (!key) return;

  if (recordRow) {
    const record = subject.records.find((item) => item.id === recordRow.dataset.recordId);
    if (!record) return;
    record[key] = key === "name" ? input.value : toNumber(input.value, 0);
  } else {
    subject[key] = key === "name" ? input.value : toNumber(input.value, 0);
    if (key === "name" && state.settings.careerType !== "custom") {
      applyCareerWeights();
      renderSubjects();
    }
  }
}

function handleSubjectClick(event) {
  const button = event.target.closest("button");
  if (!button) return;

  const subjectCard = button.closest("[data-subject-id]");
  const subjectId = subjectCard?.dataset.subjectId;
  const subject = state.subjects.find((item) => item.id === subjectId);

  if (button.dataset.action === "remove-subject") {
    state.subjects = state.subjects.filter((item) => item.id !== subjectId);
    renderSubjects();
    return;
  }

  if (!subject) return;

  if (button.dataset.action === "add-record") {
    subject.records.push({ id: uid(), name: "새 시험", score: subject.currentScore, grade: subject.currentGrade, rank: subject.currentRank, hours: 1 });
    renderSubjects();
  }

  if (button.dataset.action === "remove-record") {
    const recordRow = button.closest("[data-record-id]");
    subject.records = subject.records.filter((item) => item.id !== recordRow.dataset.recordId);
    renderSubjects();
  }
}

function renderSubjects() {
  const container = document.getElementById("subjectsContainer");
  if (!state.subjects.length) {
    container.innerHTML = `<div class="message info">과목을 추가하거나 샘플 데이터를 불러오세요.</div>`;
    return;
  }

  container.innerHTML = state.subjects.map((subject, index) => `
    <article class="subject-card" data-subject-id="${subject.id}">
      <div class="subject-head">
        <div class="subject-title">
          <strong>${escapeHtml(subject.name || `과목 ${index + 1}`)}</strong>
          <span>현재 ${fmt(subject.currentScore)}점 · Wᵢ ${fmt(subject.weight)}</span>
        </div>
        <button class="small danger" data-action="remove-subject">삭제</button>
      </div>

      <div class="form-grid two">
        ${inputField("과목명", "name", subject.name, "text")}
        ${inputField("현재 점수 Sᵢ,₀", "currentScore", subject.currentScore, "number", "0", "100", "0.1")}
        ${inputField("현재 등급", "currentGrade", subject.currentGrade, "number", "1", "9", "1")}
        ${inputField("현재 등수", "currentRank", subject.currentRank, "number", "1", "", "1")}
        ${inputField("다음 등급까지 점수 차이 dᵢ", "distanceToNextGrade", subject.distanceToNextGrade, "number", "0", "100", "0.1")}
        ${inputField("진로 중요도 Wᵢ", "weight", subject.weight, "number", "0", "2", "0.1")}
        ${inputField("목표 점수", "targetScore", subject.targetScore, "number", "0", "100", "0.1")}
        ${inputField("목표 등급", "targetGrade", subject.targetGrade, "number", "1", "9", "1")}
      </div>

      <div class="record-list">
        <div class="subject-head">
          <div class="subject-title">
            <strong>시험 기록</strong>
            <span>이전 시험과 현재 시험의 변화량을 순서대로 계산합니다.</span>
          </div>
          <button class="small" data-action="add-record">시험 기록 추가</button>
        </div>
        ${subject.records.map((record) => recordRow(record)).join("")}
      </div>
    </article>
  `).join("");
}

function inputField(label, field, value, type, min = "", max = "", step = "") {
  return `
    <label>
      ${label}
      <input data-field="${field}" type="${type}" value="${escapeHtml(value)}" min="${min}" max="${max}" step="${step}">
    </label>
  `;
}

function recordRow(record) {
  return `
    <div class="record-row" data-record-id="${record.id}">
      ${inputField("시험명", "name", record.name, "text")}
      ${inputField("점수", "score", record.score, "number", "0", "100", "0.1")}
      ${inputField("등급", "grade", record.grade, "number", "1", "9", "1")}
      ${inputField("등수", "rank", record.rank, "number", "1", "", "1")}
      ${inputField("준비 시간", "hours", record.hours, "number", "0", "", "0.5")}
      <button class="small danger" data-action="remove-record">삭제</button>
    </div>
  `;
}

// 시험 기록 사이의 평균변화율 E = ΔS / T를 계산한다.
function calculateIntervals(subject) {
  const intervals = [];
  const warnings = [];

  for (let index = 0; index < subject.records.length - 1; index += 1) {
    const previous = subject.records[index];
    const next = subject.records[index + 1];
    const delta = toNumber(next.score, 0) - toNumber(previous.score, 0);
    const hours = toNumber(next.hours, 0);
    const valid = hours > 0;
    const efficiency = valid ? safeDivide(delta, hours) : 0;

    if (!valid) {
      warnings.push(`${subject.name}: ${previous.name} → ${next.name} 구간의 공부 시간이 0 이하라 효율 계산에서 제외했습니다.`);
    }

    intervals.push({
      from: previous.name,
      to: next.name,
      fromScore: toNumber(previous.score, 0),
      toScore: toNumber(next.score, 0),
      delta,
      hours,
      efficiency,
      valid
    });
  }

  return { intervals, warnings };
}

// 최근 구간에 더 큰 가중치 m을 주어 Ē = Σ(mE_m) / Σm을 계산한다.
function calculateWeightedEfficiency(intervals) {
  const validIntervals = intervals.filter((interval) => interval.valid);
  if (!validIntervals.length) return 0;

  const numerator = validIntervals.reduce((sum, interval, index) => sum + (index + 1) * interval.efficiency, 0);
  const denominator = validIntervals.reduce((sum, _, index) => sum + index + 1, 0);
  return safeDivide(numerator, denominator);
}

// A_i = min(20, 100 - S_i,0)로 현실적인 최대 상승 가능 점수를 제한한다.
function calculateMaxGain(currentScore) {
  return clamp(Math.min(20, 100 - toNumber(currentScore, 0)), 0, 20);
}

// k_i = max(Ē_i, 0) / A_i로 체감효과 함수의 학습 효율 계수를 계산한다.
function calculateK(weightedEfficiency, maxGain) {
  if (maxGain <= 0) return 0;
  return safeDivide(Math.max(weightedEfficiency, 0), maxGain);
}

// S_i(t) = S_i,0 + A_i(1 - e^(-k_i t)) 점수 함수를 계산한다.
function scoreFunction(subject, t) {
  const model = subject.model || buildSubjectModel(subject, state.settings);
  const score = model.currentScore + model.maxGain * (1 - Math.exp(-model.k * Math.max(t, 0)));
  return clamp(score, 0, 100);
}

// S_i'(t) = A_i k_i e^(-k_i t) 순간 한계효율을 계산한다.
function marginalDerivative(subject, t) {
  const model = subject.model || buildSubjectModel(subject, state.settings);
  const value = model.maxGain * model.k * Math.exp(-model.k * Math.max(t, 0));
  return finiteOrZero(value);
}

// D_i(t) = S_i(t + step) - S_i(t) 실제 step 시간 증가량을 계산한다.
function discreteGain(subject, t, step = 1) {
  const safeStep = Math.max(toNumber(step, 1), 0);
  return Math.max(0, scoreFunction(subject, t + safeStep) - scoreFunction(subject, t));
}

// G_i = 1 + b / (d_i + 1)로 등급 경계에 가까운 과목을 보정한다.
function calculateGradeBonus(distanceToNextGrade, b) {
  return 1 + safeDivide(Math.max(b, 0), Math.max(distanceToNextGrade, 0) + 1);
}

// R_i = 1 / (1 + σ_i)로 구간 효율의 표준편차가 클수록 신뢰도를 낮춘다.
function calculateReliability(intervals) {
  const valid = intervals.filter((interval) => interval.valid).map((interval) => interval.efficiency);
  if (valid.length <= 1) {
    return { reliability: 1, sigma: 0, warning: "데이터가 적어 신뢰도 판단이 제한적입니다." };
  }
  const mean = valid.reduce((sum, value) => sum + value, 0) / valid.length;
  const variance = valid.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / valid.length;
  const sigma = Math.sqrt(variance);
  return { reliability: safeDivide(1, 1 + sigma), sigma, warning: "" };
}

// P_i = D_i(t)×W_i×G_i×R_i 또는 S_i'(t)×W_i×G_i×R_i를 계산한다.
function calculatePriority(subject, t, settings) {
  const model = subject.model || buildSubjectModel(subject, settings);
  const marginal = settings.priorityMode === "derivative"
    ? marginalDerivative(subject, t)
    : discreteGain(subject, t, settings.step);
  return finiteOrZero(marginal * model.weight * model.gradeBonus * model.reliability);
}

// 총 시간 H를 step 단위로 나누어 매 순간 P_i가 가장 큰 과목에 배정한다.
function allocateStudyHours(subjects, totalHours, step) {
  const safeTotal = Math.max(0, toNumber(totalHours, 0));
  const safeStep = Math.max(toNumber(step, 1), 0.25);
  const allocationSubjects = subjects.filter((subject) => subject.model.valid);
  const allocations = Object.fromEntries(subjects.map((subject) => [subject.id, 0]));
  const history = [];
  let remaining = safeTotal;

  while (remaining > 0.0001 && allocationSubjects.length) {
    const unit = Math.min(safeStep, remaining);
    const ranked = allocationSubjects
      .map((subject) => ({
        subject,
        priority: calculatePriority(subject, allocations[subject.id], { ...state.settings, step: unit })
      }))
      .sort((a, b) => b.priority - a.priority);

    const best = ranked[0];
    if (!best || best.priority < 0) break;

    allocations[best.subject.id] += unit;
    history.push({ subjectId: best.subject.id, subjectName: best.subject.name, unit, priority: best.priority });
    remaining -= unit;
  }

  return { allocations, history, unallocatedHours: Math.max(0, remaining) };
}

function buildSubjectModel(subject, settings) {
  const warnings = [];
  const { intervals, warnings: intervalWarnings } = calculateIntervals(subject);
  warnings.push(...intervalWarnings);

  if (subject.records.length < 2) {
    warnings.push(`${subject.name}: 시험 기록이 2개 미만이므로 효율 계산을 하지 않았습니다.`);
  }

  const weightedEfficiency = calculateWeightedEfficiency(intervals);
  if (weightedEfficiency <= 0) {
    warnings.push(`${subject.name}: 가중 평균 학습 효율이 0 이하라 예측 모델에서 kᵢ를 0으로 처리했습니다.`);
  }

  const maxGain = calculateMaxGain(subject.currentScore);
  const k = calculateK(weightedEfficiency, maxGain);
  const gradeBonus = calculateGradeBonus(subject.distanceToNextGrade, settings.b);
  const reliabilityResult = calculateReliability(intervals);
  if (reliabilityResult.warning) {
    warnings.push(`${subject.name}: ${reliabilityResult.warning}`);
  }

  return {
    valid: subject.records.length >= 2 && intervals.some((interval) => interval.valid),
    currentScore: clamp(subject.currentScore, 0, 100),
    weightedEfficiency,
    maxGain,
    k,
    gradeBonus,
    weight: Math.max(subject.weight, 0),
    reliability: reliabilityResult.reliability,
    sigma: reliabilityResult.sigma,
    intervals,
    warnings
  };
}

function prepareSubjects(settings) {
  return state.subjects.map((subject) => {
    const copy = structuredClone(subject);
    copy.model = buildSubjectModel(copy, settings);
    return copy;
  });
}

function handleCalculate() {
  readSettingsFromUI();
  const validation = validateInputs();
  renderMessages("validationMessages", validation.messages);

  if (validation.errors.length) {
    renderMessages("resultWarnings", validation.messages);
    return;
  }

  const subjects = prepareSubjects(state.settings);
  const allocation = allocateStudyHours(subjects, state.settings.totalHours, state.settings.step);
  const subjectResults = subjects.map((subject) => {
    const hours = allocation.allocations[subject.id] || 0;
    const expectedScore = scoreFunction(subject, hours);
    const gain = Math.max(0, expectedScore - subject.model.currentScore);
    const finalDiscrete = discreteGain(subject, hours, state.settings.step);
    const finalDerivative = marginalDerivative(subject, hours);
    const finalPriority = calculatePriority(subject, hours, state.settings);

    return {
      subject,
      hours,
      expectedScore,
      gain,
      finalDiscrete,
      finalDerivative,
      finalMarginal: state.settings.priorityMode === "derivative" ? finalDerivative : finalDiscrete,
      finalPriority
    };
  });

  const results = {
    settings: { ...state.settings },
    subjects: subjectResults,
    allocation,
    warnings: [
      ...validation.messages.map((message) => message.text),
      ...subjects.flatMap((subject) => subject.model.warnings),
      allocation.unallocatedHours > 0 ? `배분되지 않은 시간이 ${fmt(allocation.unallocatedHours)}시간 남았습니다.` : ""
    ].filter(Boolean)
  };

  renderResults(results);
  renderCharts(results);
}

// 결과 요약, 표, 계산 과정 패널을 화면에 출력한다.
function renderResults(results) {
  document.getElementById("emptyState").classList.add("hidden");
  document.getElementById("resultsSection").classList.remove("hidden");

  const validResults = results.subjects.filter((item) => item.subject.model.valid);
  const topSubject = [...validResults].sort((a, b) => b.hours - a.hours)[0];
  const totalGain = validResults.reduce((sum, item) => sum + item.gain, 0);
  const weightedGoalValue = validResults.reduce((sum, item) => sum + item.gain * item.subject.model.weight, 0);
  const hasWarning = results.warnings.length > 0 ? "있음" : "없음";

  document.getElementById("summaryCards").innerHTML = [
    ["총 공부 가능 시간", `${fmt(results.settings.totalHours)}시간`],
    ["가장 많이 배정된 과목", topSubject ? `${topSubject.subject.name}` : "없음"],
    ["최종 예상 총 점수 상승량", `${fmt(totalGain)}점`],
    ["진로 가중 목표 가치", `${fmt(weightedGoalValue)}`],
    ["데이터 경고 여부", hasWarning]
  ].map(([label, value]) => `<article class="summary-card"><span>${label}</span><strong>${value}</strong></article>`).join("");

  renderMessages("resultWarnings", results.warnings.map((text) => ({ type: "warning", text })));

  document.getElementById("resultsTableBody").innerHTML = results.subjects.map((item) => {
    const model = item.subject.model;
    return `
      <tr>
        <td>${escapeHtml(item.subject.name)}</td>
        <td>${fmt(model.currentScore)}</td>
        <td>${fmt(model.weightedEfficiency)}</td>
        <td>${fmt(model.maxGain)}</td>
        <td>${fmt(model.k)}</td>
        <td>${fmt(model.gradeBonus)}</td>
        <td>${fmt(model.weight)}</td>
        <td>${fmt(model.reliability)}</td>
        <td>${fmt(item.hours)}</td>
        <td>${fmt(item.expectedScore)}</td>
        <td>${fmt(item.gain)}</td>
        <td>${fmt(item.finalMarginal)}</td>
        <td>${fmt(item.finalPriority)}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("priorityPartsBody").innerHTML = results.subjects.map((item) => `
    <tr>
      <td>${escapeHtml(item.subject.name)}</td>
      <td>${fmt(item.finalDiscrete)}</td>
      <td>${fmt(item.finalDerivative)}</td>
      <td>${fmt(item.subject.model.weight)}</td>
      <td>${fmt(item.subject.model.gradeBonus)}</td>
      <td>${fmt(item.subject.model.reliability)}</td>
      <td>${fmt(item.finalPriority)}</td>
    </tr>
  `).join("");

  document.getElementById("detailsContainer").innerHTML = results.subjects.map((item) => renderDetailCard(item, results.settings)).join("");
}

function renderDetailCard(item, settings) {
  const subject = item.subject;
  const model = subject.model;
  const intervalList = model.intervals.map((interval) => `
    <li>
      ${escapeHtml(interval.from)} → ${escapeHtml(interval.to)}:
      ${fmt(interval.fromScore)}점 → ${fmt(interval.toScore)}점,
      ΔS=${fmt(interval.delta)}, 준비 시간 ${fmt(interval.hours)}시간,
      E=${interval.valid ? fmt(interval.efficiency) : "제외"}
    </li>
  `).join("");

  return `
    <details class="detail-card">
      <summary>${escapeHtml(subject.name)} 상세 계산 과정</summary>
      <div class="detail-body">
        <ol>
          <li>
            시험 구간별 변화량
            <ul>${intervalList || "<li>계산 가능한 시험 구간이 없습니다.</li>"}</ul>
          </li>
          <li>가중 평균 효율: Ēᵢ = ${fmt(model.weightedEfficiency)}</li>
          <li>최대 상승 가능 점수: Aᵢ = min(20, 100 - ${fmt(model.currentScore)}) = ${fmt(model.maxGain)}</li>
          <li>학습 효율 계수: kᵢ = max(Ēᵢ, 0) / Aᵢ = ${fmt(model.k)}</li>
          <li>점수 함수: Sᵢ(t) = ${fmt(model.currentScore)} + ${fmt(model.maxGain)}(1 - e<sup>-${fmt(model.k)}t</sup>)</li>
          <li>한계효율: Sᵢ'(t) = ${fmt(model.maxGain)} × ${fmt(model.k)} × e<sup>-${fmt(model.k)}t</sup></li>
          <li>등급 보정: Gᵢ = 1 + ${fmt(settings.b)} / (${fmt(subject.distanceToNextGrade)} + 1) = ${fmt(model.gradeBonus)}</li>
          <li>신뢰도 보정: Rᵢ = 1 / (1 + σᵢ), σᵢ=${fmt(model.sigma)}, Rᵢ=${fmt(model.reliability)}</li>
          <li>추천 시간 ${fmt(item.hours)}시간에서 예상 점수 ${fmt(item.expectedScore)}점, 예상 상승량 ${fmt(item.gain)}점</li>
          <li>최종 우선순위: Pᵢ = ${settings.priorityMode === "derivative" ? "Sᵢ'(t)" : "Dᵢ(t)"} × Wᵢ × Gᵢ × Rᵢ = ${fmt(item.finalPriority)}</li>
        </ol>
      </div>
    </details>
  `;
}

// Chart.js 그래프 5종을 결과 데이터로 갱신한다.
function renderCharts(results) {
  const labels = results.subjects.map((item) => item.subject.name);
  const hours = results.subjects.map((item) => round3(item.hours));
  const priorities = results.subjects.map((item) => round3(item.finalPriority));
  const maxHours = Math.max(results.settings.totalHours, 1);
  const timeLabels = Array.from({ length: Math.floor(maxHours) + 1 }, (_, index) => index);

  if (typeof Chart === "undefined") {
    renderFallbackCharts(results, labels, hours, priorities, timeLabels);
    return;
  }

  upsertChart("hoursChart", {
    type: "bar",
    data: { labels, datasets: [{ label: "추천 공부 시간", data: hours, backgroundColor: "#2457a6" }] },
    options: chartOptions("시간")
  });

  upsertChart("scoreChart", {
    type: "line",
    data: {
      labels: timeLabels,
      datasets: results.subjects.map((item) => ({
        label: item.subject.name,
        data: timeLabels.map((t) => round3(scoreFunction(item.subject, t))),
        borderWidth: 2,
        tension: 0.25
      }))
    },
    options: chartOptions("예상 점수")
  });

  upsertChart("marginalChart", {
    type: "line",
    data: {
      labels: timeLabels,
      datasets: results.subjects.map((item) => ({
        label: item.subject.name,
        data: timeLabels.map((t) => round3(discreteGain(item.subject, t, results.settings.step))),
        borderWidth: 2,
        tension: 0.25
      }))
    },
    options: chartOptions("한계효율")
  });

  upsertChart("priorityChart", {
    type: "bar",
    data: { labels, datasets: [{ label: "최종 우선순위 Pᵢ", data: priorities, backgroundColor: "#157f7b" }] },
    options: chartOptions("우선순위")
  });

  const maxRecordCount = Math.max(...results.subjects.map((item) => item.subject.records.length), 0);
  const historyLabels = Array.from({ length: maxRecordCount }, (_, index) => `${index + 1}회차`);
  upsertChart("historyChart", {
    type: "line",
    data: {
      labels: historyLabels,
      datasets: results.subjects.map((item) => ({
        label: item.subject.name,
        data: item.subject.records.map((record) => round3(record.score)),
        borderWidth: 2,
        tension: 0.2
      }))
    },
    options: chartOptions("점수")
  });
}

function renderFallbackCharts(results, labels, hours, priorities, timeLabels) {
  drawFallbackBar("hoursChart", labels, hours, "추천 공부 시간");
  drawFallbackLines("scoreChart", timeLabels, results.subjects.map((item) => ({
    label: item.subject.name,
    values: timeLabels.map((t) => scoreFunction(item.subject, t))
  })), "예상 점수");
  drawFallbackLines("marginalChart", timeLabels, results.subjects.map((item) => ({
    label: item.subject.name,
    values: timeLabels.map((t) => discreteGain(item.subject, t, results.settings.step))
  })), "한계효율");
  drawFallbackBar("priorityChart", labels, priorities, "최종 우선순위");

  const maxRecordCount = Math.max(...results.subjects.map((item) => item.subject.records.length), 0);
  const historyLabels = Array.from({ length: maxRecordCount }, (_, index) => index + 1);
  drawFallbackLines("historyChart", historyLabels, results.subjects.map((item) => ({
    label: item.subject.name,
    values: item.subject.records.map((record) => record.score)
  })), "시험 기록 점수");
}

function prepareCanvas(canvasId) {
  const canvas = document.getElementById(canvasId);
  const width = Math.max(canvas.clientWidth || 640, 320);
  const height = Math.max(canvas.clientHeight || 280, 260);
  canvas.width = width * window.devicePixelRatio;
  canvas.height = height * window.devicePixelRatio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { canvas, ctx, width, height };
}

function drawFallbackBar(canvasId, labels, values, yLabel) {
  const { ctx, width, height } = prepareCanvas(canvasId);
  const padding = { top: 28, right: 20, bottom: 58, left: 54 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const maxValue = Math.max(...values, 1);

  drawFallbackAxes(ctx, padding, chartWidth, chartHeight, yLabel);
  labels.forEach((label, index) => {
    const slot = chartWidth / labels.length;
    const barWidth = Math.max(slot * 0.52, 16);
    const barHeight = chartHeight * safeDivide(values[index], maxValue);
    const x = padding.left + slot * index + (slot - barWidth) / 2;
    const y = padding.top + chartHeight - barHeight;
    ctx.fillStyle = "#2457a6";
    ctx.fillRect(x, y, barWidth, barHeight);
    ctx.fillStyle = "#475569";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x + barWidth / 2, height - 28);
    ctx.fillText(fmt(values[index]), x + barWidth / 2, y - 6);
  });
}

function drawFallbackLines(canvasId, xLabels, datasets, yLabel) {
  const { ctx, width, height } = prepareCanvas(canvasId);
  const padding = { top: 28, right: 28, bottom: 46, left: 54 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const allValues = datasets.flatMap((dataset) => dataset.values);
  const minValue = Math.min(...allValues, 0);
  const maxValue = Math.max(...allValues, 1);
  const colors = ["#2457a6", "#157f7b", "#b45309", "#7c3aed", "#be123c", "#2563eb"];

  drawFallbackAxes(ctx, padding, chartWidth, chartHeight, yLabel);
  datasets.forEach((dataset, datasetIndex) => {
    ctx.beginPath();
    ctx.strokeStyle = colors[datasetIndex % colors.length];
    ctx.lineWidth = 2;
    dataset.values.forEach((value, index) => {
      const x = padding.left + chartWidth * safeDivide(index, Math.max(dataset.values.length - 1, 1));
      const yRatio = safeDivide(value - minValue, Math.max(maxValue - minValue, 1));
      const y = padding.top + chartHeight - chartHeight * yRatio;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = colors[datasetIndex % colors.length];
    ctx.font = "12px sans-serif";
    ctx.fillText(dataset.label, padding.left + 8 + datasetIndex * 86, 18);
  });

  ctx.fillStyle = "#475569";
  ctx.textAlign = "center";
  ctx.fillText(String(xLabels[0] ?? 0), padding.left, height - 18);
  ctx.fillText(String(xLabels[xLabels.length - 1] ?? 0), padding.left + chartWidth, height - 18);
}

function drawFallbackAxes(ctx, padding, chartWidth, chartHeight, yLabel) {
  ctx.strokeStyle = "#d8e0ea";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + chartHeight);
  ctx.lineTo(padding.left + chartWidth, padding.top + chartHeight);
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = "12px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(yLabel, padding.left, 18);
}

function upsertChart(canvasId, config) {
  if (chartInstances[canvasId]) {
    chartInstances[canvasId].destroy();
  }
  const context = document.getElementById(canvasId);
  chartInstances[canvasId] = new Chart(context, {
    ...config,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "bottom" }
      },
      scales: {
        x: { grid: { color: "#eef2f7" } },
        y: {
          beginAtZero: false,
          grid: { color: "#eef2f7" },
          title: { display: true, text: config.options.yLabel }
        }
      }
    }
  });
}

function chartOptions(yLabel) {
  return { yLabel };
}

// 모든 입력값의 범위, 과목 수, 시험 기록 수, NaN 위험을 검사한다.
function validateInputs() {
  const messages = [];
  const errors = [];

  if (state.settings.totalHours < 0 || !Number.isFinite(state.settings.totalHours)) {
    errors.push("총 공부 가능 시간은 0 이상이어야 합니다.");
  }
  if (state.settings.step <= 0 || !Number.isFinite(state.settings.step)) {
    errors.push("시간 배분 단위 step은 양수여야 합니다.");
  }
  if (state.settings.b < 0 || !Number.isFinite(state.settings.b)) {
    errors.push("등급 경계 중요도 b는 0 이상이어야 합니다.");
  }
  if (state.subjects.length <= 1) {
    messages.push({ type: "info", text: "과목이 1개 이하이면 시간 배분 비교의 의미가 약합니다." });
  }

  state.subjects.forEach((subject) => {
    validateScore(subject.currentScore, `${subject.name} 현재 점수`, errors);
    validateScore(subject.targetScore, `${subject.name} 목표 점수`, errors);
    if (subject.distanceToNextGrade < 0) errors.push(`${subject.name}: 다음 등급까지 필요한 점수 차이는 음수일 수 없습니다.`);
    if (subject.weight < 0) errors.push(`${subject.name}: 진로 중요도는 음수일 수 없습니다.`);
    if (subject.records.length < 2) {
      messages.push({ type: "warning", text: `${subject.name}: 시험 기록이 2개 미만이면 효율 계산을 하지 않습니다.` });
    }

    subject.records.forEach((record) => {
      validateScore(record.score, `${subject.name} ${record.name} 점수`, errors);
      if (record.hours < 0) {
        errors.push(`${subject.name} ${record.name}: 공부 시간이 음수입니다.`);
      }
    });
  });

  errors.forEach((text) => messages.push({ type: "error", text }));
  return { errors, messages };
}

function validateScore(score, label, errors) {
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    errors.push(`${label}는 0~100 범위여야 합니다.`);
  }
}

function renderMessages(containerId, messages) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = messages.map((message) => {
    const type = message.type === "error" ? "error" : message.type === "info" ? "info" : "";
    return `<div class="message ${type}">${escapeHtml(message.text || message)}</div>`;
  }).join("");
}

// 샘플 데이터를 요구사항의 예시값으로 채운다.
function loadSampleData() {
  state.settings = {
    totalHours: 60,
    step: 1,
    b: 1,
    careerType: "medical",
    priorityMode: "discrete"
  };

  state.subjects = [
    sampleSubject("미적분Ⅰ", 88, 2, 10, 2, 1.0, [
      ["1학기 중간", 78, 3, 25, 0],
      ["1학기 기말", 84, 2, 16, 20],
      ["2학기 중간", 88, 2, 10, 18]
    ]),
    sampleSubject("생명과학", 87, 2, 12, 3, 1.0, [
      ["1학기 중간", 80, 3, 22, 0],
      ["1학기 기말", 85, 2, 15, 16],
      ["2학기 중간", 87, 2, 12, 14]
    ]),
    sampleSubject("영어", 86, 2, 13, 4, 0.8, [
      ["1학기 중간", 82, 2, 18, 0],
      ["1학기 기말", 85, 2, 14, 12],
      ["2학기 중간", 86, 2, 13, 10]
    ]),
    sampleSubject("통합사회", 89, 2, 9, 1, 0.4, [
      ["1학기 중간", 84, 2, 20, 0],
      ["1학기 기말", 88, 2, 11, 8],
      ["2학기 중간", 89, 2, 9, 7]
    ])
  ];

  writeSettingsToUI();
  renderSubjects();
  renderMessages("validationMessages", [{ type: "info", text: "샘플 데이터가 입력되었습니다. 계산하기를 누르면 결과가 표시됩니다." }]);
}

function sampleSubject(name, currentScore, currentGrade, currentRank, distanceToNextGrade, weight, records) {
  return {
    id: uid(),
    name,
    currentScore,
    currentGrade,
    currentRank,
    distanceToNextGrade,
    weight,
    targetScore: Math.min(100, currentScore + distanceToNextGrade),
    targetGrade: Math.max(1, currentGrade - 1),
    records: records.map(([recordName, score, grade, rank, hours]) => ({
      id: uid(),
      name: recordName,
      score,
      grade,
      rank,
      hours
    }))
  };
}

function saveToLocalStorage() {
  readSettingsFromUI();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderMessages("validationMessages", [{ type: "info", text: "현재 데이터가 내 브라우저에만 저장됨." }]);
}

function loadFromLocalStorage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    renderMessages("validationMessages", [{ type: "warning", text: "저장된 데이터가 없습니다." }]);
    return;
  }
  const parsed = JSON.parse(saved);
  state.settings = parsed.settings || state.settings;
  state.subjects = parsed.subjects || [];
  writeSettingsToUI();
  renderSubjects();
  renderMessages("validationMessages", [{ type: "info", text: "내 브라우저에 저장된 데이터를 불러왔습니다." }]);
}

function clearData() {
  state.subjects = [];
  localStorage.removeItem(STORAGE_KEY);
  renderSubjects();
  renderMessages("validationMessages", [{ type: "info", text: "입력 데이터를 초기화했습니다." }]);
  document.getElementById("emptyState").classList.remove("hidden");
  document.getElementById("resultsSection").classList.add("hidden");
}

function toNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function safeDivide(numerator, denominator) {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return 0;
  return numerator / denominator;
}

function finiteOrZero(value) {
  return Number.isFinite(value) ? value : 0;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, finiteOrZero(value)));
}

function round3(value) {
  return Math.round(finiteOrZero(value) * 1000) / 1000;
}

function fmt(value) {
  return round3(value).toFixed(3);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
