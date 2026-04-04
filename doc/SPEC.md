# ZenMux Status Bar 插件规格文档

## 项目概述
VSCode 底栏插件，用于显示 ZenMux 平台的订阅用量和 PAYG 余额。

## API 端点信息

### 1. PAYG 余额端点
```
GET https://zenmux.ai/api/v1/management/payg/balance
```

响应结构：
```json
{
  "success": true,
  "data": {
    "currency": "usd",
    "total_credits": 482.74,
    "top_up_credits": 35.00,
    "bonus_credits": 447.74
  }
}
```

### 2. 订阅详情端点
```
GET https://zenmux.ai/api/v1/management/subscription/detail
```

响应结构（相关部分）：
```json
{
  "success": true,
  "data": {
    "quota_5_hour": {
      "usage_percentage": 0.0715,
      "max_flows": 800,
      "used_flows": 57.2,
      "remaining_flows": 742.8,
      "used_value_usd": 1.88,
      "max_value_usd": 26.27
    },
    "quota_7_day": {
      "usage_percentage": 0.0673,
      "max_flows": 6182,
      "used_flows": 416.11,
      "remaining_flows": 5765.89,
      "used_value_usd": 13.66,
      "max_value_usd": 202.99
    }
  }
}
```

## 配置项规格

| 配置键 | 类型 | 默认值 | 描述 |
|--------|------|--------|------|
| `zenmux_statusbar.apiBaseUrl` | `string` | `"https://zenmux.ai"` | API 基础 URL |
| `zenmux_statusbar.apiKey` | `string` | `""` | Management API Key |
| `zenmux_statusbar.enableManualRefresh` | `boolean` | `true` | 是否显示刷新按钮 |
| `zenmux_statusbar.showPaygBalance` | `boolean` | `true` | 是否显示 PAYG 余额 |
| `zenmux_statusbar.showSubscriptionUsage` | `boolean` | `true` | 是否显示订阅用量 |
| `zenmux_statusbar.autoRefreshInterval` | `number` | `30` | 自动刷新间隔（秒），小于等于 0 表示仅手动 |
| `zenmux_statusbar.statusBarAlignment` | `string` | `"right"` | 状态栏位置：`"left"` 或 `"right"` |
| `zenmux_statusbar.enableUsageColors` | `boolean` | `true` | 是否根据用量/余额显示背景色警告 |
| `zenmux_statusbar.paygDecimals` | `number` | `4` | PAYG 余额显示的小数位数（0-4） |
| `zenmux_statusbar.planDecimals` | `number` | `0` | Plan 用量百分比显示的小数位数（0-2） |

## 状态栏项规格

### 1. 刷新按钮
- **显示条件**: `zenmux_statusbar.enableManualRefresh === true`
- **图标**: `$(sync)`（静态，不旋转）
- **位置**: 最左侧
- **点击行为**: 立即刷新所有数据

### 2. PAYG 余额
- **显示条件**: `zenmux_statusbar.showPaygBalance === true`
- **格式**: `PAYG: $[余额]`
- **数值格式**: 通过 `zenmux_statusbar.paygDecimals` 控制小数位数（默认4位，如 `$482.7400`）
- **定点数**: 不足位数时右侧补零（如 `45.1` 显示为 `45.1000`）
- **位置**: 刷新按钮右侧
- **Hover 提示**: 显示余额明细（total/top_up/bonus，始终显示完整数值）
- **点击行为**: 打开浏览器访问 https://zenmux.ai/platform/pay-as-you-go

### 3. 订阅用量 (Builder Plan)
- **显示条件**: `zenmux_statusbar.showSubscriptionUsage === true`
- **格式**: `Plan: 5h: [xxx]%; 7d: [xxx]%`
- **数值格式**: 通过 `zenmux_statusbar.planDecimals` 控制百分比小数位数（默认0位，如 `7%`；设为2位则显示 `7.15%`）
- **定点数**: 不足位数时右侧补零（如 `50%` 设为2位显示为 `50.00%`）
- **位置**: 最右侧
- **Hover 提示**: 显示详细用量数据（flows 数值、USD 数值等，始终显示完整数值）
- **点击行为**: 打开浏览器访问 https://zenmux.ai/platform/subscription（5h 和 7d 两项均相同）

这三项无论在左侧还是右侧都按序号顺序在代码中一个接一个地创建即可，无需专门花费代码保证其左右方向是否会在变向时颠倒。
完全反序是可以接受的。

