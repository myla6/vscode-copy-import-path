# VSCode 插件开发指南

> 本文档总结了 VSCode 插件开发的核心概念和流程，方便后续查阅和巩固。

---

## 一、插件的本质

VSCode 插件 = **package.json（配置声明）+ 代码文件（功能实现）**

类比理解：
- 浏览器扩展需要 `manifest.json`
- VSCode 插件需要 `package.json` 来描述"我是谁、我能做什么"

---

## 二、开发一个插件的步骤

### 第1步：配置 package.json（声明能力）

```json
{
  "name": "你的插件名",
  "version": "0.0.1",
  "engines": {
    "vscode": "^1.80.0"
  },
  "activationEvents": [
    "onCommand:xxx"  // 什么时候激活插件
  ],
  "main": "./out/extension.js",
  "contributes": {
    "commands": [
      {
        "command": "插件ID.命令名",
        "title": "显示在命令面板的名称"
      }
    ],
    "menus": {
      "explorer/context": [
        {
          "command": "插件ID.命令名",
          "when": "resourceExtname == .js",
          "group": "navigation"
        }
      ]
    },
    "keybindings": [...],
    "configuration": {...}
  }
}
```

**核心要点**：VSCode 是声明式的，先在 package.json 里"声明"功能，代码里才能"实现"。

---

### 第2步：编写代码（src/extension.ts）

```typescript
import * as vscode from 'vscode';

// 插件被激活时执行（由 activationEvents 触发）
export function activate(context: vscode.ExtensionContext) {
  // 注册命令
  const disposable = vscode.commands.registerCommand('插件ID.命令名', () => {
    // 命令逻辑
    vscode.window.showInformationMessage('Hello!');
  });

  // 注册到 subscriptions，确保插件停用自动清理
  context.subscriptions.push(disposable);
}

// 插件被停用时执行
export function deactivate() {}
```

---

### 第3步：调试（F5）

1. 按 `F5` 启动调试
2. 会打开一个新的 VSCode 窗口（**Extension Development Host**）
3. 在新窗口中测试插件功能
4. 原窗口的"调试控制台"查看日志

---

### 第4步：打包发布（可选）

```bash
# 安装打包工具
npm install -g @vscode/vsce

# 打包成 .vsix 文件
vsce package

# 发布到市场（需要 token）
vsce publish
```

---

## 三、核心架构图解

```
┌─────────────────────────────────────────┐
│           VSCode 主进程                  │
│  ┌─────────────────────────────────┐    │
│  │     Extension Host（插件进程）    │    │
│  │                                 │    │
│  │   ┌─────────────────────┐       │    │
│  │   │   你的插件代码        │       │    │
│  │   │   - activate()      │       │    │
│  │   │   - registerCommand │       │    │
│  │   └─────────────────────┘       │    │
│  │                                 │    │
│  │   通过 vscode API 与主进程通信    │    │
│  └─────────────────────────────────┘    │
└─────────────────────────────────────────┘
```

**Extension Host** 是沙盒环境，插件在里面运行，通过 API 调用 VSCode 功能。

---

## 四、常用功能速查表

| 功能 | package.json 配置 | 代码 API |
|-----|------------------|----------|
| 命令面板命令 | `contributes.commands` | `vscode.commands.registerCommand` |
| 右键菜单 | `contributes.menus` | 绑定到对应命令 |
| 资源管理器右键 | `contributes.menus.explorer/context` | 同上 |
| 编辑器右键 | `contributes.menus.editor/context` | 同上 |
| 快捷键 | `contributes.keybindings` | 绑定到对应命令 |
| 状态栏 | 无 | `vscode.window.createStatusBarItem` |
| 侧边栏面板 | `contributes.views` | `vscode.window.registerTreeDataProvider` |
| 文件监听 | 无 | `vscode.workspace.onDidSaveTextDocument` |
| 剪贴板 | 无 | `vscode.env.clipboard.writeText` |
| 消息提示 | 无 | `vscode.window.showInformationMessage` |

---

## 五、开发检查清单

### package.json
- [ ] `name` - 插件唯一标识（小写，无空格）
- [ ] `version` - 版本号
- [ ] `engines.vscode` - 最低支持的 VSCode 版本
- [ ] `activationEvents` - 触发激活的时机
- [ ] `main` - 入口文件路径
- [ ] `contributes.commands` - 声明所有命令
- [ ] `contributes.menus` - 声明菜单位置（如有）

### 代码实现
- [ ] `activate()` 函数正确导出
- [ ] 使用 `registerCommand` 注册命令
- [ ] 命令 ID 与 package.json 一致
- [ ] 将资源添加到 `context.subscriptions`
- [ ] `deactivate()` 清理资源（可选）

### 调试测试
- [ ] F5 能正常启动 Extension Development Host
- [ ] 命令在命令面板中出现
- [ ] 右键菜单正常显示（如有）
- [ ] 功能逻辑正确
- [ ] 无报错信息

---

## 六、关键概念解释

### activationEvents（激活时机）

```json
{
  "activationEvents": [
    "onCommand:myExtension.hello",      // 执行命令时激活
    "onLanguage:typescript",             // 打开 TS 文件时激活
    "workspaceContains:**/package.json", // 工作区包含某文件时激活
    "onStartupFinished"                  // VSCode 启动后激活
  ]
}
```

### contributes.menus（菜单位置）

| 位置标识 | 说明 |
|---------|------|
| `commandPalette` | 命令面板（Ctrl+Shift+P）|
| `explorer/context` | 资源管理器右键 |
| `editor/context` | 编辑器右键 |
| `editor/title` | 编辑器标题栏 |
| `scm/title` | 源代码管理标题栏 |

### when 条件（显示条件）

```json
{
  "when": "resourceExtname == .ts"     // 只在 TS 文件显示
  "when": "editorHasSelection"          // 有选中文本时显示
  "when": "editorLangId == typescript"  // 编辑器语言为 TS
}
```

---

## 七、参考资料

- [VSCode Extension API 文档](https://code.visualstudio.com/api)
- [Extension Guides](https://code.visualstudio.com/api/extension-guides/overview)
- [VSCode 插件示例仓库](https://github.com/microsoft/vscode-extension-samples)
