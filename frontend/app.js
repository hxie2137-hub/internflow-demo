const statuses = ["待投递", "已投递", "笔试", "面试", "Offer"];

let jobs = [];
let activeJobId = null;
let currentView = "board";
let aiConfig = { aiEnabled: false, model: "mock" };
let lastAiText = "";

const board = document.querySelector("#board");
const boardView = document.querySelector("#boardView");
const listView = document.querySelector("#listView");
const jobTableBody = document.querySelector("#jobTableBody");
const searchInput = document.querySelector("#searchInput");
const statusFilter = document.querySelector("#statusFilter");
const detailModal = document.querySelector("#detailModal");
const addModal = document.querySelector("#addModal");
const aiModal = document.querySelector("#aiModal");
const addForm = document.querySelector("#addForm");

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json"
    },
    ...options
  });

  if (!response.ok) {
    throw new Error("请求失败");
  }

  return response.json();
}

async function loadJobs() {
  const [jobData, configData] = await Promise.all([
    requestJson("/api/jobs"),
    requestJson("/api/config")
  ]);

  jobs = jobData;
  aiConfig = configData;
  renderApp();
  renderAiStatus();
  renderAiJobOptions();
}

function renderApp() {
  renderBoard(searchInput.value);
  renderList(searchInput.value);
  renderMetrics();
  renderTodos();
  renderChannelStats();
  renderAiJobOptions();
}

function renderAiStatus() {
  const aiStatus = document.querySelector("#aiStatus");
  aiStatus.classList.toggle("enabled", aiConfig.aiEnabled);
  aiStatus.classList.toggle("mock", !aiConfig.aiEnabled);
  aiStatus.textContent = aiConfig.aiEnabled
    ? `已连接 OpenAI 大模型：${aiConfig.model}`
    : "当前未配置 API Key，正在使用本地模拟结果";
}

function renderAiJobOptions() {
  const select = document.querySelector("#aiJobSelect");
  const currentValue = select.value;

  select.innerHTML = `
    <option value="">手动粘贴 JD</option>
    ${jobs
      .map(
        (job) => `
          <option value="${job.id}">${job.company} - ${job.title}</option>
        `
      )
      .join("")}
  `;

  select.value = currentValue;
}

function getFilteredJobs(keyword = "") {
  const normalizedKeyword = keyword.trim().toLowerCase();
  return jobs.filter((job) => {
    const content = `${job.company} ${job.title} ${job.city}`.toLowerCase();
    const matchesKeyword = content.includes(normalizedKeyword);
    const matchesStatus =
      statusFilter.value === "全部" || job.status === statusFilter.value;
    return matchesKeyword && matchesStatus;
  });
}

function renderBoard(keyword = "") {
  const filteredJobs = getFilteredJobs(keyword);

  board.innerHTML = statuses
    .map((status) => {
      const statusJobs = filteredJobs.filter((job) => job.status === status);
      const cards = statusJobs.map(createJobCard).join("");

      return `
        <section class="column">
          <div class="column-header">
            <h2>${status}</h2>
            <span class="count">${statusJobs.length}</span>
          </div>
          ${cards || "<p class='empty-text'>暂无岗位</p>"}
        </section>
      `;
    })
    .join("");

  document.querySelectorAll(".job-card").forEach((card) => {
    card.addEventListener("click", () => {
      openDetail(Number(card.dataset.id));
    });
  });
}

function renderList(keyword = "") {
  const filteredJobs = getFilteredJobs(keyword);

  jobTableBody.innerHTML =
    filteredJobs
      .map(
        (job) => `
          <tr>
            <td><strong>${job.company}</strong></td>
            <td>${job.title}</td>
            <td>${job.city}</td>
            <td><span class="status-pill">${job.status}</span></td>
            <td>${job.source}</td>
            <td>${job.deadline}</td>
            <td>${job.score} 分</td>
            <td>
              <button class="table-action" data-id="${job.id}" type="button">查看</button>
            </td>
          </tr>
        `
      )
      .join("") ||
    `
      <tr>
        <td colspan="8">暂无匹配的投递记录</td>
      </tr>
    `;

  document.querySelectorAll(".table-action").forEach((button) => {
    button.addEventListener("click", () => {
      openDetail(Number(button.dataset.id));
    });
  });
}

