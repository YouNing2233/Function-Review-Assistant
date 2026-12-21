# 从零拿到可安装的 HAP —— 详细路径

按顺序做。每一步都给出「入口路径」「操作」「成功标志」。

---

## 第 0 步：准备（必做，否则签名失败）

| 项目 | 要求 |
|---|---|
| 华为开发者账号 | 已注册 + **已实名认证**（未实名无法自动签名） |
| 系统时间 | 必须与北京时间一致（差几分钟就签名失败） |
| 磁盘 | C 盘至少 20 GB 空闲（IDE 约 3 GB + SDK 约 8 GB） |
| 内存 | 建议 16 GB |
| 手表 | WATCH GT 7，已通过「华为运动健康」与手机配对 |

注册账号：https://developer.huawei.com → 右上角「注册」→ 完成实名认证。

---

## 第 1 步：下载 DevEco Studio

**网址**：https://developer.huawei.com/consumer/cn/download/deveco-studio

- 登录后下载 Windows 64-bit 版本（约 2.8 GB）
- 选 **Release 稳定版**（如 6.1.x 或更新的 26.x 均可打开本工程）
- 下载包是 zip，解压后得到 `deveco-studio-xxxx.exe`

---

## 第 2 步：安装 DevEco Studio

1. 双击 `deveco-studio-xxxx.exe`
2. 安装路径：建议 `D:\DevEcoStudio`（**不要有中文和空格**）
3. 勾选「创建桌面快捷方式」
4. 一路 Next → Install → Finish
5. 首次启动弹窗 `Import DevEco Studio Settings` → 选 **Do not import settings** → OK
6. 提示下载 SDK 时**全部同意**，等待完成
   - SDK 默认路径：`C:\Users\<你的用户名>\AppData\Local\Huawei\Sdk`
   - 已内置 HarmonyOS SDK，无需单独配置

**成功标志**：能进入 DevEco Studio 欢迎页，右下角 SDK 管理器显示 HarmonyOS SDK 已安装。

---

## 第 3 步：登录华为账号

- 右上角头像 / 左下角 **Sign In** → 用已实名的华为账号登录
- 若提示更新 SDK / 插件，全部同意

**成功标志**：头像显示账号昵称。

---

## 第 4 步：打开工程

1. 菜单 **File → Open...**
2. 选择目录：
   ```
   C:\Users\lingxii\WorkBuddy\2026-12-14-20-36-28\FunctionStudy
   ```
3. 等待工程同步（首次 1–3 分钟，底部进度条走完）
4. 若提示 `build-profile.json5` 配置问题，先忽略，下一步签名会处理

**成功标志**：左侧 Project 树能看到 `entry / src / main / js / MainAbility / pages`。

---

## 第 5 步：先用预览器验证（不需要签名，不需要手表）

1. 打开 `entry/src/main/js/MainAbility/pages/index/index.hml`
2. 点击右上角预览器图标（或菜单 **View → Tool Windows → Previewer**）
3. 预览器里点键盘、点「识别」、点「单调性推导」，确认能跳转到过程页

**成功标志**：页面能跳转、文字显示正常。
**注意**：预览器里键盘输入焦点可能与真机略有差异，以真机为准。

---

## 第 6 步：注册手表 UDID（真机必需）

Lite Wearable 不能 USB 直连，UDID 要通过手机上的「应用调测助手」获取：

1. 手机应用市场安装 **「应用调测助手」**（DevEco Assistant）
2. 打开「华为运动健康」→ 设备 → 确认 GT 7 已连接
3. 打开「应用调测助手」→ 连接设备（会唤起运动健康配对）
4. 在「应用调测助手」里复制手表的 **UDID**

> 如果走自动签名且已在 AGC 注册设备，这一步可放到第 7 步之后由 IDE 引导完成。

---

## 第 7 步：自动签名（最省事，推荐）

**入口**：菜单 **File → Project Structure... → Project → Signing Configs**

操作：
1. 勾选 **Automatically generate signature**
2. 如果是 HarmonyOS 工程，同时勾选 **Support HarmonyOS**
3. 未登录会先点 **Sign In**
4. 点 **OK / Apply**

IDE 会自动生成：`.p12` 密钥、`.csr` 请求、`.cer` 证书、`.p7b` Profile。

**签名信息在哪看**：
- DevEco 26.0.1 之前：工程根 `build-profile.json5` 的 `signingConfigs` 字段
- 26.0.1 及之后：工程根 `.sign/sign-config.json5`

