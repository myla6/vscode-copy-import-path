import * as vscode from 'vscode';
import * as path from 'path';

/**
 * activate 函数：插件被激活时执行
 * 什么时候激活？package.json 里配置的 activationEvents 决定
 * 我们这个插件是在执行 "vscode-copy-import-path.copyImportPath" 命令时激活
 */
export function activate(context: vscode.ExtensionContext) {
	// 注册一个命令
	// 第一个参数 'vscode-copy-import-path.copyImportPath' 是命令的唯一标识，必须和 package.json 里定义的 command 一致
	// 第二个参数是命令被执行时的回调函数
	// uri 参数：用户右键点击的文件的路径对象，VSCode 会自动传进来
	const disposable = vscode.commands.registerCommand('vscode-copy-import-path.copyImportPath', async (uri: vscode.Uri) => {
		// ========== 第1步：安全检查 ==========
		// 如果 uri 不存在（理论上不会发生），直接返回
		if (!uri) {
			return;
		}

		// ========== 第2步：获取工作区文件夹 ==========
		// 用户可能同时打开了多个项目（workspace）
		// 这行代码是找出当前右键点击的文件属于哪个项目
		const workspaceFolder = vscode.workspace.getWorkspaceFolder(uri);
		if (!workspaceFolder) {
			// 如果文件不在任何工作区里（比如单独打开的文件），就不处理
			return;
		}

		// ========== 第3步：计算导入路径 ==========
		// 这个函数会读取 tsconfig.json 里的 paths 配置
		// 把文件的绝对路径转换成 import 时用的路径（比如 @/utils/helper）
		const importPath = await resolveImportPath(uri, workspaceFolder);

		// ========== 第4步：复制到剪贴板 ==========
		// vscode.env.clipboard 是 VSCode 提供的剪贴板 API
		await vscode.env.clipboard.writeText(importPath);

		// ========== 第5步：给用户反馈 ==========
		// 右下角弹出一个提示框，告诉用户复制了什么
		vscode.window.showInformationMessage(`Copied: ${importPath}`);
	});

	// 把命令注册添加到 context.subscriptions
	// 这样当插件被禁用时，VSCode 会自动清理这些资源，避免内存泄漏
	context.subscriptions.push(disposable);
}

/**
 * resolveImportPath 函数：把文件的绝对路径转换成 import 路径
 *
 * 举个例子：
 * 假设你的项目结构是：
 *   /my-project/
 *     tsconfig.json (配置了 "@/*": ["src/*"])
 *     src/
 *       utils/
 *         helper.ts
 *
 * 当用户右键点击 helper.ts 时：
 *   - fileUri.fsPath = "/my-project/src/utils/helper.ts"
 *   - workspaceFolder.uri.fsPath = "/my-project"
 *
 * 这个函数应该返回："@/utils/helper"
 */
async function resolveImportPath(
	fileUri: vscode.Uri,           // 用户点击的文件的完整路径
	workspaceFolder: vscode.WorkspaceFolder  // 文件所属的项目文件夹
): Promise<string> {
	// ========== 第1步：获取基础路径 ==========
	// workspaceRoot: /my-project
	const workspaceRoot = workspaceFolder.uri.fsPath;
	// filePath: /my-project/src/utils/helper.ts
	const filePath = fileUri.fsPath;

	// ========== 第2步：计算相对路径 ==========
	// path.relative 计算从 workspaceRoot 到 filePath 的相对路径
	// 结果：src/utils/helper.ts
	const relativePath = path.relative(workspaceRoot, filePath);

	// ========== 第3步：去掉文件扩展名 ==========
	// .replace(/\.[^.]+$/, '') 是一个正则表达式
	// 作用：把 "helper.ts" 变成 "helper"
	// 因为 import 的时候不需要写 .ts 后缀
	let importPath = relativePath.replace(/\.[^.]+$/, '');

	// ========== 第4步：读取 tsconfig.json 的路径别名配置 ==========
	// 构造 tsconfig.json 的完整路径：/my-project/tsconfig.json
	const tsconfigUri = vscode.Uri.joinPath(workspaceFolder.uri, 'tsconfig.json');

	try {
		// 读取 tsconfig.json 文件内容
		// readFile 返回的是 Uint8Array（二进制），需要用 Buffer 转成字符串
		const tsconfigContent = await vscode.workspace.fs.readFile(tsconfigUri);
		const tsconfig = JSON.parse(Buffer.from(tsconfigContent).toString());

		// 获取 paths 配置
		// tsconfig.json 里可能是这样写的：
		// {
		//   "compilerOptions": {
		//     "paths": {
		//       "@/*": ["src/*"],
		//       "~/*": ["src/*"]
		//     }
		//   }
		// }
		const paths = tsconfig.compilerOptions?.paths;

		if (paths) {
			// 遍历所有路径别名
			// Object.entries 把 { "@/*": ["src/*"] } 变成 [["@/*", ["src/*"]], ...]
			for (const [alias, mappings] of Object.entries(paths as Record<string, string[]>)) {
				// alias: "@/*"，我们去掉末尾的 "/*"，得到 "@"
				const aliasPrefix = alias.replace(/\/\*$/, '');

				// mappings: ["src/*"]，同样去掉末尾的 "/*"，得到 "src"
				const mappingPrefix = (mappings as string[])[0]?.replace(/\/\*$/, '');

				// 检查当前文件路径是否匹配这个别名
				// 比如 importPath 是 "src/utils/helper"
				// mappingPrefix 是 "src"
				// 那么我们就应该用这个别名
				if (mappingPrefix && importPath.startsWith(mappingPrefix + path.sep)) {
					// 把 "src/utils/helper" 替换成 "@/utils/helper"
					// 同时把 Windows 的反斜杠 \ 换成正斜杠 /
					importPath = importPath.replace(mappingPrefix, aliasPrefix).replace(/\\/g, '/');
					break; // 找到第一个匹配的别名就停止
				}
			}
		}
	} catch {
		// 如果 tsconfig.json 不存在或者格式不对，就不处理
		// 直接使用前面算出来的相对路径
	}

	// ========== 第5步：返回最终结果 ==========
	// 再次确保路径使用正斜杠（Windows 上 path.relative 可能返回反斜杠）
	return importPath.replace(/\\/g, '/');
}

/**
 * deactivate 函数：插件被停用时执行
 * 一般不需要做什么，有资源需要清理的话在这里处理
 */
export function deactivate() {}
