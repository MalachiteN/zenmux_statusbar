import * as vscode from 'vscode';
import { PaygBalance } from '../api/types';
import { PaygBalanceModel } from '../models/paygBalance';

/**
 * PAYG 余额状态栏项
 * 格式: PAYG: $[余额] (4位小数)
 * 显示条件: zenmux.showPaygBalance === true
 */
export class PaygStatusBarItem {
    private item: vscode.StatusBarItem;
    private model: PaygBalanceModel;

    constructor(alignment: vscode.StatusBarAlignment = vscode.StatusBarAlignment.Right) {
        // 创建状态栏项，使用配置的对齐方式
        // 优先级 999，与 refreshItem(1000) 和 planItem(998) 连续，确保三个按钮连在一起
        this.item = vscode.window.createStatusBarItem(
            alignment,
            999
        );
        
        this.model = new PaygBalanceModel();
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
            const lines = ['ZenMux PAYG Balance', '', 'No Data'];
            if (this.model.hasError()) {
                lines.push('');
                lines.push(`Err: ${this.model.getError()}`);
            }
            return lines.join('\n');
        }

        const tooltipLines: string[] = [
            'ZenMux PAYG Balance',
            '',
            `Total Credits: ${this.model.getData()!.totalCredits.toFixed(4)}`,
            `Top-Up: ${this.model.getData()!.topUpCredits.toFixed(4)}`,
            `Bonus: ${this.model.getData()!.bonusCredits.toFixed(4)}`,
        ];

        if (this.model.hasError()) {
            tooltipLines.push('');
            tooltipLines.push(`Err: ${this.model.getError()}`);
        }

        return tooltipLines.join('\n');
    }

    /**
     * 更新 PAYG 数据
     */
    updateData(data: PaygBalance): void {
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
