# 函数计算器 · WATCH GT 7 (Lite Wearable)

高中数学人教 B 版必修一函数计算器应用，运行于轻量级智能穿戴设备。当前版本 **v1.0.16**。

> **要拿到可安装的 HAP，请直接看 [GET_HAP_STEPS.md](GET_HAP_STEPS.md)** —— 从下载 DevEco Studio 到装进手表的逐步路径，每一步含菜单入口、操作与成功标志。

## 一、功能

页面流程（v1.0.16 起）：

0. **主页**：三个入口——「函数计算」（单调性 · 奇偶性 · 零点 · 最值）、「求定义域」与「求解析式」（奇偶性构造 · 换元法 · 逐步推导）。
1. **计算器页**：全键盘自己输入任意解析式，不设预设。解析式支持：
   - 四则运算、乘方、根式、隐式乘法（`2x`、`x(x+1)`）；
   - **绝对值** `|...|`（第二键盘 `|` 键，或直接输入 `|x-1|`）；
   - **分段函数**：用分号分隔各段，段内用括号写条件，如 `x^2(x≥0);-x(x<0)`、`{x+1(x<0);x^2(x≥0)}`，也可用 `x≥0` 的逗号写法；条件支持 `< > ≤ ≥ = ∈` 与区间，如 `x^2(x∈(0,1))`；
   - **字母参数** `a b c d k m n t p q r s`，如 `ax^2+bx+c`（未赋值时按 `a=1` 处理并注明「默认」）；
   - **单独输入定义域**：点「定义域」输入框单独填写，留空表示 `R`；支持区间与并集，如 `(0,1)∪(2,3)`、`x≠0` 可写 `x<0;x>0` 或多段条件、`0<x<1`；
   - **单独输入参数**：点「参数」输入框填 `a=2,b=-1` 形式赋具体值。
   - 第一键盘为数字与常用符号，`字母` 键切到第二键盘（`≤ ≥ < > = ;`、字母与返回）；也可沿用旧式后缀写法 `1/√x(0,10)`。
   - 从主页进入时标题与按钮切换为「求定义域」模式：该模式下隐藏定义域输入框（只求自然定义域），解析式与参数框仍可用；「函数计算」模式下额外显示定义域输入框。也可在页内点「主页」返回。
2. **结果页（四宫格）**：内置通用解析与数值分析引擎，自动求出解析式化简形态、自然定义域、奇偶性，提供「单调性」「奇偶性」「零点」「最值」四个入口；底部「重输」回计算器、「主页」回主页。结果页顶部概要会注明「分段 N 段 / 含绝对值 / 参数 a=2,b=…（默认）/ 按输入定义域 …（已生效）」；单独输入的定义域写法有误时给出「⚠ 定义域写法有误」并拒绝继续。
3. **填取值页**：
   - 单调性：自己填区间端点 a、b，并可**点击两端的括号在开/闭之间切换**（`(` ↔ `[`、`)` ↔ `]`，闭括号高亮为橙色；端点填 ±∞ 时自动锁定为开括号）；闭端点不在定义域内或越出输入定义域时会提示并拒绝；x₁、x₂ 由应用在区间内自动取值并显示；
   - 最值：同款区间填写与括号切换（`kind=ext`），用于限定最值的考察区间，如 `[-2,2]`、`(1,+∞)`；
   - 奇偶性：自己填 x，应用自动算 f(−x) 并给出比较结论。
   - 专用键盘：数字、√、^、+、−（正负分离）、∞、/、括号。
4. **过程页**（全部直接显示，逐步展开）：
   - **单调性**：按教材定义法格式给出符号推导：取值 → 作差 → 通分 → 分解因式 → 定号 → 结论（如 `(x²+1)/x` 在 (1,+∞)：`f(x₁)−f(x₂)=(x₁²+1)/x₁−(x₂²+1)/x₂=[x₂(x₁²+1)−x₁(x₂²+1)]/(x₁x₂)=(x₁−x₂)(x₁x₂−1)/(x₁x₂)`，再判号得 `<0`，故单调递增）；结论与取值步骤均按所填括号表述（如 `在 [1, +∞) 上单调递增`）。
   - **奇偶性**：四步判定（定义域 → 对称性 → f(−x) → 结论）。
   - **求定义域**（`dom`）：解析式 → 列条件（偶次根式被开方数 ≥ 0、分母 ≠ 0、幂的底数条件）→ 联立取交集 → 结论；自动忽略输入中附加的定义域段，只求自然定义域，如 `1/√x` 得 `(0,+∞)`。
   - **零点**（`zero`）：有理结构先化为 P/Q，再用因式分解 / 求根公式 / ±√ 化简精确求根，逐项检验分母为 0 或不在定义域内的根并舍去（如 `(x^2-1)/(x-1)` 舍去 x=1，零点为 x=−1）；高次多项式因式分解超长时转数值；含根式/绝对值/分段时用「零点存在定理 + 二分法」，并把分段端点纳入网格以不漏掉分界点处的零点（如 `x^2(x≥0);-x(x<0)` 得 x=0）。
   - **最值**（`ext`）：定区间 → 找转折点（导函数分子 `P'Q−PQ'` 的根，非有理结构用数值扫描）→ 算候选值（闭端点 + 区间内转折点）→ 比较 → 结论；支持「最大值 M，最小值 m」「最大值 M，无最小值」「无最大值，最小值 m」「无最大值，无最小值」及常数函数「最大值 = 最小值 = v」，并给出去不到最值的原因（如 `x→+∞ 时 f(x) 还能更大`）。