所有数值显示应四舍五入到目标位数，而不是向下取整。其中，usage_percentage 为 0 到 1 的比例值，显示时先乘以 100，再根据 `planDecimals` 配置进行格式化。PAYG credits 的单位为美元，根据 `paygDecimals` 配置格式化。Tooltip 始终显示完整数值，不受小数位数配置影响。

## 错误处理规格

在无缓存数据（尚未开始拉取、或未拉取成功）的情况下：所有数据显示为 "--"

当尚未配置 Key 时：插件静默，不请求，按无缓存数据情况处理

当 API 请求失败时：
1. 保留上次成功获取的数据继续显示
2. 在文本末尾追加警告图标 `$(warning)`
3. 在 hover 信息的最底部显示错误详情
4. 在无缓存数据的情况下发生了失败：在 "--" 后面显示警告图标

PAYG和Plan接口可独立失败独立告警。

## 数据模型设计

需定义以下 TypeScript 接口：

```typescript
// API 响应基类
interface ApiResponse<T> {
  success: boolean;
  data: T;
}

// PAYG 余额数据
interface PaygBalance {
  currency: string;
  totalCredits: number;
  topUpCredits: number;
  bonusCredits: number;
}

// 配额窗口数据
interface QuotaWindow {
  usagePercentage: number;
  resetsAt: string | null;
  maxFlows: number;
  usedFlows: number;
  remainingFlows: number;
  usedValueUsd: number;
  maxValueUsd: number;
}

// 订阅详情数据
interface SubscriptionDetail {
  quota5Hour: QuotaWindow;
  quota7Day: QuotaWindow;
  quotaMonthly?: {
    maxFlows: number;
    maxValueUsd: number;
  };
}
```

所有 JSON 结构体中的字段应在 API client 层映射为数据模型字段，后续不保留原结构体数据。

## 颜色处理规格

插件支持根据用量和余额自动设置状态栏项的背景色，通过 `zenmux_statusbar.enableUsageColors` 配置控制（默认开启）。

### PAYG 余额颜色规则

余额状态通过 `statusBarItem.backgroundColor` 设置：

| 余额范围 | 背景色 | ThemeColor ID | 含义 |
|----------|--------|---------------|------|
| ≥ $5 | 无色 | - | 余额充足 |
| $2 - $5 | 黄色 | `statusBarItem.warningBackground` | 余额偏低，建议充值 |
| < $2 | 红色 | `statusBarItem.errorBackground` | 余额不足，即将欠费 |

### Plan 用量颜色规则

5小时和7天窗口各自独立计算颜色，通过 `statusBarItem.backgroundColor` 设置：

| 用量百分比 | 背景色 | ThemeColor ID | 含义 |
|------------|--------|---------------|------|
| 0-75% | 无色 | - | 用量健康 |
| 75-90% | 黄色 | `statusBarItem.warningBackground` | 用量偏高，注意控制 |
| 90%+ | 红色 | `statusBarItem.errorBackground` | 用量接近上限，即将触发限制 |

### 颜色优先级

当颜色功能开启时：
1. 首先检查 `enableUsageColors` 配置，为 `false` 时所有项无色
2. PAYG 和 Plan 各自根据当前数据计算颜色，互不影响
3. 颜色变化是实时的，随数据刷新自动更新

## 文件结构

```
├── src/
│   ├── extension.ts          # 插件入口
│   ├── api/
│   │   ├── client.ts         # HTTP 客户端
│   │   └── types.ts          # API 类型定义
│   ├── models/
│   │   ├── paygBalance.ts    # PAYG 余额模型
│   │   └── subscription.ts   # 订阅详情模型
│   └── statusBar/
│       ├── manager.ts        # 状态栏管理器
│       ├── refreshItem.ts    # 刷新按钮
│       ├── paygItem.ts       # PAYG 余额项
│       └── planItem.ts       # Plan 用量项
├── package.json              # 插件配置 + contributes
├── tsconfig.json             # TypeScript 配置
└── doc/
    └── SPEC.md               # 本规格文档
```

## 依赖要求

- 仅使用 Node.js 内置模块和 VSCode API
- vscode 版本基线 1.108.0。这个运行时版本相当高，至少有 electron 39，应该可以支持内置全局 fetch。
- 无需额外 npm 包
