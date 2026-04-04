import * as vscode from 'vscode';
import { SubscriptionDetail, QuotaWindow } from '../api/types';
import { SubscriptionModel } from '../models/subscription';

/**
 * 配额窗口类型
 */
type WindowType = '5h' | '7d';

/**
 * 单个配额窗口状态栏项
 * 显示 5h 或 7d 的用量百分比，并根据用量设置背景色
 */
class QuotaWindowItem {
    private item: vscode.StatusBarItem;
    private windowType: WindowType;
    private quotaData: QuotaWindow | null = null;
    private hasErrorFlag: boolean = false;

    constructor(
        windowType: WindowType,
        alignment: vscode.StatusBarAlignment,
        priority: number
    ) {
        this.windowType = windowType;
        this.item = vscode.window.createStatusBarItem(alignment, priority);
        this.item.command = 'zenmux_statusbar.openSubscriptionPage';
        this.updateDisplay();
    }

    /**
     * 获取窗口显示名称
     */
    private getDisplayName(): string {
        return this.windowType === '5h' ? '5-Hour' : '7-Day';
    }

    /**
     * 根据用量百分比获取背景色
     */
    private getBackgroundColor(percentage: number): vscode.ThemeColor | undefined {
        if (percentage < 75) {
            // 0-75%: 无色 - 使用量健康
            return undefined;
        } else if (percentage < 90) {
            // 75-90%: 黄色警告
            return new vscode.ThemeColor('statusBarItem.warningBackground');
        } else {
            // 90%+: 红色错误
            return new vscode.ThemeColor('statusBarItem.errorBackground');
        }
    }

    /**
     * 更新配额数据
     */
    updateData(quota: QuotaWindow | null): void {
        this.quotaData = quota;
        this.updateDisplay();
    }

    /**
     * 设置错误状态
     */
    setError(): void {
        this.hasErrorFlag = true;
        this.updateDisplay();
    }

    /**
     * 清除错误状态
     */
    clearError(): void {
        this.hasErrorFlag = false;
        this.updateDisplay();
    }

    /**
     * 更新显示内容
     */
    private updateDisplay(): void {
        const windowLabel = this.windowType === '5h' ? '5h' : '7d';
        
        // 获取配置
        const config = vscode.workspace.getConfiguration('zenmux_statusbar');
        const enableColors = config.get<boolean>('enableUsageColors', true);
        const planDecimals = config.get<number>('planDecimals', 0);
        
        let text: string;
        let tooltip: string;
        let backgroundColor: vscode.ThemeColor | undefined;

        if (this.quotaData && enableColors) {
            const percentage = (this.quotaData.usagePercentage * 100).toFixed(planDecimals);
            const percentageNum = parseFloat(percentage);
            text = `${windowLabel}: ${percentage}%`;
            backgroundColor = this.getBackgroundColor(percentageNum);
            tooltip = this.formatTooltip(this.quotaData);
        } else if (this.quotaData) {
            const percentage = (this.quotaData.usagePercentage * 100).toFixed(planDecimals);
            text = `${windowLabel}: ${percentage}%`;
            backgroundColor = undefined;
            tooltip = this.formatTooltip(this.quotaData);
        } else {
            text = `${windowLabel}: --`;
            backgroundColor = undefined;
            tooltip = `${this.getDisplayName()} Window\n\nNo data available`;
        }

        // 错误时追加警告图标
        if (this.hasErrorFlag) {
            text += ' $(warning)';
            tooltip += '\n\nError occurred while fetching data';
        }

        this.item.text = text;
        this.item.tooltip = tooltip;
        this.item.backgroundColor = backgroundColor;
    }

    /**
     * 格式化 hover 提示
     */
    private formatTooltip(quota: QuotaWindow): string {
        const percentage = Math.round(quota.usagePercentage * 100);
        const lines: string[] = [
            `${this.getDisplayName()} Window`,
            '',
            `Usage: ${percentage}%`,
            `Flows: ${quota.usedFlows.toFixed(1)} / ${quota.maxFlows}`,
            `Remaining: ${quota.remainingFlows.toFixed(1)}`,
            `Value: $${quota.usedValueUsd.toFixed(2)} / $${quota.maxValueUsd.toFixed(2)}`,
        ];

        if (quota.resetsAt) {
            lines.push(`Resets: ${new Date(quota.resetsAt).toLocaleString()}`);
        }

        return lines.join('\n');
    }

    /**
     * 获取当前用量百分比（用于 tooltip 合并）
     */
    getUsagePercentage(): number | null {
        if (!this.quotaData) {
            return null;
        }
        return Math.round(this.quotaData.usagePercentage * 100);
    }

    /**
     * 获取配额数据
     */
    getQuotaData(): QuotaWindow | null {
        return this.quotaData;
    }

    /**
     * 显示状态栏项
     */
    show(): void {
        this.item.show();
    }

    /**
     * 隐藏状态栏项
     */
    hide(): void {
        this.item.hide();
    }

    /**
     * 销毁状态栏项
     */
    dispose(): void {
        this.item.dispose();
    }
}

/**
 * Plan 用量状态栏项（管理两个配额窗口）
 * 包含两个独立的 QuotaWindowItem：5h 和 7d
 * 每个项有自己的底色，根据用量百分比变化
 * 显示条件: zenmux_statusbar.showSubscriptionUsage === true
 */
export class PlanStatusBarItem {
    private item5h: QuotaWindowItem;
    private item7d: QuotaWindowItem;
    private model: SubscriptionModel;

    constructor(alignment: vscode.StatusBarAlignment = vscode.StatusBarAlignment.Right) {
        // 创建两个配额窗口项，使用连续优先级确保相邻显示
        // 5h 优先级 998，7d 优先级 997
        this.item5h = new QuotaWindowItem('5h', alignment, 998);
        this.item7d = new QuotaWindowItem('7d', alignment, 997);

        this.model = new SubscriptionModel();
    }

    /**
     * 更新 Plan 数据
     * 同时更新两个配额窗口项
     */
    updateData(data: SubscriptionDetail): void {
        this.clearError();
        this.model.update(data);
        this.item5h.updateData(data.quota5Hour);
        this.item7d.updateData(data.quota7Day);
    }

    /**
     * 标记错误状态
     * 保留上次成功获取的数据继续显示
     */
    setError(message: string): void {
        this.model.setError(message);
        this.item5h.setError();
        this.item7d.setError();
    }

    /**
     * 清除错误状态
     */
    clearError(): void {
        this.model.clearError();
        this.item5h.clearError();
        this.item7d.clearError();
    }

    /**
     * 显示状态栏项
     */
    show(): void {
        this.item5h.show();
        this.item7d.show();
    }

    /**
     * 隐藏状态栏项
     */
    hide(): void {
        this.item5h.hide();
        this.item7d.hide();
    }

    /**
     * 根据配置决定是否显示
     */
    updateVisibility(enabled: boolean): void {
        if (enabled) {
            this.show();
        } else {
            this.hide();
        }
    }

    /**
     * 销毁状态栏项
     */
    dispose(): void {
        this.item5h.dispose();
        this.item7d.dispose();
    }
}
