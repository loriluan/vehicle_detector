# 路口车辆识别 Demo

上传路口照片，通义千问 VL 自动识别南北/东西方向车辆数量，并模拟智能红绿灯配时。

## 功能

- 上传路口图片（JPG / PNG / WEBP），调用通义千问 VL 识别南北、东西方向车辆数
- 展示交通状况分析、车流量对比柱状图、结论
- 按车辆比例智能分配绿灯时长，模拟红绿灯实时倒计时（周期 90 秒，黄灯 3 秒，最短绿灯 15 秒）

## 快速开始

**1. 配置 API Key**

在项目根目录创建 `.env`：

```
QIANWEN_API_KEY=sk-xxxxxxxxxxxxxxxx
```

> 在 [DashScope 控制台](https://dashscope.console.aliyun.com/apiKey) 获取 Key。

**2. 安装依赖**

```bash
pip install -r requirements.txt
```

**3. 启动服务器**

```bash
python src/server.py
```

浏览器访问 [http://127.0.0.1:8001](http://127.0.0.1:8001)

## 项目结构

```
vehicle_detector/
├── src/
│   ├── server.py                  # HTTP 服务器 + API 路由
│   └── vehicle_detector/
│       ├── __init__.py
│       └── detector.py            # 调用通义千问 VL
├── web/
│   ├── index.html
│   ├── script.js                  # 前端逻辑 + 红绿灯模拟
│   └── styles.css
├── requirements.txt
└── .env                           # 不提交到版本控制
```

## 模型选择

| 模型 | 说明 |
|------|------|
| qwen-vl-max | 识别精度最高（默认） |
| qwen-vl-plus | 响应速度较快 |