**成功标志**：Signing Configs 界面显示证书有效期、包名 `com.example.funcstudy`。

> 若自动签名报错「设备未注册」，去 AGC（https://developer.huawei.com/consumer/cn/agc）→ 用户与访问 → 设备管理 → 添加设备，填入第 6 步的 UDID，回来重新勾选自动签名。

---

## 第 8 步：构建 HAP

**方式 A（菜单）**：
```
Build → Build Module(s) → entry
```
或 **Build → Make Module 'entry'**

**方式 B（一键脚本，推荐）**：
在工程根目录双击 `build_hap.bat`，它会自动定位 hvigor、检查签名、构建并报告产物路径。

**方式 C（命令行，工程根目录）**：
```
hvigorw.bat assembleHap --mode module -p product=default -p buildMode=debug --no-daemon
```
> 若工程根目录没有 `hvigorw.bat`：用 DevEco Studio 打开工程并点一次右上角 **Sync Now**，IDE 会自动生成 hvigorw / hvigorw.bat / hvigor-wrapper.js 等 wrapper 文件。

**HAP 产物路径**（记这个）：
```
FunctionStudy/entry/build/default/outputs/default/entry-default-signed.hap
```

**成功标志**：该文件存在，大小约几十 KB，文件名带 `-signed`。

> 若产物是 `entry-default-unsigned.hap`，说明第 7 步签名没成功，回去重做。

---

## 第 9 步：安装到 GT 7

1. **USB 连接手机与电脑**，手机选「传输文件」
2. 把第 8 步的 HAP 拷到手机内部存储：
   ```
   内部存储/haps/entry-default-signed.hap
   ```
   （无 `haps` 目录就新建一个）
3. 手机打开 **「应用调测助手」→ 应用管理**
4. 选择该 HAP → 安装
5. 安装成功后，手表应用列表出现「**函数计算器**」图标，点击运行

**成功标志**：手表上能打开应用，看到计算器页面。

---

## 常见报错速查

| 报错 | 原因 | 处理 |
|---|---|---|
| 签名失败 | 系统时间不准 | 校准到北京时间 |
| 安装错误 40 | config.json 字段问题 | 检查 bundleName、label 长度 ≤ 22 字符、图标尺寸 |
| 安装错误 31 | 签名校验失败 | 确认 UDID 在 Profile 里，证书未过期 |
| 安装错误 10 | 手表内存不足 | 重启手表再装 |
| 调测助手看不到手表 | 蓝牙未连接 | 运动健康里重新配对 |

---

## Lite Wearable 代码编写要点（踩坑记录，务必遵守）

这些是导致"预览器黑屏""点识别没反应/崩溃"的真实原因，已修复，重建时不要改回去：

1. **路由 API**：Lite Wearable 用 `@system.router` + `uri:`（不是 `@ohos.router` + `url:`）。
2. **禁用正则**：Lite 运行时不支持 RegExp。用 `replaceAll` 或 `split/join` 替代 `replace(/.../g, ...)`。
3. **tid 只能用于对象数组**：对字符串数组（如键盘按键 `for="{{ch in row}}"`）不要写 `tid="ch"`，否则渲染异常。
4. **CSS 用 Lite 支持的子集**：`font-family` 只支持 `HYQiHei-65S`；不支持多类组合选择器；`border`/`font-weight`/`line-height`/`min-height`/`overflow-y` 会告警（幽灵按钮需补背景色，否则不可见）。
5. **容器尺寸**：根节点用 `width:100%;height:100%`（官方模板写法），固定 466px 在预览器里会被裁剪。
6. **嵌套 for 谨慎**：键盘用三个单层循环，避免 `for` 嵌套 `for`（预览器渲染不稳定）。

> 当前工作区源码已包含上述全部修复；`函数计算器-signed.hap`（工作区根目录，与 Downloads 的 FunctionStudy-signed.hap 内容一致）是修复后构建的有效包。

## 已验证的构建记录（本次成功）

本机已用 DevEco Studio 自带 hvigor 成功构建并通过签名，配置要点如下（重建时如遇报错对照）：

