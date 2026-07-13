# 久坐提醒 SQ版 (Sedentary Reminder SQ)

> 暗色科技风的 Windows 久坐提醒工具，基于 Electron 构建。

## 功能

- **工作/休息循环** — 自定义工作时长和休息时长，到点自动锁定屏幕强制休息
- **10秒预提示** — 休息前弹出倒计时，留足保存工作的时间
- **键鼠锁定** — 休息期间通过 Win32 API 阻断键盘和鼠标输入（可选）
- **迷你窗口** — 运行时缩为右下角微型倒计时，不占屏幕空间
- **自定义鼓励语** — 休息界面显示你想对自己说的话
- **系统托盘** — 后台运行，托盘图标右键操作
- **键盘输入** — 时长可直接键入，不用只靠加减按钮

## 下载使用

### 方式一：直接下载 exe（推荐）

1. 前往 [Releases](../../releases) 页面
2. 下载 `SedentaryReminderSQ-V1.2.zip`
3. 解压后直接运行 `SedentaryReminderSQ.exe`，免安装

> Windows SmartScreen 可能弹窗警告（未签名），点击「仍要运行」即可。

### 方式二：从源码运行

```bash
git clone https://github.com/songqi8585-rgb/sedentary-reminder-sq.git
cd sedentary-reminder-sq
npm install
npm start
```

需要 Node.js 18+ 和 Windows 系统。

## 截图

**设置界面：** 420×720 暗色面板，工作/休息时长可调，锁定开关，鼓励语输入

**迷你窗口：** 120×70 右下角悬浮，实时倒计时

**预提示：** 居中弹窗，10秒倒计时，最后3秒变红

**休息锁屏：** 全屏半透明遮罩，呼吸光效，环形倒计时进度条

## 参数说明

| 参数 | 默认值 | 范围 | 说明 |
|------|--------|------|------|
| 工作时长 | 45 分钟 | 1-180 | 专注工作时间 |
| 休息时长 | 15 分钟 | 1-60 | 屏幕锁定时间 |
| 锁定键鼠 | 开启 | 开/关 | 休息时屏蔽键鼠输入 |
| 鼓励语 | 空 | ≤50字 | 休息时显示的自定义文字 |

## 技术栈

- **Electron 33** — 跨平台桌面框架
- **koffi** — 调用 Win32 `BlockInput` API 实现键鼠锁定
- **纯 HTML/CSS/JS** — 无前端框架，原生实现暗色 UI
- **electron-builder** — 打包为 Windows portable exe

## 致敬

本项目灵感来源于 [Sedentary Reminder v1.2.0](https://github.com/topics/sedentary-reminder)（C#/WinForms），感谢原作者的功能设计。SQ 版代码完全独立重写，视觉与交互全新设计。

## License

MIT
