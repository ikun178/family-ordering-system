// Family Ordering System Netlify Web App
const API = {
  async get(p) {
    const r = await fetch(p, {headers: {"Accept": "application/json"}});
    if (!r.ok) { const e = await r.json().catch(()=>({})); throw new Error(e.error || r.statusText); }
    return r.json();
  },
  async post(p, d) {
    const r = await fetch(p, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(d)});
    if (!r.ok) { const e = await r.json().catch(()=>({})); throw new Error(e.error || r.statusText); }
    return r.json();
  },
  async put(p, d) {
    const r = await fetch(p, {method:"PUT", headers:{"Content-Type":"application/json"}, body:JSON.stringify(d)});
    if (!r.ok) { const e = await r.json().catch(()=>({})); throw new Error(e.error || r.statusText); }
    return r.json();
  },
  async del(p) {
    const r = await fetch(p, {method:"DELETE", headers:{"Accept":"application/json"}});
    if (!r.ok) { const e = await r.json().catch(()=>({})); throw new Error(e.error || r.statusText); }
    return r.json();
  }
};
const app = {
  user: null, cart: {}, foods: {}, categories: [],
  page: "menu", chatH: [], isAdmin: false,
  async init() {
    const s = localStorage.getItem("fos_u");
    if (s) { this.user = JSON.parse(s); this.isAdmin = this.user.is_admin === 1 || this.user.is_admin === true; await this.onLogin(); }
    else { this.showLogin(); }
  },
  async doLogin(u, p) {
    const r = await API.post("/api/auth/login", {username: u, password: p});
    this.user = r; this.isAdmin = r.is_admin === 1 || r.is_admin === true;
    localStorage.setItem("fos_u", JSON.stringify(r));
    await this.onLogin();
  },
  logout() {
    this.user = null; this.cart = {}; localStorage.removeItem("fos_u");
    document.getElementById("hdr").style.display = "none";
    document.getElementById("fab").style.display = "none"; document.getElementById("cht").style.display = "none";
    this.showLogin();
  },
  showLogin() {
    document.getElementById("main").innerHTML =
      '<div class="lp"><div class="lc"><div class="li">🍳</div><h2>家庭点餐系统</h2><p class="ls">欢迎回家，今天想吃点什么？</p>' +
      '<div class="fg" style="text-align:left"><label>用户名</label><input class="fi" id="lu" value="管理员"></div>' +
      '<div class="fg" style="text-align:left"><label>密码</label><input class="fi" id="lp" type="password" value="123456"></div>' +
      '<button class="btn btn-primary" style="width:100%;justify-content:center" onclick="app.doLogin(lu.value,lp.value)">登录</button></div></div>';
  },
  async onLogin() {
    document.getElementById("hdr").style.display = "flex";
    document.getElementById("fab").style.display = "flex"; document.getElementById("cht").style.display = "flex";
    document.getElementById("un").textContent = "👋 " + this.user.username;
    await this.loadF(); await this.loadC(); this.bn(); this.go("menu");
  },
  bn() {
    const n = document.getElementById("nl");
    const l = [{k:"menu",l:"📋 菜单"},{k:"orders",l:"📝 我的订单"}];
    if (this.isAdmin) l.push({k:"af",l:"📦 菜品管理"},{k:"ao",l:"📊 订单管理"},{k:"au",l:"👥 用户管理"},{k:"ac",l:"🎫 优惠券"});
    n.innerHTML = l.map(x => '<a class="' + (this.page===x.k?"active":"") + '" onclick="app.go(\'' + x.k + '\')">' + x.l + '</a>').join("");
  },
  go(p) {
    this.page = p; this.bn();
    const m = {menu: this.rm, orders: this.ro, af: this.raf, ao: this.rao, au: this.rau, ac: this.rac};
    if (m[p]) m[p].call(this);
  },
  async loadF(kw, cat) {
    kw = kw||""; cat = cat||"";
    const p = new URLSearchParams(); if(kw)p.set("k",kw); if(cat)p.set("c",cat);
    const d = await API.get("/api/foods?"+p.toString());
    this.foods = {}; d.forEach(f => { this.foods[f.food_id] = f; });
    this.categories = [...new Set(d.map(f => f.category))];
  },
  async searchF() { await this.loadF(document.getElementById("sk").value, document.getElementById("sc").value); this.rm(); },
  async resetS() { document.getElementById("sk").value = ""; document.getElementById("sc").value = ""; await this.loadF(); this.rm(); },
  rm() {
    const mc = document.getElementById("main");
    let h = '<div class="fb"><input class="fi" id="sk" placeholder="🔍 搜索..." style="width:200px" onkeypress="if(event.key===\'Enter\')app.searchF()">' +
      '<select class="fs" id="sc" style="width:140px" onchange="app.searchF()"><option value="">全部分类</option>';
    this.categories.forEach(c => { h += '<option value="' + c + '">' + c + '</option>'; });
    h += '</select><button class="btn btn-primary btn-sm" onclick="app.searchF()">搜索</button><button class="btn btn-secondary btn-sm" onclick="app.resetS()">重置</button></div><div class="fg">';
    const em = {家常菜:"🍳",硬菜:"🥩",素菜:"🥬",汤品:"🍲",主食:"🍚",小吃:"🥟",饮品:"🧃",甜品:"🍰"};
    Object.values(this.foods).forEach(f => {
      h += '<div class="fc" onclick="app.a2c(' + f.food_id + ')"><div class="fe">' + (em[f.category]||"🍽️") + '</div>' +
        '<div class="fcat">' + f.category + '</div><div class="fn">' + f.food_name + '</div><div class="fp">¥' + f.price + '</div><div class="fs">库存: ' + f.stock + '</div></div>';
    });
    h += '</div>';
    if (Object.keys(this.foods).length === 0) h = '<div class="es"><div class="icon">🍽️</div><p>暂无菜品</p></div>';
    mc.innerHTML = h;
  },
  async loadC() { try { const d = await API.get("/api/cart?uid=" + this.user.user_id); this.cart = d.cart || {}; } catch(e) { this.cart = {}; } this.uC(); },
  async saveC() { await API.post("/api/cart", {user_id: this.user.user_id, cart: this.cart}); },
  a2c(fid) {
    this.cart[fid] = (this.cart[fid]||0)+1;
    const f = this.foods[fid]; if (f && this.cart[fid] > f.stock) { this.cart[fid] = f.stock; alert("库存不足！"); }
    this.uC(); this.saveC(); this.tC(true);
  },
  uC() {
    const ie = document.getElementById("ci"), te = document.getElementById("ct"), be = document.getElementById("cb");
    let h = "", sum = 0, cnt = 0;
    Object.entries(this.cart).forEach(([fid,qty]) => {
      const f = this.foods[parseInt(fid)]; if(!f)return;
      const s = f.price*qty; sum+=s; cnt+=qty;
      h += '<div class="citem"><div><div class="cin">' + f.food_name + '</div><div class="cip">¥' + f.price + ' x ' + qty + ' = ¥' + s + '</div></div>' +
        '<div class="qc"><button class="qb" onclick="app.uq(' + fid + ',-1)">−</button><span class="qn">' + qty + '</span>' +
        '<button class="qb" onclick="app.uq(' + fid + ',1)">+</button><button class="qb" style="color:var(--danger)" onclick="app.rf(' + fid + ')">×</button></div></div>';
    });
    ie.innerHTML = h || '<div class="es" style="padding:30px 0"><p>🛒 购物车是空的</p></div>';
    te.textContent = "合计: ¥" + sum; be.textContent = cnt;
  },
  uq(fid,d) { const nq = (this.cart[fid]||0)+d; if(nq<=0)delete this.cart[fid]; else { const f=this.foods[fid]; if(f&&nq>f.stock){alert("库存不足！");return;} this.cart[fid]=nq; } this.uC(); this.saveC(); },
  rf(fid) { delete this.cart[fid]; this.uC(); this.saveC(); },
  tC(o) {
    const s = document.getElementById("cs"), ov = document.getElementById("co");
    if (o===true||!s.classList.contains("open")) { s.classList.add("open"); ov.classList.add("open"); }
    else { s.classList.remove("open"); ov.classList.remove("open"); }
  },
  async co() {
    const items = Object.keys(this.cart); if (items.length===0) { alert("购物车是空的！"); return; }
    const md = await API.get("/api/member/discount?uid=" + this.user.user_id);
    const rate = md.discount_rate;
    let ot = 0; Object.entries(this.cart).forEach(([fid,qty]) => { const f=this.foods[parseInt(fid)]; if(f)ot+=f.price*qty; });
    let dt = ot * rate;
    const uc = confirm("会员折扣: " + Math.round((1-rate)*100) + "% off\\n原价: ¥" + ot + "\\n折后: ¥" + dt.toFixed(2) + "\\n\\n有优惠券吗？");
    let ft = dt;
    if (uc) {
      const code = prompt("优惠券码：");
      if (code && code.trim()) {
        try { const cr = await API.post("/api/coupons/use", {code:code.trim(), total_amount:dt}); ft = cr.discounted_total; alert("优惠券已用！减免 ¥" + cr.discount.toFixed(2)); }
        catch(e) { alert("优惠券无效: " + e.message); }
      }
    }
    if (!confirm("确认下单？\\n菜品: " + items.length + " 种\\n实付: ¥" + ft.toFixed(2))) return;
    try { const r = await API.post("/api/orders", {cart:this.cart, user_id:this.user.user_id, actual_total:ft}); alert("🎉 下单成功！订单号: " + r.order_id); this.cart={}; this.uC(); this.saveC(); this.go("orders"); }
    catch(e) { alert("失败: " + e.message); }
  },
  async ro() {
    const mc = document.getElementById("main"); mc.innerHTML = '<div style="text-align:center;padding:40px">⏳ 加载中...</div>';
    try {
      const orders = await API.get("/api/orders?uid=" + this.user.user_id);
      let h = '<h2 style="margin-bottom:16px">📝 我的订单</h2>';
      if (orders.length===0) h += '<div class="es"><div class="icon">📋</div><p>暂无订单</p></div>';
      else orders.forEach(o => {
        const sc = o.status==="待接单"?"sp":o.status==="制作中"?"sm":"sd";
        const its = o.items.map(i => i.food_name + " x" + i.quantity).join("、");
        h += '<div class="oc"><div class="oh"><span class="oi">#' + o.order_id + '</span><span class="os ' + sc + '">' + o.status + '</span></div><div class="ois">' + its + '</div><div style="display:flex;justify-content:space-between"><span>🕐 ' + o.create_time + '</span><span class="ot" style="font-weight:700;color:var(--accent)">¥' + o.total_price + '</span></div></div>';
      });
      mc.innerHTML = h;
    } catch(e) { mc.innerHTML = '<div class="es"><p>❌ 加载失败</p></div>'; }
  },
  async raf() {
    if(!this.isAdmin)return;
    const mc = document.getElementById("main"); mc.innerHTML = '<div style="text-align:center;padding:40px">⏳ 加载中...</div>';
    await this.loadF();
    let h = '<h2 style="margin-bottom:16px">📦 菜品管理</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:20px"><div class="card"><div class="ct">添加/编辑</div>' +
      '<div class="fg"><label>名称</label><input class="fi" id="afn"></div><div style="display:flex;gap:12px"><div class="fg" style="flex:1"><label>价格</label><input class="fi" id="afp" type="number"></div><div class="fg" style="flex:1"><label>库存</label><input class="fi" id="afs" type="number" value="999"></div></div>' +
      '<div class="fg"><label>分类</label><input class="fi" id="afc" placeholder="家常菜、硬菜..."></div><input type="hidden" id="afe" value=""><div style="display:flex;gap:8px"><button class="btn btn-primary" onclick="app.sf()">保存</button><button class="btn btn-secondary" onclick="app.cff()">清空</button></div></div>' +
      '<div class="card"><div class="ct">菜品列表</div><div style="max-height:500px;overflow-y:auto"><table class="dt"><thead><tr><th>名称</th><th>价格</th><th>分类</th><th>库存</th><th>操作</th></tr></thead><tbody>';
    Object.values(this.foods).forEach(f => {
      h += '<tr><td>' + f.food_name + '</td><td>¥' + f.price + '</td><td>' + f.category + '</td><td>' + f.stock + '</td>' +
        '<td class="actions"><button class="btn btn-sm btn-secondary" onclick="app.ef(' + f.food_id + ')">✏️</button>' +
        '<button class="btn btn-sm btn-danger" onclick="app.df(' + f.food_id + ')">🗑️</button></td></tr>';
    });
    h += '</tbody></table></div></div></div>'; mc.innerHTML = h;
  },
  sf() {
    const n = document.getElementById("afn").value.trim(), p = parseInt(document.getElementById("afp").value),
      s = parseInt(document.getElementById("afs").value)||999, c = document.getElementById("afc").value.trim(),
      e = document.getElementById("afe").value;
    if(!n||!p||!c){alert("请填写完整");return;}
    const d = {food_name:n,price:p,category:c,stock:s,image_path:""};
    if(e){ d.food_id=parseInt(e); API.put("/api/foods",d).then(()=>{alert("修改成功");this.cff();this.raf();}).catch(e=>alert(e.message)); }
    else { API.post("/api/foods",d).then(()=>{alert("添加成功");this.cff();this.raf();}).catch(e=>alert(e.message)); }
  },
  ef(fid) { const f=this.foods[fid]; if(!f)return; document.getElementById("afn").value=f.food_name; document.getElementById("afp").value=f.price; document.getElementById("afs").value=f.stock; document.getElementById("afc").value=f.category; document.getElementById("afe").value=fid; },
  cff() { ["afn","afp","afs","afc","afe"].forEach(id=>{const el=document.getElementById(id);if(el)el.value=id==="afs"?"999":"";}); },
  async df(fid) { if(!confirm("确定删除？"))return; try{await API.del("/api/foods?id="+fid);alert("删除成功");this.raf();}catch(e){alert(e.message);} },
  async rao() {
    if(!this.isAdmin)return; const mc=document.getElementById("main"); mc.innerHTML='<div style="text-align:center;padding:40px">⏳ 加载中...</div>';
    try {
      const oo=await API.get("/api/orders"); let h='<h2 style="margin-bottom:16px">📊 订单管理</h2><div class="fb">'+
        '<select class="fs" id="aof" style="width:140px" onchange="app.fao()"><option value="">全部</option><option value="待接单">待接单</option><option value="制作中">制作中</option><option value="已完成">已完成</option></select>'+
        '<button class="btn btn-secondary btn-sm" onclick="app.rao()">刷新</button></div>';
      oo.forEach(o=>{const sc=o.status==="待接单"?"sp":o.status==="制作中"?"sm":"sd";const its=o.items.map(i=>i.food_name+" x"+i.quantity).join("、");
        h+='<div class="oc"><div class="oh"><span class="oi">#'+o.order_id+' - '+o.username+'</span><span class="os '+sc+'" id="os_'+o.order_id+'">'+o.status+'</span></div><div class="ois">'+its+'</div>'+
        '<div style="display:flex;justify-content:space-between;margin-top:8px"><span>🕐 '+o.create_time+'</span><span style="font-weight:700;color:var(--accent)">¥'+o.total_price+'</span></div>'+
        '<div style="margin-top:8px;display:flex;gap:6px"><select class="fs" id="ns_'+o.order_id+'" style="width:120px"><option value="待接单">待接单</option><option value="制作中">制作中</option><option value="已完成">已完成</option></select>'+
        '<button class="btn btn-sm btn-primary" onclick="app.uos('+o.order_id+')">更新</button></div></div>';});
      mc.innerHTML=h;
    } catch(e){mc.innerHTML='<div class="es"><p>❌ 加载失败</p></div>';}
  },
  fao(){const v=document.getElementById("aof").value;document.querySelectorAll(".oc").forEach(c=>{c.style.display=(!v||c.querySelector(".os").textContent===v)?"":"none";});},
  async uos(oid){const ns=document.getElementById("ns_"+oid).value;try{await API.put("/api/orders/status",{order_id:oid,status:ns});const el=document.getElementById("os_"+oid);el.textContent=ns;el.className="os "+(ns==="待接单"?"sp":ns==="制作中"?"sm":"sd");alert("已更新");}catch(e){alert("失败: "+e.message);}},
  async rau(){
    if(!this.isAdmin)return;const mc=document.getElementById("main");mc.innerHTML='<div style="text-align:center;padding:40px">⏳ 加载中...</div>';
    try{const uu=await API.get("/api/users");let h='<h2 style="margin-bottom:16px">👥 用户管理</h2><div class="card" style="margin-bottom:20px"><div class="ct">添加用户</div>'+
      '<div style="display:flex;gap:12px;flex-wrap:wrap"><div class="fg" style="flex:1;min-width:150px"><label>用户名</label><input class="fi" id="aun"></div>'+
      '<div class="fg" style="flex:1;min-width:150px"><label>密码</label><input class="fi" id="aup" type="password"></div>'+
      '<div class="fg" style="display:flex;align-items:flex-end;gap:8px"><label><input type="checkbox" id="aua"> 管理员</label><button class="btn btn-primary" onclick="app.addu()">添加</button></div></div></div>'+
      '<div class="card"><div class="ct">用户列表</div><table class="dt"><thead><tr><th>ID</th><th>用户名</th><th>角色</th><th>操作</th></tr></thead><tbody>';
    uu.forEach(u=>{h+='<tr><td>'+u.user_id+'</td><td>'+u.username+'</td><td>'+(u.is_admin?'<span class="tag tag-admin">管理员</span>':'<span class="tag tag-user">用户</span>')+'</td>'+
      '<td class="actions"><button class="btn btn-sm btn-secondary" onclick="app.rp('+u.user_id+')">🔑 重置密码</button><button class="btn btn-sm btn-danger" onclick="app.du('+u.user_id+')">🗑️ 删除</button></td></tr>';});
    h+='</tbody></table></div>';mc.innerHTML=h;
    }catch(e){mc.innerHTML='<div class="es"><p>❌ 加载失败</p></div>';}
  },
  async addu(){const n=document.getElementById("aun").value.trim(),p=document.getElementById("aup").value.trim(),a=document.getElementById("aua").checked?1:0;if(!n||!p){alert("请填写完整");return;}try{await API.post("/api/users",{username:n,password:p,is_admin:a});alert("添加成功");this.rau();}catch(e){alert(e.message);}},
  async rp(uid){const p=prompt("新密码：");if(!p)return;try{await API.put("/api/users/password",{user_id:uid,new_password:p});alert("已重置");}catch(e){alert(e.message);}},
  async du(uid){if(!confirm("确定删除？"))return;try{await API.del("/api/users?id="+uid);alert("删除成功");this.rau();}catch(e){alert(e.message);}},
  rac(){document.getElementById("main").innerHTML='<h2 style="margin-bottom:16px">🎫 优惠券管理</h2><div class="card"><div class="ct">创建优惠券</div>'+
    '<div class="fg"><label>优惠码</label><input class="fi" id="acc" placeholder="如 WELCOME10"></div>'+
    '<div style="display:flex;gap:12px"><div class="fg" style="flex:1"><label>类型</label><select class="fs" id="act"><option value="percent">百分比</option><option value="fixed">固定</option></select></div>'+
    '<div class="fg" style="flex:1"><label>折扣值</label><input class="fi" id="acv" type="number"></div></div>'+
    '<div style="display:flex;gap:12px"><div class="fg" style="flex:1"><label>最低消费</label><input class="fi" id="acmin" type="number" value="0"></div>'+
    '<div class="fg" style="flex:1"><label>使用上限</label><input class="fi" id="aclim" type="number" value="1"></div></div>'+
    '<div style="display:flex;gap:12px"><div class="fg" style="flex:1"><label>有效起</label><input class="fi" id="acf" type="date"></div>'+
    '<div class="fg" style="flex:1"><label>有效止</label><input class="fi" id="acto" type="date"></div></div>'+
    '<button class="btn btn-primary" onclick="app.cc()">创建</button></div>';},
  async cc(){const code=document.getElementById("acc").value.trim(),type=document.getElementById("act").value,val=parseFloat(document.getElementById("acv").value),
    min=parseFloat(document.getElementById("acmin").value)||0,lim=parseInt(document.getElementById("aclim").value)||1,fr=document.getElementById("acf").value,to=document.getElementById("acto").value;
    if(!code||!val||!fr||!to){alert("请填写完整");return;}try{await API.post("/api/coupons",{code,discount_type:type,discount_value:val,min_amount:min,valid_from:fr,valid_to:to,usage_limit:lim});alert("创建成功");document.getElementById("acc").value="";document.getElementById("acv").value="";}catch(e){alert(e.message);}},
  tC2(){document.getElementById("cp").classList.toggle("open");},
  async sc(){
    const inp=document.getElementById("chi"),msg=inp.value.trim();if(!msg)return;inp.value="";
    const md=document.getElementById("cms");md.innerHTML+='<div class="cm user"><div class="cb">'+msg+'</div></div>';md.scrollTop=md.scrollHeight;
    try{
      const r=await API.post("/api/ai/chat",{message:msg,history:this.chatH.slice(-10),foods:this.foods});let rep="";
      if(r.action==="add_to_cart"){const f=Object.values(this.foods).find(x=>x.food_name===r.params.food_name);if(f){this.a2c(f.food_id);rep="✅ 已加 "+r.params.food_name;}else rep="❌ 没找到";}
      else if(r.action==="remove_from_cart"){const f=Object.values(this.foods).find(x=>x.food_name===r.params.food_name);if(f){delete this.cart[f.food_id];this.uC();this.saveC();rep="✅ 已移除";}else rep="❌ 没找到";}
      else if(r.action==="clear_cart"){this.cart={};this.uC();this.saveC();rep="✅ 已清空";}
      else if(r.action==="checkout"){this.tC(false);setTimeout(()=>this.co(),300);rep="✅ 提交中...";}
      else if(r.action==="show_menu"){await this.loadF(r.params.keyword,r.params.category);this.go("menu");rep="📋 已更新";}
      else if(r.action==="query_order_status"){rep="📝 看订单页";setTimeout(()=>this.go("orders"),500);}
      else rep=r.params?.text||"好的";
      md.innerHTML+='<div class="cm ai"><div class="cb">'+rep+'</div></div>';md.scrollTop=md.scrollHeight;
      this.chatH.push({role:"user",content:msg},{role:"assistant",content:JSON.stringify(r)});
    }catch(e){md.innerHTML+='<div class="cm ai"><div class="cb">❌ 出错: '+e.message+'</div></div>';}
  }
};
document.addEventListener("DOMContentLoaded",()=>app.init());