5. **求解析式页**（`solve`，v1.0.16 新增）：
   - **奇偶构造**：选择奇函数/偶函数（`⇄` 切换）与已知段（`x>0`、`x<0`、`x≥0`、`x≤0` 循环切换），填写该段解析式 g(x)，自动按奇偶性镜像出另一段（奇函数 `−g(−x)`、偶函数 `g(−x)`；奇函数在 x=0 处补 `f(0)=0`，偶函数已知段含 0 时 f(0)=g(0)、不含 0 时提示 f(0) 待定）。有理式给出精确解析式，非有理结构保留 `g(−x)` 形式并注明；结果含分段解析式、步骤与「分析此式」入口（直接带表达式跳到结果页做单调性/奇偶性/零点/最值分析）。
   - **换元法**：已知 `f(g(x)) = h(x)`，要求 g 为一次式 `ax+b`、h 为有理结构；自动反解 `x=(t−b)/a` 并代入复合，约分后回到 f(x) 的解析式，逐步展示换元、反解、代回、化简步骤；不支持的情况给出明确错误提示。

## 二、导入工程

1. 安装 **DevEco Studio**（建议 5.0 及以上，含 HarmonyOS SDK），并克隆仓库：

   ```bash
   git clone https://github.com/YouNing2233/Function-Review-Assistant.git
   ```

2. 进入仓库目录，把构建配置模板复制为 `build-profile.json5`（该文件含本机签名信息，不纳入仓库）：

   ```bash
   cp build-profile.example.json5 build-profile.json5
   ```

3. File → Open，选择仓库根目录（含 `build-profile.json5`、`entry/`、`tools/` 的目录）。
4. 等待工程同步（首次会下载依赖）。在 DevEco Studio 中完成签名配置（File → Project Structure → Signing Configs，自动或手动均可），IDE 会把签名信息写回 `build-profile.json5`。
5. 在设备下拉框选择 **Lite Wearable** 设备类型，用 **Previewer（预览器）** 可直接运行，无需真机。

## 三、预览器验证（无需 GT 7）

- 打开 `entry/src/main/js/MainAbility/pages/index/index.hml`，点击预览器运行。
- 预览器支持点击、滑动，但**数学键盘的输入焦点逻辑以真机为准**；预览器主要验证布局与跳转。

## 四、真机运行（GT 7）

Lite Wearable **不能用 USB 直连 DevEco 自动签名**，必须手动签名 + 应用调测助手，流程如下：

1. **准备**：
   - 华为手机（HarmonyOS 5 以下版本更容易成功）安装最新版「华为运动健康」和「应用调测助手」。
   - 手表与手机蓝牙配对。

2. **生成签名**：
   - 登录华为开发者联盟（AGC），完成实名认证。
   - 创建应用，申请**调试证书**。
   - 在「应用调测助手」中复制手表的 **UDID**，在 AGC 注册调试设备。
   - 申请调试 Profile（勾选该 UDID）。
   - 用 DevEco Studio：File → Project Structure → Signing Configs，取消自动签名，手动填入 p12 证书、p7b Profile、cer 证书。

3. **构建 HAP**：
   - Build → Build Module(s) → entry，生成 `entry/build/default/outputs/default/entry-default-signed.hap`。

4. **安装到手表**：
   - USB 连接手机与电脑，选择「传输文件」。
   - 将 HAP 拷贝到手机 `内部存储/haps/` 目录（若无该目录请新建）。
   - 打开「应用调测助手」→ 应用管理 → 选择该 HAP 安装。
   - 安装完成后，手表应用列表出现「函数计算器」图标，点击运行。

## 五、常见问题

