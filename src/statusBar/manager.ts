import * as vscode from 'vscode';
import { ZenMuxApiClient } from '../api/client';
import { PaygBalance, SubscriptionDetail } from '../api/types';
import { RefreshStatusBarItem } from './refreshItem';
import { PaygStatusBarItem } from './paygItem';
import { PlanStatusBarItem } from './planItem';

/**
 * 状态栏管理器
 * 管理状态栏项的生命周期、配置变更和自动刷新
 * 
 * 包含：刷新按钮、PAYG 余额、Plan 用量（5h 和 7d 两个独立项）
 */
export class StatusBarManager {
    private refreshItem: RefreshStatusBarItem;
    private paygItem: PaygStatusBarItem;
    private planItem: PlanStatusBarItem;
    private apiClient: ZenMuxApiClient | undefined;
    private autoRefreshTimer: ReturnType<typeof setInterval> | null = null;
    private configChangeDisposable: vscode.Disposable | null = null;
    private statusBarAlignment: vscode.StatusBarAlignment;
    private enableManualRefresh: boolean;
    private showPaygBalance: boolean;
    private showSubscriptionUsage: boolean;

    constructor(
        apiClient: ZenMuxApiClient | undefined,
        statusBarAlignment: vscode.StatusBarAlignment = vscode.StatusBarAlignment.Right,
        enableManualRefresh: boolean = true,
        showPaygBalance: boolean = true,
        showSubscriptionUsage: boolean = true
    ) {
        this.apiClient = apiClient;
        this.statusBarAlignment = statusBarAlignment;
        this.enableManualRefresh = enableManualRefresh;
        this.showPaygBalance = showPaygBalance;
        this.showSubscriptionUsage = showSubscriptionUsage;

        // 创建状态栏项，传递对齐配置
        this.refreshItem = new RefreshStatusBarItem(() => this.refreshData(), statusBarAlignment);
        this.paygItem = new PaygStatusBarItem(statusBarAlignment);
        this.planItem = new PlanStatusBarItem(statusBarAlignment);
    }

    /**
     * 初始化状态栏管理器
     */
    initialize(): void {
        // 初始化显示状态
        this.updateVisibilityFromConfig();

        // 监听配置变更
        this.configChangeDisposable = vscode.workspace.onDidChangeConfiguration(
            (e) => this.handleConfigChange(e)
        );

        // 启动自动刷新
        this.startAutoRefresh();
    }

    /**
     * 刷新所有数据
     */
    async refreshData(): Promise<void> {
        const config = vscode.workspace.getConfiguration('zenmux_statusbar');
        const apiKey = config.get<string>('apiKey', '');

        // 未配置 API Key 时静默处理
        if (!apiKey) {
            return;
        }

        // 并行获取 PAYG 和订阅数据
        await Promise.all([
            this.refreshPaygData(),
            this.refreshSubscriptionData()
        ]);
    }

    /**
     * 刷新 PAYG 数据
     */
    private async refreshPaygData(): Promise<void> {
        if (!this.apiClient) {
            return;
        }
        try {
            const data = await this.apiClient.getPaygBalance();
            this.paygItem.updateData(data);
        } catch (error) {
            const message = error instanceof Error ? error.message : '未知错误';
            this.paygItem.setError(message);
        }
    }

    /**
     * 刷新订阅数据
     */
    private async refreshSubscriptionData(): Promise<void> {
        if (!this.apiClient) {
            return;
        }
        try {
            const data = await this.apiClient.getSubscriptionDetail();
            this.planItem.updateData(data);
        } catch (error) {
            const message = error instanceof Error ? error.message : '未知错误';
            this.planItem.setError(message);
        }
    }

    /**
     * 处理配置变更
     */
    private handleConfigChange(event: vscode.ConfigurationChangeEvent): void {
        const affectedKeys = [
            'zenmux_statusbar.enableManualRefresh',
            'zenmux_statusbar.showPaygBalance',
            'zenmux_statusbar.showSubscriptionUsage',
            'zenmux_statusbar.statusBarAlignment',
            'zenmux_statusbar.autoRefreshInterval',
            'zenmux_statusbar.apiKey',
            'zenmux_statusbar.apiBaseUrl',
            'zenmux_statusbar.paygDecimals',
            'zenmux_statusbar.planDecimals'
        ];

        const isAffected = affectedKeys.some(key => event.affectsConfiguration(key));
        
        if (!isAffected) {
            return;
        }

        // 更新显示状态
        this.updateVisibilityFromConfig();

        // 如果小数位数配置变更，重新渲染数据
        if (event.affectsConfiguration('zenmux_statusbar.paygDecimals') ||
            event.affectsConfiguration('zenmux_statusbar.planDecimals')) {
            this.refreshData();
        }

        // 如果自动刷新间隔或 API 配置变更，重启定时器
        if (event.affectsConfiguration('zenmux_statusbar.autoRefreshInterval') ||
            event.affectsConfiguration('zenmux_statusbar.apiKey') ||
            event.affectsConfiguration('zenmux_statusbar.apiBaseUrl')) {
            this.startAutoRefresh();
        }

        // 如果 API 配置变更，立即刷新数据
        if (event.affectsConfiguration('zenmux_statusbar.apiKey') ||
            event.affectsConfiguration('zenmux_statusbar.apiBaseUrl')) {
            this.refreshData();
        }
    }

    /**
     * 根据当前配置更新各状态栏项的显示状态
     */
    private updateVisibilityFromConfig(): void {
        const config = vscode.workspace.getConfiguration('zenmux_statusbar');

        const enableManualRefresh = config.get<boolean>('enableManualRefresh', true);
        const showPaygBalance = config.get<boolean>('showPaygBalance', true);
        const showSubscriptionUsage = config.get<boolean>('showSubscriptionUsage', true);

        this.refreshItem.updateVisibility(enableManualRefresh);
        this.paygItem.updateVisibility(showPaygBalance);
        this.planItem.updateVisibility(showSubscriptionUsage);
    }

    /**
     * 启动自动刷新定时器
     */
    private startAutoRefresh(): void {
        // 清除现有定时器
        this.stopAutoRefresh();

        const config = vscode.workspace.getConfiguration('zenmux_statusbar');
        const interval = config.get<number>('autoRefreshInterval', 60);
        const apiKey = config.get<string>('apiKey', '');

        // 间隔 <= 0 或没有 API Key 时不启动自动刷新
        if (interval <= 0 || !apiKey) {
            return;
        }

        // 启动新定时器
        this.autoRefreshTimer = setInterval(() => {
            this.refreshData();
        }, interval * 1000);
    }

    /**
     * 停止自动刷新定时器
     */
    private stopAutoRefresh(): void {
        if (this.autoRefreshTimer) {
            clearInterval(this.autoRefreshTimer);
            this.autoRefreshTimer = null;
        }
    }

    /**
     * 销毁所有状态栏项和定时器
     */
    dispose(): void {
        this.stopAutoRefresh();
        
        if (this.configChangeDisposable) {
            this.configChangeDisposable.dispose();
            this.configChangeDisposable = null;
        }

        this.refreshItem.dispose();
        this.paygItem.dispose();
        this.planItem.dispose();
    }
}
