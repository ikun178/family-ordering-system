import os
import psycopg2
import psycopg2.extras
from utils import hash_password

def get_conn():
    return psycopg2.connect(os.environ["DATABASE_URL"])

class OrderDatabase:
    def __init__(self):
        self.create_tables()
        self.init_default_data()

    def create_tables(self):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("CREATE TABLE IF NOT EXISTS users (user_id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, is_admin INTEGER DEFAULT 0, created_at TEXT DEFAULT NOW(), total_spent REAL DEFAULT 0)")
                cur.execute("CREATE TABLE IF NOT EXISTS menu (food_id SERIAL PRIMARY KEY, food_name TEXT UNIQUE NOT NULL, price INTEGER NOT NULL, category TEXT NOT NULL, stock INTEGER DEFAULT 999, image_path TEXT DEFAULT '')")
                cur.execute("CREATE TABLE IF NOT EXISTS orders (order_id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(user_id), total_price REAL NOT NULL, status TEXT DEFAULT '待接单', create_time TEXT DEFAULT NOW())")
                cur.execute("CREATE TABLE IF NOT EXISTS order_items (item_id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(order_id), food_id INTEGER NOT NULL REFERENCES menu(food_id), quantity INTEGER NOT NULL, unit_price REAL NOT NULL)")
                cur.execute("CREATE TABLE IF NOT EXISTS saved_cart (cart_id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(user_id), food_id INTEGER NOT NULL REFERENCES menu(food_id), quantity INTEGER NOT NULL, saved_time TEXT DEFAULT NOW())")
                cur.execute("CREATE TABLE IF NOT EXISTS coupons (coupon_id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, discount_type TEXT NOT NULL, discount_value REAL NOT NULL, min_amount REAL DEFAULT 0, valid_from TEXT NOT NULL, valid_to TEXT NOT NULL, usage_limit INTEGER DEFAULT 1, used_count INTEGER DEFAULT 0)")
                cur.execute("CREATE TABLE IF NOT EXISTS member_levels (level_id SERIAL PRIMARY KEY, level_name TEXT NOT NULL, min_total_amount REAL NOT NULL, discount_rate REAL DEFAULT 1.0)")
                cur.execute("CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id)")
                cur.execute("CREATE INDEX IF NOT EXISTS idx_order_items_food_id ON order_items(food_id)")
                cur.execute("CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)")
                cur.execute("CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)")
                cur.execute("CREATE INDEX IF NOT EXISTS idx_saved_cart_user_id ON saved_cart(user_id)")
                cur.execute("CREATE INDEX IF NOT EXISTS idx_menu_category ON menu(category)")
                cur.execute("CREATE INDEX IF NOT EXISTS idx_member_levels_min_total ON member_levels(min_total_amount)")
            conn.commit()

    def init_default_data(self):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM users")
                if cur.fetchone()[0] == 0:
                    pwd = hash_password("123456")
                    cur.execute("INSERT INTO users (username, password_hash, is_admin, total_spent) VALUES (%s, %s, %s, %s)", ("管理员", pwd, 1, 0))
                    cur.execute("INSERT INTO users (username, password_hash, total_spent) VALUES (%s, %s, %s)", ("家人1", hash_password("123456"), 0))
                    cur.execute("INSERT INTO users (username, password_hash, total_spent) VALUES (%s, %s, %s)", ("家人2", hash_password("123456"), 0))
                cur.execute("SELECT COUNT(*) FROM menu")
                if cur.fetchone()[0] == 0:
                    items = [
                        ("番茄炒蛋", 18, "家常菜", 50, ""),
                        ("红烧肉", 48, "硬菜", 20, ""),
                        ("清炒时蔬", 12, "素菜", 30, ""),
                        ("酸辣土豆丝", 15, "家常菜", 40, ""),
                        ("可乐鸡翅", 38, "硬菜", 15, ""),
                        ("紫菜蛋花汤", 10, "汤品", 100, ""),
                    ]
                    cur.executemany("INSERT INTO menu (food_name, price, category, stock, image_path) VALUES (%s,%s,%s,%s,%s)", items)
                cur.execute("SELECT COUNT(*) FROM member_levels")
                if cur.fetchone()[0] == 0:
                    cur.execute("INSERT INTO member_levels (level_name, min_total_amount, discount_rate) VALUES (%s,%s,%s)", ("普通会员", 0, 1.0))
                    cur.execute("INSERT INTO member_levels (level_name, min_total_amount, discount_rate) VALUES (%s,%s,%s)", ("银卡会员", 500, 0.95))
                    cur.execute("INSERT INTO member_levels (level_name, min_total_amount, discount_rate) VALUES (%s,%s,%s)", ("金卡会员", 1000, 0.9))
            conn.commit()

    def get_all_users(self):
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute("SELECT user_id, username, is_admin FROM users ORDER BY user_id")
                return [dict(r) for r in cur.fetchall()]

    def validate_user(self, username, password):
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute("SELECT user_id, username, is_admin FROM users WHERE username = %s AND password_hash = %s", (username, hash_password(password)))
                row = cur.fetchone()
                return dict(row) if row else None

    def add_user(self, username, password, is_admin=0):
        with get_conn() as conn:
            with conn.cursor() as cur:
                try:
                    cur.execute("INSERT INTO users (username, password_hash, is_admin) VALUES (%s, %s, %s)", (username, hash_password(password), is_admin))
                    conn.commit()
                    return True
                except psycopg2.errors.UniqueViolation:
                    conn.rollback()
                    return False

    def delete_user(self, user_id):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM users WHERE user_id = %s AND is_admin = 0", (user_id,))
                conn.commit()
                return cur.rowcount > 0

    def reset_user_password(self, user_id, new_password):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE users SET password_hash = %s WHERE user_id = %s", (hash_password(new_password), user_id))
                conn.commit()
                return cur.rowcount > 0

    def get_all_foods(self, keyword="", category=""):
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                sql = "SELECT * FROM menu WHERE 1=1"
                params = []
                if keyword:
                    sql += " AND food_name LIKE %s"
                    params.append("%" + keyword + "%")
                if category:
                    sql += " AND category = %s"
                    params.append(category)
                sql += " ORDER BY food_id"
                cur.execute(sql, params)
                return {str(r["food_id"]): dict(r) for r in cur.fetchall()}

    def add_food(self, food_name, price, category, stock=999, image_path=""):
        with get_conn() as conn:
            with conn.cursor() as cur:
                try:
                    cur.execute("INSERT INTO menu (food_name, price, category, stock, image_path) VALUES (%s,%s,%s,%s,%s)", (food_name, price, category, stock, image_path))
                    conn.commit()
                    return True
                except psycopg2.errors.UniqueViolation:
                    conn.rollback()
                    return False

    def update_food(self, food_id, food_name, price, category, stock=999, image_path=""):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE menu SET food_name=%s, price=%s, category=%s, stock=%s, image_path=%s WHERE food_id=%s", (food_name, price, category, stock, image_path, food_id))
                conn.commit()
                return cur.rowcount > 0

    def delete_food(self, food_id):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM menu WHERE food_id = %s", (food_id,))
                conn.commit()
                return cur.rowcount > 0

    def create_order(self, cart, user_id, actual_total=None):
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                total = 0
                items = []
                for food_id, quantity in cart.items():
                    if quantity <= 0:
                        continue
                    cur.execute("SELECT food_id, food_name, price, stock FROM menu WHERE food_id = %s", (food_id,))
                    food = cur.fetchone()
                    if not food or food["stock"] < quantity:
                        conn.rollback()
                        return None
                    items.append((food["food_id"], quantity, food["price"]))
                    total += food["price"] * quantity
                if actual_total is not None:
                    total = actual_total
                cur.execute("INSERT INTO orders (user_id, total_price, status) VALUES (%s, %s, '待接单') RETURNING order_id", (user_id, total))
                order_id = cur.fetchone()["order_id"]
                for fid, qty, price in items:
                    cur.execute("INSERT INTO order_items (order_id, food_id, quantity, unit_price) VALUES (%s,%s,%s,%s)", (order_id, fid, qty, price))
                    cur.execute("UPDATE menu SET stock = stock - %s WHERE food_id = %s", (qty, fid))
                conn.commit()
                return order_id

    def get_orders(self, user_id=None, status=None):
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                sql = "SELECT o.*, u.username FROM orders o JOIN users u ON o.user_id = u.user_id WHERE 1=1"
                params = []
                if user_id is not None:
                    sql += " AND o.user_id = %s"
                    params.append(user_id)
                if status:
                    sql += " AND o.status = %s"
                    params.append(status)
                sql += " ORDER BY o.order_id DESC"
                cur.execute(sql, params)
                rows = cur.fetchall()
                if not rows:
                    return []
                oids = [r["order_id"] for r in rows]
                ph = ",".join("%s" for _ in oids)
                cur.execute(f"SELECT oi.order_id, m.food_name, m.image_path, oi.quantity, oi.unit_price FROM order_items oi JOIN menu m ON oi.food_id = m.food_id WHERE oi.order_id IN ({ph})", oids)
                items_map = {}
                for r in cur.fetchall():
                    items_map.setdefault(r["order_id"], []).append({"food_name": r["food_name"], "image_path": r["image_path"], "quantity": r["quantity"], "unit_price": r["unit_price"]})
                return [{"order_id": r["order_id"], "user_id": r["user_id"], "username": r["username"], "total_price": float(r["total_price"]), "create_time": r["create_time"], "status": r["status"], "items": items_map.get(r["order_id"], [])} for r in rows]

    def update_order_status(self, order_id, new_status):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE orders SET status = %s WHERE order_id = %s", (new_status, order_id))
                result = cur.rowcount > 0
            conn.commit()
            return result

    def save_cart(self, user_id, cart):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM saved_cart WHERE user_id = %s", (user_id,))
                for fid, qty in cart.items():
                    if qty > 0:
                        cur.execute("INSERT INTO saved_cart (user_id, food_id, quantity) VALUES (%s,%s,%s)", (user_id, fid, qty))
            conn.commit()

    def load_cart(self, user_id):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT food_id, quantity FROM saved_cart WHERE user_id = %s", (user_id,))
                return {r[0]: r[1] for r in cur.fetchall()}

    def get_user_total_spent(self, user_id):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT total_spent FROM users WHERE user_id = %s", (user_id,))
                row = cur.fetchone()
                return float(row[0]) if row else 0

    def update_user_spent(self, user_id, order_total):
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("UPDATE users SET total_spent = total_spent + %s WHERE user_id = %s", (order_total, user_id))
            conn.commit()

    def get_member_discount(self, user_id):
        spent = self.get_user_total_spent(user_id)
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT discount_rate FROM member_levels WHERE min_total_amount <= %s ORDER BY min_total_amount DESC LIMIT 1", (spent,))
                row = cur.fetchone()
                return float(row[0]) if row else 1.0

    def add_coupon(self, code, discount_type, discount_value, min_amount, valid_from, valid_to, usage_limit=1):
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute("INSERT INTO coupons (code, discount_type, discount_value, min_amount, valid_from, valid_to, usage_limit) VALUES (%s,%s,%s,%s,%s,%s,%s) RETURNING coupon_id", (code, discount_type, discount_value, min_amount, valid_from, valid_to, usage_limit))
                cid = cur.fetchone()["coupon_id"]
            conn.commit()
            return cid

    def get_coupon_by_code(self, code):
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute("SELECT * FROM coupons WHERE code = %s", (code,))
                row = cur.fetchone()
                return dict(row) if row else None

    def use_coupon(self, coupon_id):
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute("SELECT usage_limit, used_count FROM coupons WHERE coupon_id = %s", (coupon_id,))
                row = cur.fetchone()
                if row and (row["usage_limit"] == 0 or row["used_count"] < row["usage_limit"]):
                    cur.execute("UPDATE coupons SET used_count = used_count + 1 WHERE coupon_id = %s", (coupon_id,))
                    conn.commit()
                    return True
            return False