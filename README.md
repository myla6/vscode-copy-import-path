# Copy Import Path

右键点击文件，复制其 import 路径到剪贴板。

## 功能

- 在资源管理器中右键点击 `.ts`, `.tsx`, `.js`, `.jsx`, `.vue`, `.svelte` 文件
- 选择 "Copy Import Path"
- 导入路径会自动复制到剪贴板

## 使用方法

1. 在 VSCode 侧边栏文件资源管理器中，右键点击任意支持类型的文件
2. 点击 "Copy Import Path" 菜单项
3. 粘贴到代码中使用

## 示例

假设项目结构：
```
src/
  utils/
    helper.ts
  components/
    Button.tsx
```

右键点击 `src/utils/helper.ts`，复制的路径为：
```
utils/helper
```

## 发布说明

### 0.0.1

初始版本
