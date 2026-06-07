# InternFlow

InternFlow 是一个面向大学生的实习投递管理与 JD 智能匹配平台。项目支持投递看板、列表筛选、岗位详情、新增投递、状态流转、数据持久化和 AI 简历匹配。

## 核心功能

- Dashboard 数据总览：投递总数、面试数、Offer 数、平均匹配分
- 投递看板：按待投递、已投递、笔试、面试、Offer 管理岗位
- 投递列表：表格展示所有岗位，支持搜索和状态筛选
- 岗位详情：查看 JD 摘要、备注、渠道、截止日期和匹配分
- 新增投递：通过表单添加新的实习岗位
- 状态流转：在详情弹窗中推进或退回投递阶段
- 数据持久化：通过本地 JSON 文件保存岗位数据
- AI 匹配：支持简历与 JD 匹配分析，有 API Key 时调用大模型，没有 Key 时使用本地模拟结果

## 项目结构

```text
InternFlow/
├─ frontend/          # 前端页面、样式和交互
├─ backend/           # Node.js 后端接口
├─ database/          # 本地 JSON 数据文件
├─ docs/              # 项目规划、接口说明和简历描述
├─ assets/            # 项目素材
├─ 启动后端.bat        # Windows 快速启动脚本
└─ README.md
```

## 启动项目

在项目根目录运行：

```bash
node backend/server.js
```

启动成功后访问：

```text
http://localhost:3000
```

如果要启用真实大模型，在 PowerShell 中先配置 API Key：

```powershell
$env:OPENAI_API_KEY="你的 API Key"
node backend/server.js
```

也可以指定模型：

```powershell
$env:OPENAI_API_KEY="你的 API Key"
$env:OPENAI_MODEL="gpt-5.4-mini"
node backend/server.js
```

## 当前版本说明

当前版本使用原生 HTML、CSS、JavaScript 和 Node.js 实现，适合作为前后端分离项目的学习版。数据保存在 `database/jobs.json` 中，还没有接入正式数据库和登录系统。

## 后续方向

- 接入 SQLite、MySQL 或 MongoDB
- 增加登录和用户隔离
- 增加删除、编辑岗位功能
- 增加日历和数据图表
- 部署到线上环境