| 项 | 正确值 |
|---|---|
| DevEco 位置 | `E:\Huawei\DevEco Studio`（版本 26.0.0.821） |
| hvigorw | `E:\Huawei\DevEco Studio\tools\hvigor\bin\hvigorw.bat` |
| 环境变量 | `DEVECO_SDK_HOME=E:\Huawei\DevEco Studio\sdk`，`NODE_HOME` 指向 node 目录 |
| `hvigor/hvigor-config.json5` | `modelVersion: 5.0.0`，`dependencies: {}` |
| 工程根 `oh-package.json5` / `entry/oh-package.json5` | 都要有 `modelVersion: 5.0.0` |
| 工程根 `hvigorfile.ts` | `legacyAppTasks`（FA 模型工程级） |
| `entry/hvigorfile.ts` | `legacyHapTasks`（FA 模型模块级，非 hapTasks） |
| `entry/build-profile.json5` | `apiType: faMode` + `targets` |
| 字符串资源 | 必须在 `resources/base/element/string.json`，不是 `i18n/` |
| CSS 限制 | `font-family` 只支持 `HYQiHei-65S`；不支持多类组合选择器；`border`/`line-height` 等仅警告不阻断 |

## 故障排查：装上后应用列表不显示

### 使用第三方安装工具（如「腕连手表助手」）时的首要检查

本 HAP 用**开发者自己的 AGC 证书 + 手表 UDID** 签名，设计上匹配华为官方「应用调测助手」的校验链。第三方工具"提示成功"不等于系统真正安装，常见两种原因：

- 工具只把文件推送到手表，未触发系统安装注册 → 无桌面图标；
- 工具用自己的密钥重新签名 → 与 AGC 证书不匹配，手表静默拒绝。

验证：在第三方工具的「已安装应用」列表里查是否存在"函数计算器"。没有即未真正装上。

**关键事实**：官方「应用调测助手」不限定华为手机，任意安卓手机均可。安装「华为应用商店」→ 从中装「华为运动健康」+「应用调测助手」→ 运动健康配对手表 → 走官方通道安装本 HAP。无需修好原华为手机。

第三方工具有「软件内直接安装」和「调测助手安装」两种方式时，优先选后者。

### 官方通道下的排查顺序

**1. 通过「应用调测助手」安装的调试应用，可能不在手表主应用抽屉显示。**
这是 GT 系列调试安装的常见现象。确认方式：打开手机「应用调测助手」→ 应用管理，看应用是否显示为已安装。若已安装但手表桌面没有，用助手里的「启动」按钮直接运行。

**2. 手动同步应用列表。**
手机「华为运动健康」→ 设备 → 选中 GT 7 → 应用管理/应用市场 → 下拉刷新同步；然后**重启手表**再看应用列表。

**3. 图标不合规（已修复）。**
初版图标为 216×216，不符合 Lite Wearable 规范。现已改为官方模板一致的 **104×104** 并重新构建（2026-12-15）。请务必用最新 HAP 重装。

**4. 签名与设备不匹配（错误 31）。**
确认安装时签名用的 UDID 就是当前这块手表。换表或重置后需重新自动签名。

**5. 安装其实没成功。**
应用调测助手安装时若报错误码（40/31/10/15），按本文「常见报错速查」处理。调试安装不报成功就不要继续找图标。

> 排查时最有效的信息：安装时是否报错、错误码是多少、应用调测助手里是否显示已安装。这三点能直接定位到上述哪一类。

## 让助手帮你构建

构建需要 DevEco Studio 自带的 SDK 和 hvigor 工具链，所以**必须在装了 DevEco 的这台机器上进行**。流程：

1. 你在这台机器装好 DevEco Studio、登录账号、完成第 7 步自动签名。
2. 工程根目录已备好 `build_hap.bat`（自动定位 hvigor、检查签名、构建、报告产物路径）。
3. 告诉我"签名好了"，我直接运行构建命令、检查报错、确认 HAP 产物。

> 若签名是在另一台电脑做的：证书与设备绑定，且构建仍需该机的 SDK，无法只传证书文件让我在这台机器构建。

工程已补齐 FA 模型所需的构建配置文件（`hvigor/hvigor-config.json5`、工程级 `hvigorfile.ts` 用 `legacyAppTasks`、正确的 `build-profile.json5`）。若 IDE 提示 Sync 缺 wrapper 文件，点一次 Sync Now 会自动生成 `hvigorw.bat` 等文件。

## 一句话路径总结

下载 IDE → 安装登录 → 打开 FunctionStudy → 预览器验证 → 应用调测助手取 UDID → File/Project Structure/Signing Configs 自动签名 → Build/Build Module → 取 `entry/build/default/outputs/default/entry-default-signed.hap` → 拷到手机 `haps/` → 应用调测助手安装 → 手表运行。