- **安装报错 40（配置文件格式错误）**：检查 `config.json` 的 `bundleName`、版本号、`label` 字段；label 字符串不超过 22 字符；图标尺寸用 80×80 或 114×114。
- **安装报错 31（签名校验失败）**：确认手表 UDID 已加入调试 Profile，且证书未过期。
- **安装报错 10（内存分配失败）**：重启手表释放内存；单个 JS 页面控制在 48 KB 以内。
- **预览器无法输入键盘**：这是正常的，输入逻辑以真机为准。
- **GT 7 与手机配对后无法安装第三方应用**：GT 系列仅支持通过运动健康应用市场分发的应用；调试安装走「应用调测助手」通道。

## 六、目录结构

```
FunctionStudy/
├── build-profile.json5              工程构建配置
├── hvigorfile.ts                    工程构建脚本
├── oh-package.json5                 工程依赖
├── entry/
│   ├── hvigorfile.ts
│   ├── oh-package.json5
│   └── src/main/
│       ├── config.json              模块配置（页面路由、设备类型）
│       ├── resources/base/media/icon.png   应用图标
│       └── js/MainAbility/
│           ├── app.js               应用生命周期
│           ├── i18n/                中英文词条
│           ├── common/data.js       早期模板数据（现行页面已内联通用引擎，不依赖此文件）
│           └── pages/
│               ├── home/            ⓪ 主页（函数计算 / 求定义域）
│               ├── index/           ① 计算器（mode=calc / mode=dom）
│               ├── result/          ② 识别结果（单调性 · 奇偶性 · 零点 · 最值）
│               ├── fill/            ③ 填取值（单调性 / 奇偶性 / 最值区间）
│               ├── proof/           ④ 单调性与奇偶性过程
│               ├── dom/             ⑤ 求定义域过程
│               ├── zero/            ⑥ 求零点过程
│               ├── ext/             ⑦ 最值过程
│               └── solve/           ⑧ 求解析式（奇偶构造 · 换元法）
```

`dom/zero/ext/solve` 四个页面的 JS 由 `tools/gen_v14.py` 生成：它从 `result.js` 抽取解析/数值引擎、
从 `proof.js` 抽取多项式工具，再与 `tools/src_v14/{dom,zero,ext,common}.js`、`tools/src_v15/solve.js`
里的页面逻辑合并，经 `minjs()` 保守压缩（去注释/缩进/运算符两侧空白，保留换行防 ASI）后写出，
单页 ≤ 47 KB（`proof.js` 同样经 `minjs()` 压缩）；`dom/zero/ext` 的同款版式 HML/CSS 也由脚本写出
（版式取自 `proof.hml/.css`），`solve.hml/.css` 为手写（HML 只允许单一根节点，已用 `.root` 包裹）。
修改这些页面的逻辑请改 `tools/src_v14/*.js`、`tools/src_v15/solve.js`（或 `pages/result/result.js` 中的引擎）后重新执行：

```bash
python tools/gen_v14.py
```

## 七、已知边界

- 解析器支持由数字、x、+ − * / ^ √ ( )、绝对值 `|…|`、分段（分号 + 条件）、字母参数、隐式乘法（2x、x(x+1)）组成的初等解析式；不支持 sin/cos/ln/log 等其它函数记号，也不支持分数指数在负底数上的定义（如 x^(1/3) 按 x≥0 处理）。
- 字母参数未在「参数」框赋值时一律按 1 代入并在结果页注明「默认」；参数赋值只接受数值表达式（如 `a=2,b=-1`、`k=1/2`）。
- 绝对值、分段函数参与单调性/奇偶性/零点/最值时以数值分析（网格扫描 + 二分）为主；分段条件仅支持单变量 x 的一次不等式或区间（`x∈…`），多段条件重叠时按书写顺序取第一段成立者。
- 定义域、单调性、奇偶性采用数值分析（网格扫描 + 二分找边界 + 区间抽样），结论对常见教材函数准确；定义域边界会吸附到整数或分母 ≤12 的最简分数。
- 单调性过程页采用定义法符号推导（有理式及 √x / 1/√x 型根式），支持任取 x₁<x₂、通分、提取公因式 (x₁−x₂)、定号；其它含复合根式的解析式（如 √(x+1)）自动回退为数值抽样验证并在结果中注明。
- 证明所用区间即填取值页所填的区间（开/闭括号由用户切换，±∞ 端恒为开）；闭端点必须属于定义域，否则过程页首步给出"闭端点不在定义域内"并终止；区间不能跨过无定义点或转折点（跨转折点会判"不单调"并给反例）。
- 零点与最值：零点对整式/分式给出精确根（一次移项、二次 Δ、高次因式分解或有理根），对根式/绝对值/分段用零点存在定理 + 二分法（分段端点纳入候选）给数值解；最值的候选点来自导函数分子为零的转折点，复合根式等非有理结构改用数值扫描找转折点，区间端点是否为闭端点按所填括号判定；含绝对值/分段时同样以数值扫描为主。
- **字体**：真机（GT 7）不内置 `HYQiHei-65S`，CSS 里一旦写 `font-family: HYQiHei-65S` 这些文字在手表上会整体不渲染（预览器正常）。v1.0.13 已把所有 `font-family` 声明删除，后续新增样式也请勿指定 `font-family`（v1.0.15 / v1.0.16 新增页面同样不含）。
- 数据全部本地，无网络请求，无账号权限。

