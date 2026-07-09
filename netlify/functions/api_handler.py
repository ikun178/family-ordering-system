import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from utils import json_response, error_response, hash_password
from database import OrderDatabase

_db = None
def get_db():
    global _db
    if _db is None: _db = OrderDatabase()
    return _db

def handler(event, context):
    if event["httpMethod"] == "OPTIONS": return json_response({})
    db = get_db()
    method = event["httpMethod"]
    path = event.get("path", "")
    qp = event.get("queryStringParameters") or {}
    body = {}
    try: body = json.loads(event.get("body") or "{}")
    except: pass
    try:
        if method == "POST" and "/auth" in path:
            if "register" in path:
                ok = db.add_user(body.get("username",""), body.get("password",""), body.get("is_admin",0))
                return json_response({"success":ok}, 200 if ok else 400)
            user = db.validate_user(body.get("username",""), body.get("password",""))
            if user: return json_response(user)
            return error_response("用户名或密码错误", 401)
        elif "/foods" in path:
            if method == "GET":
                foods = db.get_all_foods(qp.get("keyword",""), qp.get("category",""))
                return json_response([{**v, "food_id": k} for k,v in foods.items()])
            elif method == "POST":
                ok = db.add_food(body["food_name"], int(body["price"]), body["category"], int(body.get("stock",999)), body.get("image_path",""))
                return json_response({"success":ok}, 200 if ok else 400)
            elif method == "PUT":
                ok = db.update_food(int(body["food_id"]), body["food_name"], int(body["price"]), body["category"], int(body.get("stock",999)), body.get("image_path",""))
                return json_response({"success":ok}, 200 if ok else 400)
            elif method == "DELETE":
                ok = db.delete_food(int(qp.get("id",0)))
                return json_response({"success":ok}, 200 if ok else 400)
        elif "/orders" in path:
            if "status" in path and method == "PUT":
                ok = db.update_order_status(int(body["order_id"]), body["status"])
                return json_response({"success":ok})
            elif method == "GET":
                uid = int(qp.get("user_id") or qp.get("uid") or 0) if (qp.get("user_id") or qp.get("uid")) else None
                st = qp.get("status","")
                orders = db.get_orders(uid, None if st in ("","全部") else st)
                return json_response(orders)
            elif method == "POST":
                cart = {int(k):int(v) for k,v in body.get("cart",{}).items()}
                uid = int(body["user_id"])
                at = float(body["actual_total"]) if body.get("actual_total") else None
                oid = db.create_order(cart, uid, at)
                if oid:
                    db.update_user_spent(uid, sum(db.get_all_foods().get(fid,{}).get("price",0)*qty for fid,qty in cart.items()))
                    return json_response({"order_id": oid})
                return error_response("库存不足", 400)
        elif "/cart" in path:
            if method == "GET":
                uid = int(qp.get("user_id") or qp.get("uid") or 0)
                return json_response({"cart": db.load_cart(uid)})
            elif method == "POST":
                uid = int(body["user_id"])
                db.save_cart(uid, {int(k):int(v) for k,v in body.get("cart",{}).items()})
                return json_response({"success": True})
        elif "/users" in path:
            if method == "GET": return json_response(db.get_all_users())
            elif "password" in path and method == "PUT":
                ok = db.reset_user_password(int(body["user_id"]), body["new_password"])
                return json_response({"success": ok})
            elif method == "POST":
                ok = db.add_user(body["username"], body["password"], body.get("is_admin",0))
                return json_response({"success":ok}, 200 if ok else 400)
            elif method == "DELETE":
                ok = db.delete_user(int(qp.get("id",0)))
                return json_response({"success":ok})
        elif "/coupons" in path:
            if method == "GET":
                coupon = db.get_coupon_by_code(qp.get("code",""))
                return json_response(coupon) if coupon else error_response("不存在", 404)
            elif "use" in path and method == "POST":
                code = body.get("code","")
                total = float(body.get("total_amount",0))
                coupon = db.get_coupon_by_code(code)
                if not coupon: return error_response("不存在", 404)
                if total < coupon["min_amount"]: return error_response(f"需满{coupon["min_amount"]}元", 400)
                if db.use_coupon(coupon["coupon_id"]):
                    disc = total * (coupon["discount_value"]/100.0) if coupon["discount_type"]=="percent" else coupon["discount_value"]
                    return json_response({"discounted_total":round(max(0,total-disc),2), "discount":round(disc,2)})
                return error_response("已用完", 400)
            elif method == "POST":
                cid = db.add_coupon(body["code"], body["discount_type"], float(body["discount_value"]), float(body.get("min_amount",0)), body["valid_from"], body["valid_to"], int(body.get("usage_limit",1)))
                return json_response({"coupon_id": cid})
        elif "/member" in path:
            uid = int(qp.get("user_id") or qp.get("uid") or 0)
            if "discount" in path: return json_response({"discount_rate": db.get_member_discount(uid)})
            if "spent" in path: return json_response({"total_spent": db.get_user_total_spent(uid)})
        elif "/ai" in path and method == "POST":
            import requests
            msg = body.get("message","")
            history = body.get("history",[])
            foods = body.get("foods",{})
            food_list = [f"{v.get(\"food_name\",\"\")} ({v.get(\"price\",0)}元)" for v in foods.values()]
            ctx = "\\n当前菜单：" + ", ".join(food_list) if food_list else ""
            system = "你是一个家庭点餐系统的智能助手。可用的动作：add_to_cart, remove_from_cart, clear_cart, checkout, show_menu, query_order_status, answer。必须返回JSON，包含action和params字段。"
            messages = [{"role":"system","content":system+ctx}]
            for m in history[-10:]:
                content = m.get("content","")
                if isinstance(content, list):
                    content = " ".join([c.get("text","") for c in content if c.get("type")=="text"])
                if content:
                    messages.append({"role": m.get("role","user"), "content": str(content)})
            messages.append({"role":"user","content":msg})
            key = os.environ.get("DEEPSEEK_API_KEY","")
            headers = {"Authorization": f"Bearer {key}", "Content-Type":"application/json"}
            payload = {"model":"deepseek-chat","messages":messages,"temperature":0.3}
            r = requests.post("https://api.deepseek.com/v1/chat/completions", headers=headers, json=payload, timeout=15)
            r.raise_for_status()
            return json_response(json.loads(r.json()["choices"][0]["message"]["content"]))
        return error_response("Not found", 404)
    except Exception as e:
        return error_response(str(e), 500)