function createJobCard(job) {
  return `
    <button class="job-card" data-id="${job.id}">
      <h3>${job.company}</h3>
      <p>${job.title}</p>
      <div class="tag-row">
        <span class="tag">${job.city}</span>
        <span class="tag">${job.deadline} 截止</span>
        <span class="tag">${job.source}</span>
        <span class="tag score-tag">${job.score} 分</span>
      </div>
    </button>
  `;
}

function renderMetrics() {
  const averageScore = Math.round(
    jobs.reduce((sum, job) => sum + job.score, 0) / jobs.length
  );

  document.querySelector("#totalCount").textContent = jobs.length;
  document.querySelector("#interviewCount").textContent = jobs.filter(
    (job) => job.status === "面试"
  ).length;
  document.querySelector("#offerCount").textContent = jobs.filter(
    (job) => job.status === "Offer"
  ).length;
  document.querySelector("#averageScore").textContent = averageScore;
}

function renderTodos() {
  const urgentJobs = [...jobs]
    .filter((job) => job.status !== "Offer")
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 3);

  document.querySelector("#todoList").innerHTML = urgentJobs
    .map((job, index) => {
      const colors = ["red", "blue", "green"];
      return `
        <div class="todo-item">
          <span class="dot ${colors[index]}"></span>
          <p>${job.company} ${job.title} ${job.deadline} 前跟进</p>
        </div>
      `;
    })
    .join("");
}

function renderChannelStats() {
  const channelMap = jobs.reduce((result, job) => {
    result[job.source] = (result[job.source] || 0) + 1;
    return result;
  }, {});

  document.querySelector("#channelStats").innerHTML = Object.entries(channelMap)
    .map(([source, count]) => {
      const percent = Math.round((count / jobs.length) * 100);
      return `
        <div class="channel-row">
          <span>${source}</span>
          <b>${percent}%</b>
        </div>
      `;
    })
    .join("");
}

function openDetail(jobId) {
  const job = jobs.find((item) => item.id === jobId);
  activeJobId = jobId;

  document.querySelector("#detailCompany").textContent = job.company;
  document.querySelector("#detailTitle").textContent = job.title;
  document.querySelector("#detailCity").textContent = job.city;
  document.querySelector("#detailStatus").textContent = job.status;
  document.querySelector("#detailDeadline").textContent = job.deadline;
  document.querySelector("#detailSource").textContent = job.source;
  document.querySelector("#detailScore").textContent = `${job.score} 分`;
  document.querySelector("#detailDescription").textContent = job.description;
  document.querySelector("#detailNote").textContent = job.note;
  detailModal.classList.remove("hidden");
}

