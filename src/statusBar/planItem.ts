import * as vscode from 'vscode';
import { SubscriptionDetail } from '../api/types';
import { SubscriptionModel } from '../models/subscription';

/**
 * Plan 用量状态栏项
 * 格式: Plan: 5h: [xxx]%; 7d: [xxx]% (整数百分比)
 * 显示条件: zenmux.showSubscriptionUsage === true
 */
export class PlanStatusBarItem {
    private item: vscode.StatusBarItem;
    private model: SubscriptionModel;

    constructor(alignment: vscode.StatusBarAlignment = vscode.StatusBarAlignment.Right) {
        // 创建状态栏项，使用配置的对齐方式
        // 优先级 998，与 refreshItem(1000) 和 paygItem(999) 连续，确保三个按钮连在一起
        this.item = vscode.window.createStatusBarItem(
            alignment,
            998
        );
        
        this.model = new SubscriptionModel();
        this.updateDisplay();
    }

    /**
     * 更新显示内容
     */
    private updateDisplay(): void {
        this.item.text = this.model.getStatusBarText();
        this.item.tooltip = this.getTooltip();
    }

    /**
     * 获取 hover 提示
     */
    private getTooltip(): string {
        if (!this.model.hasData()) {
            const lines = ['ZenMux Builder Plan', '', 'No Data'];
            if (this.model.hasError()) {
                lines.push('');
                lines.push(`Err: ${this.model.getError()}`);
            }
            return lines.join('\n');
        }

        const data = this.model.getData()!;
        const quota5h = data.quota5Hour;
        const quota7d = data.quota7Day;

        const tooltipLines: string[] = [
            'ZenMux Builder Plan',
            '',
            '[5-Hour Window]',
            `Usage: ${Math.round(quota5h.usagePercentage * 100)}%`,
            `Flows: ${quota5h.usedFlows.toFixed(1)} / ${quota5h.maxFlows}`,
            `Remaining: ${quota5h.remainingFlows.toFixed(1)}`,
            `Value: ${quota5h.usedValueUsd.toFixed(2)} / ${quota5h.maxValueUsd.toFixed(2)}`,
            '',
            '[Current Week]',
            `Usage: ${Math.round(quota7d.usagePercentage * 100)}%`,
            `Flows: ${quota7d.usedFlows.toFixed(2)} / ${quota7d.maxFlows}`,
            `Remaining: ${quota7d.remainingFlows.toFixed(2)}`,
            `Value: ${quota7d.usedValueUsd.toFixed(2)} / ${quota7d.maxValueUsd.toFixed(2)}`,
        ];

        if (this.model.hasError()) {
            tooltipLines.push('');
            tooltipLines.push(`Err: ${this.model.getError()}`);
        }

        return tooltipLines.join('\n');
    }

    /**
     * 更新 Plan 数据
     */
    updateData(data: SubscriptionDetail): void {
        this.model.update(data);
        this.updateDisplay();
    }

    /**
     * 标记错误状态
     * 保留上次成功获取的数据继续显示
     */
    setError(message: string): void {
        this.model.setError(message);
        this.updateDisplay();
    }

    /**
     * 清除错误状态
     */
    clearError(): void {
        this.model.clearError();
        this.updateDisplay();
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
        this.item.dispose();
    }
}
