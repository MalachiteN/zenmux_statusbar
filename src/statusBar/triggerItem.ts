import * as vscode from 'vscode';

/**
 * 触发5h窗口按钮状态栏项
 * 点击后发送一条免费模型请求以启动5h窗口计时
 * 显示条件: zenmux_statusbar.enableTriggerButton === true
 */
export class TriggerStatusBarItem {
    private item: vscode.StatusBarItem;
    private onTriggerCallback: () => Promise<void>;
    private commandDisposable: vscode.Disposable | undefined;
    private isTriggering: boolean = false;

    constructor(onTrigger: () => Promise<void>, alignment: vscode.StatusBarAlignment = vscode.StatusBarAlignment.Right) {
        this.onTriggerCallback = onTrigger;

        // 优先级 1001，在 refresh 按钮（1000）左边
        this.item = vscode.window.createStatusBarItem(
            alignment,
            1001
        );

        this.item.text = '$(zap)';
        this.item.tooltip = '触发 5h 窗口计时（发送一条免费模型请求）';
        this.item.command = 'zenmux_statusbar.triggerWindow';

        // 注册命令
        this.commandDisposable = vscode.commands.registerCommand('zenmux_statusbar.triggerWindow', () => {
            if (this.isTriggering) {
                return;
            }
            this.executeTrigger();
        });
    }

    /**
     * 执行触发逻辑
     */
    private async executeTrigger(): Promise<void> {
        this.isTriggering = true;
        this.item.text = '$(sync~spin)';
        this.item.tooltip = '正在触发 5h 窗口...';

        try {
            await this.onTriggerCallback();
        } finally {
            this.isTriggering = false;
            this.item.text = '$(zap)';
            this.item.tooltip = '触发 5h 窗口计时（发送一条免费模型请求）';
        }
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
        if (this.commandDisposable) {
            this.commandDisposable.dispose();
        }
        this.item.dispose();
    }
}
