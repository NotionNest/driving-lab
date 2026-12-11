# 驾研场 / Driving Lab

支持 Xbox 手柄和键盘的浏览器驾驶模拟器。V0.6.1 是工程化基线：保留 V0.6 的车辆实验、自由驾驶、手动/自动挡训练和五项模拟考试，后续功能在独立分支上开发。

## 本地试玩

需要 Node.js 24（`.nvmrc` 已指定）。在仓库根目录运行：

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。手柄先在系统中配对，再点一下页面、按手柄键。真实手柄差异需要实机检查；没有实体设备时可用键盘。

| 操作               | Xbox 标准映射            | 键盘         |
| ------------------ | ------------------------ | ------------ |
| 转向 / 油门 / 刹车 | 左摇杆 / RT / LT         | A、D / W / S |
| 手动离合 / 升降挡  | LB 或右摇杆向下推 / X、B | C / E、Q     |
| 自动 D/R / 手刹    | X / 十字键 ↓             | E / H        |
| 点火 / 切视角      | A（熄火时）/ RB          | F / V        |
| 单项重开 / 交卷    | Y / A                    | R / 页面按钮 |

车辆实验用鼠标或键盘。模拟考试采用游戏训练规则，五项是倒车入库、侧方停车、坡道起步、曲线行驶、直角转弯；不适用于正式驾考评分或真实车辆的安全距离判断。

## 工程结构

```text
src/
  domain/         输入契约、车辆运动、关卡判定和实验模型
  application/    固定步长时钟、训练与考试流程
  platform/       浏览器手柄等设备适配
  presentation/   Canvas 视角、交互实验、界面模板和样式
tests/
  unit/           车辆、关卡、实验、时钟与依赖边界
  e2e/            Playwright：对正式构建执行浏览器操作
docs/             架构、测试策略与技术决策
.github/          CI / Pull Request 检查清单
```

```sh
npm run check                    # 格式、类型、单测、生产构建
npx playwright install chromium
npm run test:e2e                 # 先完成 npm run build
```

- [架构与单位约定](docs/ARCHITECTURE.md)
- [开发、试玩与评审流程](CONTRIBUTING.md)
- [技术选择记录](docs/decisions/0001-browser-first.md)