## 八、打包后处理（v1.0.12 起：对照 HAP STORE 成功签名包重做封装；v1.0.13 / v1.0.14 / v1.0.15 / v1.0.16 沿用）

依据：拿 HAP STORE 云签名成功、在 GT 7 上可正常安装的参考包（`com.huaxia.chronicle8a7c.hap`）
与官方产物逐层比对，得到三条结论：

1. **config.json 保留 SDK 26 官方新格式**。参考包内 `app.apiVersion` 是完整新格式
   （`compileSdkType` / `compatible` / `target` / `compileSdkVersion: "26.0.1.120"` / `releaseType` / ...）。
   手表与调测助手校验需要的正是 `compileSdkVersion` 等字段，之前改写的 `7/7`（v1.0.10）和旧三字段
   （v1.0.11）都是错误方向——对应官方 FAQ 中错误 40 的排查项「compileSdkVersion 字段格式」。
   因此脚本不再改动 `apiVersion`，只把 hvigor 生成的 `module.package`（`com.example.myapplication`）
   改为真实 `bundleName`，`manifest.json` 保持官方原样。

2. **HAP 外壳改为参考包同款纯 zip**。参考包 HAP 是单一条目 `signed.bin`：STORED、flag=0、extra=0、
   无外层 `<hap sign block>`；官方 `app_packing_tool` + 外层 `sign-app` 产物则带 4042 字节零填充 extra、
   0x800 数据描述符标志和约 12KB 外层签名块。脚本改为直接写出参考包结构的纯 zip。

3. **bin 容器补 `pack.info`、去 `*.js.map`**。官方 `assembleHap` 产出的 bin 没有 `pack.info`
   （参考包 bin 内含），且带 `.js.map`（参考包无；手表运行只需要 `.js`）。补入 `pack.info`、剔除 map，
   包体从约 443KB 降到约 237KB。

自动化脚本（在正常 `hvigorw assembleHap` 成功后运行）：

```bash
python tools/repack_lite_hap.py
```

流程：读 `entry-default-unsigned.bin` → 只改 `module.package` → 插入 `pack.info`、删 `*.js.map`
→ `hap-sign-tool sign-app -inForm bin` 内层签名 → 按参考包结构封装纯 zip HAP。覆盖
`entry/build/default/outputs/default/entry-default-signed.hap`，并同步到工作区根目录
`函数计算器-signed.hap` 与 `函数计算器-v<版本>.hap`（当前 v1.0.16）。`tools/decrypt_pwd.js` 只在运行时
从本机 `~/.ohos/config` 解密调试签名密码，不保存明文（该文件与 `tools/decipher_util.js`、`tools/logger_stub.js` 取自本机 DevEco Studio 签名工具的运行时文件，不随仓库分发；如需运行 repack 脚本，请从本机 DevEco 安装目录复制到 `tools/` 下）。

### 附：扁平 FA 结构的 `.app`（给 HAP STORE 等轻智能签名工具）

HAP STORE 选包时读取每个 HAP 根目录的 `config.json`/`module.json` 判断轻智能模块，因此必须给
`assembleApp` 生成的 `.app`（其中 `entry-default.hap` 为扁平 FA 结构：`config.json` + `assets/...`
+ `pack.info`，共 21 个条目）。在 `assembleApp` 之后运行：

```bash
python tools/make_fa_app.py
```

以官方扁平 HAP 为底，**保留完整新格式 `apiVersion`**（与 HAP STORE 成功签名包一致），只把
`module.package` 改为 `bundleName`，重新装入 `.app` 并签名校验，输出根目录
`函数计算器-v<版本>.app`（与 `函数计算器-signed.app` 相同）及官方原样对照 `函数计算器-v<版本>-official.app`。

完整重建顺序（两套产物并存）：

```bash
hvigorw assembleHap ...        # 生成官方 bin 容器
python tools/repack_lite_hap.py   # 参考包同款 HAP（给应用调测助手 / 腕连）
hvigorw assembleApp ...        # 生成官方 .app（会覆盖 entry-default-signed.hap）
python tools/make_fa_app.py    # 扁平 .app（给 HAP STORE）
python tools/repack_lite_hap.py   # 再执行一次，恢复参考包同款 HAP
```

## 九、开源协议

本项目基于 [MIT License](LICENSE) 开源，Copyright (c) 2026 YouNing2233。
