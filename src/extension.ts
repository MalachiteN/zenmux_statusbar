import * as vscode from 'vscode';
import { ZenMuxApiClient } from './api/client';
import { StatusBarManager } from './statusBar/manager';

let apiClient: ZenMuxApiClient | undefined;
let statusBarManager: StatusBarManager | undefined;
let autoRefreshTimer: ReturnType<typeof setInterval> | undefined;

/**
 * 读取插件配置
 */
function getConfiguration(): {
	apiKey: string;
	apiBaseUrl: string;
	autoRefreshInterval: number;
	statusBarAlignment: vscode.StatusBarAlignment;
	enableManualRefresh: boolean;
	enableTriggerButton: boolean;
	showPaygBalance: boolean;
	showSubscriptionUsage: boolean;
} {
	const config = vscode.workspace.getConfiguration('zenmux_statusbar');

	const alignment = config.get<string>('statusBarAlignment', 'right');
	const statusBarAlignment = alignment === 'left'
		? vscode.StatusBarAlignment.Left
		: vscode.StatusBarAlignment.Right;

	return {
		apiKey: config.get<string>('apiKey', ''),
		apiBaseUrl: config.get<string>('apiBaseUrl', 'https://zenmux.ai'),
		autoRefreshInterval: config.get<number>('autoRefreshInterval', 60),
		statusBarAlignment,
		enableManualRefresh: config.get<boolean>('enableManualRefresh', true),
		enableTriggerButton: config.get<boolean>('enableTriggerButton', true),
		showPaygBalance: config.get<boolean>('showPaygBalance', true),
		showSubscriptionUsage: config.get<boolean>('showSubscriptionUsage', true),
	};
}

/**
 * 启动自动刷新定时器
 */
function startAutoRefresh(intervalSeconds: number): void {
	// 先清除现有定时器
	stopAutoRefresh();

	if (intervalSeconds <= 0) {
		return;
	}

	// 将秒转换为毫秒
	const intervalMs = intervalSeconds * 1000;

	autoRefreshTimer = setInterval(async () => {
		if (statusBarManager) {
			await statusBarManager.refreshData();
		}
	}, intervalMs);
}

/**
 * 停止自动刷新定时器
 */
function stopAutoRefresh(): void {
	if (autoRefreshTimer) {
		clearInterval(autoRefreshTimer);
		autoRefreshTimer = undefined;
	}
}

/**
 * 初始化插件
 */
async function initializeExtension(context: vscode.ExtensionContext): Promise<void> {
	const config = getConfiguration();

	// 如果 API Key 为空，静默处理（不创建客户端，不发起请求）
	if (!config.apiKey) {
		// 创建状态栏管理器但不传入 API 客户端，显示"--"状态
		statusBarManager = new StatusBarManager(
			undefined,
			config.statusBarAlignment,
			config.enableManualRefresh,
			config.enableTriggerButton,
			config.showPaygBalance,
			config.showSubscriptionUsage
		);
		statusBarManager.initialize();
		return;
	}

	// 创建 API 客户端
	apiClient = new ZenMuxApiClient(config.apiBaseUrl, config.apiKey);

	// 创建状态栏管理器
	statusBarManager = new StatusBarManager(
		apiClient,
		config.statusBarAlignment,
		config.enableManualRefresh,
		config.enableTriggerButton,
		config.showPaygBalance,
		config.showSubscriptionUsage
	);

	// 初始化状态栏项
	statusBarManager.initialize();

	// 插件激活时立即刷新数据
	await statusBarManager.refreshData();

	// 启动自动刷新
	startAutoRefresh(config.autoRefreshInterval);
}

/**
 * 插件激活入口
 */
export function activate(context: vscode.ExtensionContext): void {
	// 初始化扩展
	void initializeExtension(context);

	// 监听配置变化
	const configChangeDisposable = vscode.workspace.onDidChangeConfiguration(
		async (event: vscode.ConfigurationChangeEvent) => {
			if (!event.affectsConfiguration('zenmux_statusbar')) {
				return;
			}

			const oldConfig = getConfiguration();

			// 重新读取配置
			const newConfig = getConfiguration();

			// 清理现有资源
			if (statusBarManager) {
				statusBarManager.dispose();
				statusBarManager = undefined;
			}
			apiClient = undefined;
			stopAutoRefresh();

			// 重新初始化
			await initializeExtension(context);
		}
	);

	// 注册打开 PAYG 页面命令
	const openPaygPageDisposable = vscode.commands.registerCommand(
		'zenmux_statusbar.openPaygPage',
		() => {
			vscode.env.openExternal(vscode.Uri.parse('https://zenmux.ai/platform/pay-as-you-go'));
		}
	);

	// 注册打开 Subscription 页面命令
	const openSubscriptionPageDisposable = vscode.commands.registerCommand(
		'zenmux_statusbar.openSubscriptionPage',
		() => {
			vscode.env.openExternal(vscode.Uri.parse('https://zenmux.ai/platform/subscription'));
		}
	);

	// 注册选择免费模型命令
	const selectFreeModelDisposable = vscode.commands.registerCommand(
		'zenmux_statusbar.selectFreeModel',
		async () => {
			if (statusBarManager) {
				await statusBarManager.selectFreeModel();
			}
		}
	);

	context.subscriptions.push(
		configChangeDisposable,
		openPaygPageDisposable,
		openSubscriptionPageDisposable,
		selectFreeModelDisposable
	);
}

/**
 * 插件停用入口
 */
export function deactivate(): void {
	// 停止自动刷新定时器
	stopAutoRefresh();

	// 释放状态栏资源
	if (statusBarManager) {
		statusBarManager.dispose();
		statusBarManager = undefined;
	}

	apiClient = undefined;
}
