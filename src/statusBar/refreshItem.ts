import * as vscode from 'vscode';

/**
 * 刷新按钮状态栏项
 * 显示条件: zenmux_statusbar.enableManualRefresh === true
 */
export class RefreshStatusBarItem {
    private item: vscode.StatusBarItem;
    private onRefreshCallback: () => void;
    private commandDisposable: vscode.Disposable | undefined;

    constructor(onRefresh: () => void, alignment: vscode.StatusBarAlignment = vscode.StatusBarAlignment.Right) {
        this.onRefreshCallback = onRefresh;
        
        // 创建状态栏项，使用配置的对齐方式
        // 优先级设为 1000，远离常见范围，确保与其他 zenmux_statusbar 项连在一起
        this.item = vscode.window.createStatusBarItem(
            alignment,
            1000
        );
        
        this.item.text = '$(sync)';
        this.item.tooltip = '刷新 zenmux_statusbar 数据';
        this.item.command = 'zenmux_statusbar.refresh';
        
        // 注册命令
        this.commandDisposable = vscode.commands.registerCommand('zenmux_statusbar.refresh', () => {
            this.onRefreshCallback();
        });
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
        // 清理命令注册
        if (this.commandDisposable) {
            this.commandDisposable.dispose();
        }
        this.item.dispose();
    }
}
