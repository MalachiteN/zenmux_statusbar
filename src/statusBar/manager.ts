import * as vscode from 'vscode';
import { ZenMuxApiClient } from '../api/client';
import { PaygBalance, SubscriptionDetail } from '../api/types';
import { RefreshStatusBarItem } from './refreshItem';
import { PaygStatusBarItem } from './paygItem';
import { PlanStatusBarItem } from './planItem';
import { TriggerStatusBarItem } from './triggerItem';

/**
 * 状态栏管理器
 * 管理状态栏项的生命周期、配置变更和自动刷新
 * 
 * 包含：刷新按钮、PAYG 余额、Plan 用量（5h 和 7d 两个独立项）
 */
export class StatusBarManager {
    private triggerItem: TriggerStatusBarItem;
    private refreshItem: RefreshStatusBarItem;
    private paygItem: PaygStatusBarItem;
    private planItem: PlanStatusBarItem;
    private apiClient: ZenMuxApiClient | undefined;
    private autoRefreshTimer: ReturnType<typeof setInterval> | null = null;
    private configChangeDisposable: vscode.Disposable | null = null;
    private statusBarAlignment: vscode.StatusBarAlignment;
    private enableManualRefresh: boolean;
    private enableTriggerButton: boolean;
    private showPaygBalance: boolean;
    private showSubscriptionUsage: boolean;

    constructor(
        apiClient: ZenMuxApiClient | undefined,
        statusBarAlignment: vscode.StatusBarAlignment = vscode.StatusBarAlignment.Right,
        enableManualRefresh: boolean = true,
        enableTriggerButton: boolean = true,
        showPaygBalance: boolean = true,
        showSubscriptionUsage: boolean = true
    ) {
        this.apiClient = apiClient;
        this.statusBarAlignment = statusBarAlignment;
        this.enableManualRefresh = enableManualRefresh;
        this.enableTriggerButton = enableTriggerButton;
        this.showPaygBalance = showPaygBalance;
        this.showSubscriptionUsage = showSubscriptionUsage;

        // 创建状态栏项，传递对齐配置
        this.triggerItem = new TriggerStatusBarItem(() => this.triggerWindow(), statusBarAlignment);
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
     * 选择免费模型：获取模型列表，筛选免费模型，让用户通过 QuickPick 选择
     */
    async selectFreeModel(): Promise<void> {
        if (!this.apiClient) {
            vscode.window.showWarningMessage('ZenMux: API 客户端未初始化，请先配置 API Key');
            return;
        }

        try {
            const models = await this.apiClient.getModelList();

            // 筛选免费模型：prompt 和 completion 的价格均为 0
            const freeModels = models.filter(model => {
                const promptPricings = model.pricings?.prompt;
                const completionPricings = model.pricings?.completion;
                const promptFree = Array.isArray(promptPricings)
                    && promptPricings.length > 0
                    && promptPricings[0].value === 0;
                const completionFree = Array.isArray(completionPricings)
                    && completionPricings.length > 0
                    && completionPricings[0].value === 0;
                return promptFree && completionFree;
            });

            if (freeModels.length === 0) {
                vscode.window.showWarningMessage('ZenMux: 未找到免费模型');
                return;
            }

            // 用 QuickPick 让用户选择
            const items = freeModels.map(m => ({
                label: m.display_name,
                description: m.id,
                modelId: m.id,
            }));

            const picked = await vscode.window.showQuickPick(items, {
                placeHolder: '选择一个免费模型用于触发 5h 窗口',
                title: 'ZenMux: 选择免费模型',
            });

            if (!picked) {
                return; // 用户取消
            }

            // 写入配置
            const config = vscode.workspace.getConfiguration('zenmux_statusbar');
            await config.update('triggerModelId', picked.modelId, vscode.ConfigurationTarget.Global);

            vscode.window.showInformationMessage(
                `ZenMux: 已选择触发模型 "${picked.label}" (${picked.modelId})`
            );
        } catch (error) {
            const message = error instanceof Error ? error.message : '未知错误';
            vscode.window.showErrorMessage(`ZenMux: 获取模型列表失败 - ${message}`);
        }
    }

    /**
     * 触发5h窗口：使用用户已选定的免费模型发送一条请求
     */
    async triggerWindow(): Promise<void> {
        if (!this.apiClient) {
            vscode.window.showWarningMessage('ZenMux: API 客户端未初始化，请先配置 API Key');
            return;
        }

        const config = vscode.workspace.getConfiguration('zenmux_statusbar');
        const subscriptionApiKey = config.get<string>('subscriptionApiKey', '');
        const triggerModelId = config.get<string>('triggerModelId', '');

        if (!subscriptionApiKey) {
            vscode.window.showWarningMessage('ZenMux: 请先配置 Subscription API Key (subscriptionApiKey)');
            return;
        }

        if (!triggerModelId) {
            // 未选择模型时，引导用户先选择
            const action = await vscode.window.showWarningMessage(
                'ZenMux: 请先选择触发模型',
                '选择模型'
            );
            if (action === '选择模型') {
                await this.selectFreeModel();
            }
            return;
        }

        try {
            await this.apiClient.sendTriggerRequest(triggerModelId, subscriptionApiKey);

            vscode.window.showInformationMessage(
                `ZenMux: 5h 窗口已触发 (模型: ${triggerModelId})`
            );

            // 触发后自动刷新状态栏数据
            await this.refreshData();
        } catch (error) {
            const message = error instanceof Error ? error.message : '未知错误';
            vscode.window.showErrorMessage(`ZenMux: 触发失败 - ${message}`);
        }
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
            'zenmux_statusbar.enableTriggerButton',
            'zenmux_statusbar.showPaygBalance',
            'zenmux_statusbar.showSubscriptionUsage',
            'zenmux_statusbar.statusBarAlignment',
            'zenmux_statusbar.autoRefreshInterval',
            'zenmux_statusbar.apiKey',
            'zenmux_statusbar.apiBaseUrl',
            'zenmux_statusbar.subscriptionApiKey',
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
        const enableTriggerButton = config.get<boolean>('enableTriggerButton', true);
        const showPaygBalance = config.get<boolean>('showPaygBalance', true);
        const showSubscriptionUsage = config.get<boolean>('showSubscriptionUsage', true);

        this.triggerItem.updateVisibility(enableTriggerButton);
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

        this.triggerItem.dispose();
        this.refreshItem.dispose();
        this.paygItem.dispose();
        this.planItem.dispose();
    }
}