async function moveActiveJob(direction) {
  const job = jobs.find((item) => item.id === activeJobId);
  const currentIndex = statuses.indexOf(job.status);
  const nextIndex = currentIndex + direction;

  if (nextIndex < 0 || nextIndex >= statuses.length) {
    return;
  }

  const updatedJob = await requestJson(`/api/jobs/${job.id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status: statuses[nextIndex] })
  });

  jobs = jobs.map((item) => (item.id === updatedJob.id ? updatedJob : item));
  openDetail(updatedJob.id);
  renderApp();
}

function closeModal(modal) {
  modal.classList.add("hidden");
}

function switchView(view) {
  currentView = view;
  const isBoard = currentView === "board";

  boardView.classList.toggle("hidden", !isBoard);
  listView.classList.toggle("hidden", isBoard);
  document.querySelector("#boardViewButton").classList.toggle("active", isBoard);
  document.querySelector("#listViewButton").classList.toggle("active", !isBoard);
}

searchInput.addEventListener("input", () => renderApp());

statusFilter.addEventListener("change", () => renderApp());

document.querySelector("#boardViewButton").addEventListener("click", () => {
  switchView("board");
});

document.querySelector("#listViewButton").addEventListener("click", () => {
  switchView("list");
});

document.querySelector("#addButton").addEventListener("click", () => {
  addModal.classList.remove("hidden");
});

document.querySelector("#aiButton").addEventListener("click", () => {
  renderAiStatus();
  renderAiJobOptions();
  aiModal.classList.remove("hidden");
});

document.querySelector("#closeDetail").addEventListener("click", () => {
  closeModal(detailModal);
});

document.querySelector("#closeAdd").addEventListener("click", () => {
  closeModal(addModal);
});

document.querySelector("#closeAi").addEventListener("click", () => {
  closeModal(aiModal);
});

document.querySelector("#prevStatusButton").addEventListener("click", () => {
  moveActiveJob(-1);
});

document.querySelector("#nextStatusButton").addEventListener("click", () => {
  moveActiveJob(1);
});

addForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const formData = {
    company: document.querySelector("#companyInput").value.trim(),
    title: document.querySelector("#titleInput").value.trim(),
    city: document.querySelector("#cityInput").value.trim(),
    status: document.querySelector("#statusInput").value,
    deadline: document.querySelector("#deadlineInput").value.trim(),
    source: document.querySelector("#sourceInput").value.trim(),
    description:
      document.querySelector("#descriptionInput").value.trim() ||
      "暂无 JD 摘要，后续可以补充岗位要求。",
    note:
      document.querySelector("#noteInput").value.trim() ||
      "暂无备注，可以记录投递准备、面试复盘和跟进事项。"
  };

  const newJob = await requestJson("/api/jobs", {
    method: "POST",
    body: JSON.stringify(formData)
  });

  jobs.unshift(newJob);
  addForm.reset();
  closeModal(addModal);
  renderApp();
});

document.querySelector("#analyzeButton").addEventListener("click", async () => {
  const resume = document.querySelector("#resumeText").value.trim();
  const jd = document.querySelector("#jdText").value.trim();
  const analyzeButton = document.querySelector("#analyzeButton");

  analyzeButton.textContent = "分析中...";
  analyzeButton.disabled = true;

  try {
    const result = await requestJson("/api/ai-match", {
      method: "POST",
      body: JSON.stringify({ resume, jd })
    });

    const providerText =
      result.provider === "openai" ? "OpenAI 大模型" : "本地模拟结果";
    lastAiText = [
      `匹配分：${result.score}`,
      `关键词：${result.keywords.join("、")}`,
      `简历优势：${result.strengths}`,
      `修改建议：${result.suggestions}`,
      `可能被问到：${result.questions}`,
      `结果来源：${providerText}`
    ].join("\n");

    document.querySelector("#aiResult").innerHTML = `
      <div class="match-score">${result.score}<span>分</span></div>
      <div class="result-card">
        <h3>关键词命中</h3>
        <div class="keyword-list">
          ${result.keywords.map((keyword) => `<span class="tag">${keyword}</span>`).join("")}
        </div>
      </div>
      <div class="result-card">
        <h3>简历优势</h3>
        <p>${result.strengths}</p>
      </div>
      <div class="result-card">
        <h3>修改建议</h3>
        <p>${result.suggestions}</p>
      </div>
      <div class="result-card">
        <h3>可能被问到</h3>
        <p>${result.questions}</p>
      </div>
      <div class="result-card">
        <h3>结果来源</h3>
        <p>${providerText}</p>
      </div>
    `;

    document.querySelector("#copyAiButton").classList.remove("hidden");
  } catch (error) {
    document.querySelector("#aiResult").innerHTML = `
      <div class="result-card">
        <h3>分析失败</h3>
        <p>后端接口暂时没有返回结果，请确认服务正在运行后再试。</p>
      </div>
    `;
  } finally {
    analyzeButton.textContent = "生成匹配建议";
    analyzeButton.disabled = false;
  }
});

document.querySelector("#aiJobSelect").addEventListener("change", (event) => {
  const job = jobs.find((item) => item.id === Number(event.target.value));

  if (!job) {
    return;
  }

  document.querySelector("#jdText").value = [
    `${job.company} ${job.title}`,
    `城市：${job.city}`,
    `渠道：${job.source}`,
    `JD：${job.description}`
  ].join("\n");
});

document.querySelector("#copyAiButton").addEventListener("click", async () => {
  await navigator.clipboard.writeText(lastAiText);
  document.querySelector("#copyAiButton").textContent = "已复制";
  setTimeout(() => {
    document.querySelector("#copyAiButton").textContent = "复制结果";
  }, 1200);
});

[detailModal, addModal, aiModal].forEach((modal) => {
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeModal(modal);
    }
  });
});

loadJobs();
