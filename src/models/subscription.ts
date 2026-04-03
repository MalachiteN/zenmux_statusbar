/**
 * 订阅详情模型
 * 
 * 封装业务逻辑，提供格式化和详情展示功能
 * 处理 5h 和 7d 两个配额窗口
 */

import { SubscriptionDetail, QuotaWindow } from '../api/types';

/**
 * 窗口显示名称映射
 */
const WINDOW_DISPLAY_NAMES: Record<string, string> = {
    '5h': '5 Hours',
    '7d': '7 Days',
};

/**
 * 订阅模型
 */
export class SubscriptionModel {
    private data: SubscriptionDetail | null = null;
    private lastError: string | null = null;

    constructor(data?: SubscriptionDetail) {
        if (data) {
            this.data = data;
        }
    }

    /**
     * 更新数据
     */
    update(data: SubscriptionDetail): void {
        this.data = data;
        this.lastError = null;
    }

    /**
     * 设置错误状态
     */
    setError(error: string): void {
        this.lastError = error;
    }

    /**
     * 清除错误状态
     */
    clearError(): void {
        this.lastError = null;
    }

    /**
     * 是否有有效数据
     */
    hasData(): boolean {
        return this.data !== null;
    }

    /**
     * 是否处于错误状态
     */
    hasError(): boolean {
        return this.lastError !== null;
    }

    /**
     * 获取错误信息
     */
    getError(): string | null {
        return this.lastError;
    }

    /**
     * 获取原始数据
     */
    getData(): SubscriptionDetail | null {
        return this.data;
    }

    /**
     * 获取 5 小时窗口数据
     */
    get5HourWindow(): QuotaWindow | null {
        return this.data?.quota5Hour ?? null;
    }

    /**
     * 获取 7 天窗口数据
     */
    get7DayWindow(): QuotaWindow | null {
        return this.data?.quota7Day ?? null;
    }

    /**
     * 格式化百分比（0-1 转为整数百分比）
     */
    private formatPercentage(usagePercentage: number): string {
        const percentage = Math.round(usagePercentage * 100);
        return `${percentage}%`;
    }

    /**
     * 获取显示文本
     * 格式: Plan: 5h: [xxx]%; 7d: [xxx]%
     */
    formatDisplay(): string {
        if (!this.hasData()) {
            return '--';
        }

        const window5h = this.formatPercentage(this.data!.quota5Hour.usagePercentage);
        const window7d = this.formatPercentage(this.data!.quota7Day.usagePercentage);

        return `5h: ${window5h}; 7d: ${window7d}`;
    }

    /**
     * 获取状态栏文本（包含警告图标）
     */
    getStatusBarText(): string {
        let text = `Plan: ${this.formatDisplay()}`;
        if (this.hasError()) {
            text += ' $(warning)';
        }
        return text;
    }

    /**
     * 生成单个窗口的 hover 详情
     */
    private formatWindowHover(window: QuotaWindow, name: string): string[] {
        const percentage = Math.round(window.usagePercentage * 100);
        
        return [
            `**${name}** (${percentage}%)`,
            `- Used: ${window.usedFlows.toFixed(1)} / ${window.maxFlows} flows`,
            `- Remaining: ${window.remainingFlows.toFixed(1)} flows`,
            `- Value: $${window.usedValueUsd.toFixed(2)} / $${window.maxValueUsd.toFixed(2)}`,
        ];
    }

    /**
     * 生成 hover 详情文本
     */
    getHoverDetails(): string {
        if (!this.hasData()) {
            return '**Builder Plan Details**\n\nNo data available';
        }

        const lines: string[] = [
            '**Builder Plan Details**',
            '',
        ];

        // 5h 窗口
        lines.push(...this.formatWindowHover(this.data!.quota5Hour, '5 Hours Window'));
        lines.push('');

        // 7d 窗口
        lines.push(...this.formatWindowHover(this.data!.quota7Day, '7 Days Window'));

        // 月度配额（如果存在）
        if (this.data!.quotaMonthly) {
            lines.push('');
            lines.push('**Monthly Limit**');
            lines.push(`- Max Flows: ${this.data!.quotaMonthly.maxFlows}`);
            lines.push(`- Max Value: $${this.data!.quotaMonthly.maxValueUsd.toFixed(2)}`);
        }

        if (this.hasError()) {
            lines.push('');
            lines.push(`$(warning) Error: ${this.lastError}`);
        }

        return lines.join('\n');
    }

    /**
     * 获取指定窗口的用量百分比（0-100）
     * @param window '5h' | '7d'
     */
    getUsagePercentage(window: '5h' | '7d'): number | null {
        if (!this.hasData()) {
            return null;
        }

        const quota = window === '5h' ? this.data!.quota5Hour : this.data!.quota7Day;
        return Math.round(quota.usagePercentage * 100);
    }
}
