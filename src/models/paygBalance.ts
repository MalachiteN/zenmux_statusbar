/**
 * PAYG 余额模型
 * 
 * 封装业务逻辑，提供格式化和详情展示功能
 */

import { PaygBalance } from '../api/types';

/**
 * 格式化选项
 */
export interface FormatOptions {
    /** 是否显示货币符号 */
    showCurrency?: boolean;
    /** 小数位数 */
    decimals?: number;
}

/**
 * PAYG 余额模型
 */
export class PaygBalanceModel {
    private data: PaygBalance | null = null;
    private lastError: string | null = null;

    constructor(data?: PaygBalance) {
        if (data) {
            this.data = data;
        }
    }

    /**
     * 更新数据
     */
    update(data: PaygBalance): void {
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
    getData(): PaygBalance | null {
        return this.data;
    }

    /**
     * 获取总余额（原始数值）
     */
    getTotalCredits(): number | null {
        return this.data?.totalCredits ?? null;
    }

    /**
     * 格式化余额显示
     * 默认格式: $xxx.xxxx (4位小数)
     */
    formatDisplay(options: FormatOptions = {}): string {
        const { showCurrency = true, decimals = 4 } = options;

        if (!this.hasData()) {
            return '--';
        }

        const credits = this.data!.totalCredits;
        const formatted = credits.toFixed(decimals);

        if (showCurrency) {
            return `$${formatted}`;
        }
        return formatted;
    }

    /**
     * 获取状态栏文本（包含警告图标）
     */
    getStatusBarText(): string {
        let text = `PAYG: ${this.formatDisplay()}`;
        if (this.hasError()) {
            text += ' $(warning)';
        }
        return text;
    }

    /**
     * 生成 hover 详情文本
     */
    getHoverDetails(): string {
        if (!this.hasData()) {
            return 'PAYG Balance: No data available';
        }

        const lines: string[] = [
            '**PAYG Balance Details**',
            '',
            `**Total:** $${this.data!.totalCredits.toFixed(4)}`,
            `- Top-up: $${this.data!.topUpCredits.toFixed(4)}`,
            `- Bonus: $${this.data!.bonusCredits.toFixed(4)}`,
        ];

        if (this.hasError()) {
            lines.push('');
            lines.push(`$(warning) Error: ${this.lastError}`);
        }

        return lines.join('\n');
    }

    /**
     * 获取货币类型
     */
    getCurrency(): string | null {
        return this.data?.currency ?? null;
    }
}
