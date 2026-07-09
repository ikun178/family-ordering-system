# 家庭点餐系统 - Web 版

将原本的 Tkinter 桌面应用改造为 Web 应用，部署到 Netlify。

## 功能

- 点餐菜单 - 按分类浏览、搜索菜品，点击加入购物车
- 购物车 - 实时管理、会员折扣、优惠券抵扣
- 我的订单 - 查看历史订单和状态
- AI 助手 - 集成 DeepSeek，支持语音式点餐
- 管理员后台 - 菜品管理、订单管理、用户管理、优惠券管理

## 部署到 Netlify

### 前提

1. 注册 Netlify 账号
2. 注册 PostgreSQL 数据库（推荐 Neon 或 Supabase 免费版）

### 步骤

#### 1. 创建 PostgreSQL 数据库

使用 Neon：访问 https://neon.tech 注册，创建项目获取连接串
使用 Supabase：访问 https://supabase.com 注册，创建项目获取连接串

#### 2. 设置环境变量

在 Netlify 后台或使用 CLI 设置：

- DATABASE_URL = postgresql://...
- DEEPSEEK_API_KEY = your-deepseek-api-key（可选）

#### 3. 部署

方式一（Netlify CLI）：
`
npm install -g netlify-cli
cd web/
netlify login
netlify init
netlify env:set DATABASE_URL "postgresql://..."
netlify deploy --prod
`

方式二（Git 集成）：
1. 将 web/ 目录推送到 GitHub
2. 在 Netlify 连接仓库
3. 构建命令：echo "Static site"
4. 发布目录：public
5. 添加环境变量后部署

### 默认账号

| 用户名 | 密码 | 角色 |
| 管理员 | 123456 | 管理员 |
| 家人1  | 123456 | 普通用户 |
| 家人2  | 123456 | 普通用户 |

## 项目结构

`
web/
├── netlify.toml              # 部署配置
├── requirements.txt          # Python 依赖
├── netlify/functions/        # Python 后端 API
│   ├── config.py
│   ├── utils.py
│   ├── database.py           # 数据库层 (PostgreSQL)
│   ├── api_auth.py           # 登录/注册
│   ├── api_foods.py          # 菜品管理
│   ├── api_orders.py         # 订单管理
│   ├── api_cart.py           # 购物车
│   ├── api_users.py          # 用户管理
│   ├── api_coupons.py        # 优惠券
│   ├── api_member.py         # 会员等级
│   └── api_ai.py             # AI 助手
├── public/                   # 前端静态文件
│   ├── index.html
│   ├── css/style.css         # 暖色风格
│   └── js/app.js             # SPA 应用
`

## 本地开发

`
npm install -g netlify-cli
cd web/
 = "postgresql://..."
netlify dev
`
