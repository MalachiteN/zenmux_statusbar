/**
 * ZenMux API 客户端
 * 
 * 使用 VSCode 内置 fetch API 与 ZenMux 服务器通信
 */

import {
    PaygBalance,
    SubscriptionDetail,
    RawPaygBalanceResponse,
    RawSubscriptionDetailResponse,
    QuotaWindow,
    ModelInfo,
    ModelListResponse,
} from './types';

/**
 * API 客户端错误
 */
export class ApiClientError extends Error {
    constructor(message: string, public statusCode?: number) {
        super(message);
        this.name = 'ApiClientError';
    }
}

/**
 * ZenMux API 客户端
 */
export class ZenMuxApiClient {
    constructor(
        private apiBaseUrl: string,
        private apiKey: string
    ) {}

    /**
     * 检查 API Key 是否已配置
     */
    isConfigured(): boolean {
        return this.apiKey.length > 0;
    }

    /**
     * 构建请求 URL
     */
    private buildUrl(path: string): string {
        const base = this.apiBaseUrl.replace(/\/$/, '');
        return `${base}${path}`;
    }

    /**
     * 构建请求头
     */
    private buildHeaders(): Record<string, string> {
        return {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.apiKey}`,
        };
    }

    /**
     * 将 snake_case 响应转换为 camelCase
     */
    private mapQuotaWindow(raw: {
        usage_percentage: number;
        resets_at?: string | null;
        max_flows: number;
        used_flows: number;
        remaining_flows: number;
        used_value_usd: number;
        max_value_usd: number;
    }): QuotaWindow {
        return {
            usagePercentage: raw.usage_percentage,
            resetsAt: raw.resets_at ?? null,
            maxFlows: raw.max_flows,
            usedFlows: raw.used_flows,
            remainingFlows: raw.remaining_flows,
            usedValueUsd: raw.used_value_usd,
            maxValueUsd: raw.max_value_usd,
        };
    }

    /**
     * 获取 PAYG 余额
     */
    async getPaygBalance(): Promise<PaygBalance> {
        if (!this.isConfigured()) {
            throw new ApiClientError('API Key not configured');
        }

        const url = this.buildUrl('/api/v1/management/payg/balance');

        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: this.buildHeaders(),
            });

            if (!response.ok) {
                throw new ApiClientError(
                    `HTTP ${response.status}: ${response.statusText}`,
                    response.status
                );
            }

            const raw = await response.json() as RawPaygBalanceResponse;

            if (!raw.success) {
                throw new ApiClientError('API returned unsuccessful response');
            }

            return {
                currency: raw.data.currency,
                totalCredits: raw.data.total_credits,
                topUpCredits: raw.data.top_up_credits,
                bonusCredits: raw.data.bonus_credits,
            };
        } catch (error) {
            if (error instanceof ApiClientError) {
                throw error;
            }
            throw new ApiClientError(
                error instanceof Error ? error.message : 'Unknown error'
            );
        }
    }

    /**
     * 获取模型列表（无需鉴权）
     */
    async getModelList(): Promise<ModelInfo[]> {
        const url = this.buildUrl('/api/v1/models');

        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' },
            });

            if (!response.ok) {
                throw new ApiClientError(
                    `HTTP ${response.status}: ${response.statusText}`,
                    response.status
                );
            }

            const data = await response.json() as ModelListResponse;
            return data.data;
        } catch (error) {
            if (error instanceof ApiClientError) {
                throw error;
            }
            throw new ApiClientError(
                error instanceof Error ? error.message : 'Unknown error'
            );
        }
    }

    /**
     * 发送触发请求到指定模型（用于启动5h窗口计时）
     * 使用订阅制 API Key 而非 Management API Key
     */
    async sendTriggerRequest(modelId: string, subscriptionApiKey: string): Promise<void> {
        if (!subscriptionApiKey) {
            throw new ApiClientError('Subscription API Key not configured');
        }

        const url = this.buildUrl('/api/v1/chat/completions');

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${subscriptionApiKey}`,
                },
                body: JSON.stringify({
                    model: modelId,
                    messages: [{ role: 'user', content: 'hi' }],
                    max_tokens: 1,
                }),
            });

            if (!response.ok) {
                throw new ApiClientError(
                    `HTTP ${response.status}: ${response.statusText}`,
                    response.status
                );
            }

            // 不需要处理响应内容，只需确保请求成功
            await response.json();
        } catch (error) {
            if (error instanceof ApiClientError) {
                throw error;
            }
            throw new ApiClientError(
                error instanceof Error ? error.message : 'Unknown error'
            );
        }
    }

    /**
     * 获取订阅详情
     */
    async getSubscriptionDetail(): Promise<SubscriptionDetail> {
        if (!this.isConfigured()) {
            throw new ApiClientError('API Key not configured');
        }

        const url = this.buildUrl('/api/v1/management/subscription/detail');

        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: this.buildHeaders(),
            });

            if (!response.ok) {
                throw new ApiClientError(
                    `HTTP ${response.status}: ${response.statusText}`,
                    response.status
                );
            }

            const raw = await response.json() as RawSubscriptionDetailResponse;

            if (!raw.success) {
                throw new ApiClientError('API returned unsuccessful response');
            }

            return {
                quota5Hour: this.mapQuotaWindow(raw.data.quota_5_hour),
                quota7Day: this.mapQuotaWindow(raw.data.quota_7_day),
                quotaMonthly: raw.data.quota_monthly
                    ? {
                          maxFlows: raw.data.quota_monthly.max_flows,
                          maxValueUsd: raw.data.quota_monthly.max_value_usd,
                      }
                    : undefined,
            };
        } catch (error) {
            if (error instanceof ApiClientError) {
                throw error;
            }
            throw new ApiClientError(
                error instanceof Error ? error.message : 'Unknown error'
            );
        }
    }
}
