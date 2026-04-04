# Zenmux Status Bar of VS Code

Provides some status bar items for Zenmux's usage and limitation info, such as Pay As You Go balance and Subscription Plan Flows usage, and so on.

## Panels

### Pay as You Go

![image](assets/PAYG.png)

### Builder Plan

![image](assets/Plan.png)

## Flexible Settings

![image](assets/Settings.png)

All UI components could be set to visible or hidden seperately.

## Quick Start

### Download from Github Releases

Download the VSIX file from [the Latest Release](https://github.com/MalachiteN/zenmux_statusbar/releases/latest) , then install the downloaded artifact in VS Code. 

### Download Nightly Version from Github Actions

Download [the Latest Artifact](https://nightly.link/MalachiteN/zenmux_statusbar/workflows/build_and_package.yml/master/zenmux_statusbar.zip) , then install the downloaded artifact in VS Code. 

> Caution: The artifact link might expire after a period of inactivity. If the link no longer works, you should fall back to the latest release or build it yourself.

### Build Yourself

```bash
git clone https://github.com/MalachiteN/zenmux_statusbar.git && cd zenmux_statusbar
npm i
npx -y vsce package
```

Then install the built artifact in VS Code. For example, `code --install-extension zenmux_statusbar-*.vsix`.