const http = require("http");
const fs = require("fs");
const path = require("path");

const port = 3000;
const rootDir = path.resolve(__dirname, "..");
const frontendDir = path.join(rootDir, "frontend");
const dataFile = path.join(rootDir, "database", "jobs.json");
const openaiApiKey = process.env.OPENAI_API_KEY;
const openaiModel = process.env.OPENAI_MODEL || "gpt-5.4-mini";

const statuses = ["待投递", "已投递", "笔试", "面试", "Offer"];

let jobs = loadJobs();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8"
};

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(data));
}

function loadJobs() {
  const content = fs.readFileSync(dataFile, "utf-8");
  return JSON.parse(content);
}

function saveJobs() {
  fs.writeFileSync(dataFile, JSON.stringify(jobs, null, 2), "utf-8");
}

function createFallbackMatchResult(hasInput) {
  return {
    score: hasInput ? 88 : 76,
    keywords: ["React", "JavaScript", "组件化", "数据展示", "项目经验"],
    strengths: "项目经历能体现前端页面开发、交互设计和业务流程理解。",
    suggestions: "建议补充具体功能点，例如状态流转、搜索筛选、AI 匹配结果展示。",
    questions: "为什么前端不能直接保存 API Key？页面数据是如何同步更新的？",
    provider: "mock"
  };
}

async function createAiMatchResult(resume, jd) {
  if (!openaiApiKey) {
    return createFallbackMatchResult(Boolean(resume && jd));
  }

  const prompt = `
你是一个实习求职辅导助手。请根据学生简历和岗位 JD，输出 JSON，不要输出 Markdown。

JSON 字段要求：
{
  "score": 0 到 100 的整数,
  "keywords": ["关键词1", "关键词2", "关键词3", "关键词4", "关键词5"],
  "strengths": "一句话说明简历优势",
  "suggestions": "一句话说明简历修改建议",
  "questions": "一句话列出 2 个可能面试问题"
}

学生简历：
${resume || "用户还没有填写简历内容。"}

岗位 JD：
${jd || "用户还没有填写岗位 JD。"}
`;

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiApiKey}`
    },
    body: JSON.stringify({
      model: openaiModel,
      input: prompt
    })
  });

  if (!response.ok) {
    return createFallbackMatchResult(Boolean(resume && jd));
  }

  const data = await response.json();
  const text = data.output_text || "";

  try {
    return {
      ...JSON.parse(text),
      provider: "openai"
    };
  } catch (error) {
    return {
      ...createFallbackMatchResult(Boolean(resume && jd)),
      provider: "mock-parse-fallback"
    };
  }
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;
    });

    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

function serveStaticFile(request, response) {
  const requestPath = request.url === "/" ? "/index.html" : request.url;
  const safePath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(frontendDir, safePath);
  const ext = path.extname(filePath);

  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendJson(response, 404, { message: "文件不存在" });
      return;
    }

    response.writeHead(200, {
      "Content-Type": mimeTypes[ext] || "text/plain; charset=utf-8"
    });
    response.end(content);
  });
}

async function handleApi(request, response) {
  const url = new URL(request.url, `http://localhost:${port}`);

  if (request.method === "GET" && url.pathname === "/api/jobs") {
    sendJson(response, 200, jobs);
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/config") {
    sendJson(response, 200, {
      aiEnabled: Boolean(openaiApiKey),
      model: openaiApiKey ? openaiModel : "mock"
    });
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/jobs") {
    const body = await readJsonBody(request);
    const newJob = {
      id: Date.now(),
      company: body.company,
      title: body.title,
      city: body.city,
      status: body.status || "待投递",
      deadline: body.deadline,
      source: body.source,
      score: Math.floor(Math.random() * 16) + 80,
      description: body.description || "暂无 JD 摘要，后续可以补充岗位要求。",
      note: body.note || "暂无备注，可以记录投递准备、面试复盘和跟进事项。"
    };

    jobs.unshift(newJob);
    saveJobs();
    sendJson(response, 201, newJob);
    return;
  }

  if (request.method === "PATCH" && url.pathname.match(/^\/api\/jobs\/\d+\/status$/)) {
    const id = Number(url.pathname.split("/")[3]);
    const body = await readJsonBody(request);
    const job = jobs.find((item) => item.id === id);

    if (!job) {
      sendJson(response, 404, { message: "岗位不存在" });
      return;
    }

    if (!statuses.includes(body.status)) {
      sendJson(response, 400, { message: "状态不合法" });
      return;
    }

    job.status = body.status;
    saveJobs();
    sendJson(response, 200, job);
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/ai-match") {
    const body = await readJsonBody(request);
    const result = await createAiMatchResult(body.resume, body.jd);

    sendJson(response, 200, result);
    return;
  }

  sendJson(response, 404, { message: "接口不存在" });
}

const server = http.createServer((request, response) => {
  if (request.url.startsWith("/api/")) {
    handleApi(request, response).catch(() => {
      sendJson(response, 500, { message: "服务器出错了" });
    });
    return;
  }

  serveStaticFile(request, response);
});

server.listen(port, () => {
  console.log(`InternFlow is running at http://localhost:${port}`);
});
