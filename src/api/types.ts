/**
 * ZenMux API 类型定义
 * 
 * 所有 API 响应字段从 snake_case 映射为 camelCase
 */

/**
 * API 响应基类
 */
export interface ApiResponse<T> {
    success: boolean;
    data: T;
}

/**
 * PAYG 余额数据
 */
export interface PaygBalance {
    /** 货币类型，如 "usd" */
    currency: string;
    /** 总余额 */
    totalCredits: number;
    /** 充值金额 */
    topUpCredits: number;
    /** 赠送金额 */
    bonusCredits: number;
}

/**
 * 配额窗口数据
 */
export interface QuotaWindow {
    /** 用量百分比 (0-1) */
    usagePercentage: number;
    /** 重置时间 */
    resetsAt: string | null;
    /** 最大 flows */
    maxFlows: number;
    /** 已用 flows */
    usedFlows: number;
    /** 剩余 flows */
    remainingFlows: number;
    /** 已用金额（USD） */
    usedValueUsd: number;
    /** 最大金额（USD） */
    maxValueUsd: number;
}

/**
 * 订阅详情数据
 */
export interface SubscriptionDetail {
    /** 5小时配额窗口 */
    quota5Hour: QuotaWindow;
    /** 7天配额窗口 */
    quota7Day: QuotaWindow;
    /** 月度配额（可选） */
    quotaMonthly?: {
        maxFlows: number;
        maxValueUsd: number;
    };
}

/**
 * 原始 API 响应类型（用于解析）
 */
export interface RawPaygBalanceResponse {
    success: boolean;
    data: {
        currency: string;
        total_credits: number;
        top_up_credits: number;
        bonus_credits: number;
    };
}

export interface RawQuotaWindowResponse {
    usage_percentage: number;
    resets_at?: string | null;
    max_flows: number;
    used_flows: number;
    remaining_flows: number;
    used_value_usd: number;
    max_value_usd: number;
}

export interface RawSubscriptionDetailResponse {
    success: boolean;
    data: {
        quota_5_hour: RawQuotaWindowResponse;
        quota_7_day: RawQuotaWindowResponse;
        quota_monthly?: {
            max_flows: number;
            max_value_usd: number;
        };
    };
}

/**
 * 模型定价配置项
 */
export interface PricingItem {
    value: number;
    unit: string;
    currency: string;
}

/**
 * 模型信息
 */
export interface ModelInfo {
    /** 模型ID，如 "deepseek/deepseek-chat" */
    id: string;
    /** 显示名称 */
    display_name: string;
    /** 生产商 */
    owned_by: string;
    /** 定价信息 */
    pricings: {
        prompt?: PricingItem[];
        completion?: PricingItem[];
        [key: string]: PricingItem[] | undefined;
    };
}

/**
 * 模型列表响应
 */
export interface ModelListResponse {
    object: string;
    data: ModelInfo[];
}
