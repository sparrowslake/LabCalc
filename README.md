# LabCalc 实验室计算器

离线、可审计、展示推导步骤的实验室常用计算器 Web 应用（PWA），面向化学与药学实验室学生及实验人员，纯前端零后端。

在线地址：`https://sparrowslake.github.io/LabCalc/`

## 项目简介

LabCalc 提供五个高频实验室计算面板，所有计算结果均同步输出「公式 + 代入 + 结果」完整推导过程，并支持一键复制为实验记录文本（系列标准曲线支持一键复制 TSV 表格直接粘贴至 Excel）：

1. **溶液配制**：已知质量求浓度、目标浓度求称样量、液体试剂（浓酸等）体积折算，内置常用化合物与结晶水合变体计算（`M_hydrate = M_anhydrous + n × 18.015`）。
2. **稀释与标准曲线**：单步稀释（`C₁V₁ = C₂V₂` 四选三求解）、多管系列标准曲线配制表（含 `< 10 µL` 移液精度预警与 TSV 复制）、稀释倍数与比例双向换算。
3. **缓冲液**：醋酸盐、磷酸盐、Tris、HEPES 预设及自定义体系，基于 Henderson-Hasselbalch 方程计算共轭酸碱物质的量与称样量/移液体积。
4. **单位换算**：摩尔浓度与质量浓度互转（含 `%w/v` 与 `ppm` 稀水溶液说明）、质量与物质的量互转、稀释倍数与比例互转。
5. **色谱参数**：理论塔板数 `N`（基线峰宽法/半高峰宽法）、分离度 `Rs`（含合格判定）、USP 拖尾因子 `T`、保留因子 `k`。

## 界面截图

> 截图占位：部署或本地运行后可在此处补充桌面端与移动端界面截图。
>
> `<!-- ![桌面端截图](docs/screenshot-desktop.png) -->`
> `<!-- ![移动端截图](docs/screenshot-mobile.png) -->`

## 本地开发命令

环境要求：Node.js 22+。

```bash
# 安装依赖
npm ci

# 启动本地开发服务器
npm run dev

# 构建生产包（含 TypeScript 严格检查与 PWA 预缓存生成）
npm run build

# 本地预览生产构建（子路径 /LabCalc/）
npm run preview
```

## 测试命令

计算核心位于 `src/core/`（纯函数，无任何浏览器 API 依赖），使用 Vitest 进行单元测试：

```bash
# 单次执行全部测试基座
npm test

# 监听模式运行测试
npm run test:watch
```

## 部署说明

仓库内置 `.github/workflows/deploy.yml`，推送到 `main` 分支后自动执行 `npm ci` → `npm test` → `npm run build` 并发布至 GitHub Pages。首次启用时需在仓库 `Settings → Pages` 将 `Source` 设为 **GitHub Actions**：

```bash
gh api repos/sparrowslake/LabCalc/pages -X POST -f build_type=workflow
```

## 免责声明

本工具仅辅助计算，实验参数请以试剂证书、药典与实验室 SOP 为准。
