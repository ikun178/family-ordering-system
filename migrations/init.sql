-- ============================================
-- 家庭点餐系统 - Supabase 初始化 SQL
-- 复制到 Supabase SQL Editor 中运行
-- ============================================

-- 先清理旧表（如果存在）
DROP TABLE IF EXISTS saved_cart CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS menu CASCADE;
DROP TABLE IF EXISTS coupons CASCADE;
DROP TABLE IF EXISTS member_levels CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 用户表
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    is_admin INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    total_spent REAL DEFAULT 0
);

-- 菜品表
CREATE TABLE menu (
    food_id SERIAL PRIMARY KEY,
    food_name TEXT UNIQUE NOT NULL,
    price INTEGER NOT NULL,
    category TEXT NOT NULL,
    stock INTEGER DEFAULT 999,
    image_path TEXT DEFAULT ''
);

-- 订单表
CREATE TABLE orders (
    order_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    total_price REAL NOT NULL,
    status TEXT DEFAULT '待接单',
    create_time TIMESTAMP DEFAULT NOW()
);

-- 订单项表
CREATE TABLE order_items (
    item_id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(order_id),
    food_id INTEGER NOT NULL REFERENCES menu(food_id),
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL
);

-- 购物车持久化
CREATE TABLE saved_cart (
    cart_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    food_id INTEGER NOT NULL REFERENCES menu(food_id),
    quantity INTEGER NOT NULL,
    saved_time TIMESTAMP DEFAULT NOW()
);

-- 优惠券表
CREATE TABLE coupons (
    coupon_id SERIAL PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    discount_type TEXT NOT NULL,
    discount_value REAL NOT NULL,
    min_amount REAL DEFAULT 0,
    valid_from TEXT NOT NULL,
    valid_to TEXT NOT NULL,
    usage_limit INTEGER DEFAULT 1,
    used_count INTEGER DEFAULT 0
);

-- 会员等级表
CREATE TABLE member_levels (
    level_id SERIAL PRIMARY KEY,
    level_name TEXT NOT NULL,
    min_total_amount REAL NOT NULL,
    discount_rate REAL DEFAULT 1.0
);

-- 索引
CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_food_id ON order_items(food_id);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_saved_cart_user_id ON saved_cart(user_id);
CREATE INDEX idx_menu_category ON menu(category);
CREATE INDEX idx_member_levels_min_total ON member_levels(min_total_amount);

-- ===== 种子数据 =====
-- 密码: 123456 -> SHA256: 8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92

INSERT INTO users (username, password_hash, is_admin, total_spent) VALUES
    ('管理员', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 1, 0),
    ('家人1', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 0, 0),
    ('家人2', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 0, 0);

INSERT INTO menu (food_name, price, category, stock, image_path) VALUES
    ('番茄炒蛋', 18, '家常菜', 50, ''),
    ('红烧肉', 48, '硬菜', 20, ''),
    ('清炒时蔬', 12, '素菜', 30, ''),
    ('酸辣土豆丝', 15, '家常菜', 40, ''),
    ('可乐鸡翅', 38, '硬菜', 15, ''),
    ('紫菜蛋花汤', 10, '汤品', 100, '');

INSERT INTO member_levels (level_name, min_total_amount, discount_rate) VALUES
    ('普通会员', 0, 1.0),
    ('银卡会员', 500, 0.95),
    ('金卡会员', 1000, 0.9);

-- 验证
SELECT 'users' AS table_name, COUNT(*) FROM users
UNION ALL
SELECT 'menu', COUNT(*) FROM menu
UNION ALL
SELECT 'member_levels', COUNT(*) FROM member_levels;