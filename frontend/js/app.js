// ==================== API 配置 ====================
const API_BASE = 'http://localhost:8080/api';

// ==================== 全局状态 ====================
const state = {
    userId: 1,
    selectedDoctorId: null,
    selectedDate: null,
    selectedNumber: null,
    selectedDetailId: null,
    availableNumbers: [],
    records: [],
    currentPage: 'search',
    doctors: [],
    departments: []
};


// ==================== 认证相关 ====================
let authMode = 'login';

function showAuthModal(mode) {
    authMode = mode || 'login';
    document.getElementById('authModal').style.display = 'flex';
    document.getElementById('authTitle').textContent = mode === 'login' ? '登录' : '注册';
    document.getElementById('registerFields').style.display = mode === 'register' ? 'block' : 'none';
    document.getElementById('authSubmitBtn').textContent = mode === 'login' ? '登录' : '注册';
    document.getElementById('authSwitchText').innerHTML = mode === 'login'
        ? '还没有账号？<a href="javascript:void(0)" onclick="switchAuthMode()">立即注册</a>'
        : '已有账号？<a href="javascript:void(0)" onclick="switchAuthMode()">去登录</a>';
    // 清空输入
    document.querySelectorAll('#authForm input').forEach(el => el.value = '');
}

function closeAuthModal() {
    document.getElementById('authModal').style.display = 'none';
}

function switchAuthMode() {
    const newMode = authMode === 'login' ? 'register' : 'login';
    showAuthModal(newMode);
}

async function submitAuth() {
    const username = document.getElementById('authUsername').value.trim();
    const password = document.getElementById('authPassword').value.trim();
    if (!username || !password) {
        showToast('请输入用户名和密码', 'error');
        return;
    }

    const url = authMode === 'login'
        ? `${API_BASE}/auth/login`
        : `${API_BASE}/auth/register`;

    const body = { username, password };

    if (authMode === 'register') {
        body.realName = document.getElementById('authRealName').value.trim();
        body.phone = document.getElementById('authPhone').value.trim();
        body.idCard = document.getElementById('authIdCard').value.trim();
        body.age = parseInt(document.getElementById('authAge').value) || 0;
        body.gender = document.getElementById('authGender').value;
        if (!body.realName || !body.phone) {
            showToast('请填写完整注册信息', 'error');
            return;
        }
    }

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const result = await response.json();
        if (result.code === 200) {
            const data = result.data;
            // 存储 token 和用户信息
            localStorage.setItem('token', data.token);
            localStorage.setItem('userId', data.userId);
            localStorage.setItem('username', data.username);
            localStorage.setItem('realName', data.realName || username);
            // 如果是注册，存储手机和身份证（登录时这些字段可能不存在，但可额外接口获取）
            if (authMode === 'register') {
                localStorage.setItem('phone', body.phone);
                localStorage.setItem('idCard', body.idCard);
            } else {
                // 登录时可以从后端获取完整用户信息，但为简化，可让用户登录后手动补充或从注册时已有
                // 这里我们假设注册时已存储，登录时从本地读取（如果之前注册过）
                // 若没有，可提示用户完善信息
            }
            state.userId = data.userId;
            state.realName = data.realName || username;
            updateUserInfo();
            enableOperations(true);
            closeAuthModal();
            showToast(authMode === 'login' ? '登录成功' : '注册成功', 'success');
            // 刷新记录
            loadRecords();
        } else {
            showToast(result.message || '操作失败', 'error');
        }
    } catch (e) {
        console.error(e);
        showToast('网络错误', 'error');
    }
}

function updateUserInfo() {
    const userInfoEl = document.getElementById('userInfo');
    if (!userInfoEl) {
        console.error('❌ 未找到 userInfo 元素');
        return;
    }

    const token = localStorage.getItem('token');
    const username = localStorage.getItem('username');

    if (token && username) {
        userInfoEl.innerHTML = `
            <span style="margin-right:12px;">👤 ${username}</span>
            <button onclick="logout()" style="background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.3);color:#fff;padding:4px 14px;border-radius:4px;cursor:pointer;font-size:13px;">退出</button>
        `;
        state.userId = parseInt(localStorage.getItem('userId'));
        state.realName = localStorage.getItem('realName') || username;
    } else {
        userInfoEl.innerHTML = `
            <button onclick="showAuthModal('login')" style="background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.3);color:#fff;padding:4px 16px;border-radius:4px;cursor:pointer;font-size:13px;margin-right:8px;">登录</button>
            <button onclick="showAuthModal('register')" style="background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.2);color:#fff;padding:4px 16px;border-radius:4px;cursor:pointer;font-size:13px;">注册</button>
        `;
        state.userId = null;
        state.realName = null;
    }
    console.log('🔄 用户信息已更新，登录状态:', !!state.userId);
}

function enableOperations(enabled) {
    const searchBtn = document.querySelector('.search-form .btn-primary');
    if (searchBtn) {
        searchBtn.disabled = !enabled;
        searchBtn.style.opacity = enabled ? '1' : '0.5';
        searchBtn.style.cursor = enabled ? 'pointer' : 'not-allowed';
        searchBtn.title = enabled ? '' : '请先登录';
    }
    const confirmBtn = document.querySelector('.result-actions .btn-success');
    if (confirmBtn) {
        confirmBtn.disabled = !enabled;
        confirmBtn.style.opacity = enabled ? '1' : '0.5';
        confirmBtn.style.cursor = enabled ? 'pointer' : 'not-allowed';
        confirmBtn.title = enabled ? '' : '请先登录';
    }
    // 控制所有 number-item 点击（通过全局标志）
    window._operationsEnabled = enabled;
}

function logout() {
    localStorage.clear();
    state.userId = null;
    state.realName = null;
    state.phone = '';
    state.idCard = '';
    updateUserInfo();
    enableOperations(false);
    showToast('已退出', 'info');
    document.getElementById('resultSection').style.display = 'none';
    recordList.innerHTML = `<p style="color:#999;text-align:center;padding:20px;">请先登录查看记录</p>`;
}

async function init() {
    console.log('🚀 初始化开始');

    // 检查登录状态
    const token = localStorage.getItem('token');
    const userId = localStorage.getItem('userId');

    if (token && userId) {
        state.userId = parseInt(userId);
        state.realName = localStorage.getItem('realName') || '用户';
        console.log('✅ 已登录，用户ID:', state.userId);
    } else {
        // 清除无效数据
        localStorage.removeItem('token');
        localStorage.removeItem('userId');
        localStorage.removeItem('username');
        localStorage.removeItem('realName');
        localStorage.removeItem('phone');
        localStorage.removeItem('idCard');
        state.userId = null;
        state.realName = null;
        console.log('❌ 未登录');
    }

    // 🔥 关键：更新用户信息区域
    updateUserInfo();

    // 根据登录状态启用/禁用操作
    enableOperations(!!state.userId);

    // 如果未登录，延迟弹出登录框
    if (!state.userId) {
        setTimeout(() => {
            showAuthModal('login');
        }, 500);
    }

    // 日期初始化
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    datePicker.value = formatDate(tomorrow);
    state.selectedDate = datePicker.value;

    // 加载科室
    await loadDepartments();

    // 事件监听
    departmentSelect.addEventListener('change', onDepartmentChange);
    datePicker.addEventListener('change', function() {
        state.selectedDate = this.value;
        resultSection.style.display = 'none';
    });

    // 若登录则加载记录
    if (state.userId) {
        await loadRecords();
    }
    switchPage('search');
    console.log('🏥 医院挂号系统初始化完成');
}

function enableOperations(enabled) {
    const searchBtn = document.querySelector('.search-form .btn-primary');
    if (searchBtn) {
        searchBtn.disabled = !enabled;
        searchBtn.title = enabled ? '' : '请先登录';
        searchBtn.style.opacity = enabled ? '1' : '0.6';
        searchBtn.style.cursor = enabled ? 'pointer' : 'not-allowed';
    }
    // 控制确认挂号按钮（如果存在）
    const confirmBtn = document.querySelector('.result-actions .btn-success');
    if (confirmBtn) {
        confirmBtn.disabled = !enabled;
        confirmBtn.title = enabled ? '' : '请先登录';
        confirmBtn.style.opacity = enabled ? '1' : '0.6';
        confirmBtn.style.cursor = enabled ? 'pointer' : 'not-allowed';
    }
}

// 给登录按钮绑定事件（在 updateUserInfo 中已处理）
document.addEventListener('DOMContentLoaded', function() {
    // 绑定认证提交按钮
    document.getElementById('authSubmitBtn').addEventListener('click', submitAuth);
    // 回车键支持
    document.getElementById('authPassword').addEventListener('keydown', function(e) {
        if (e.key === 'Enter') submitAuth();
    });
    document.getElementById('authUsername').addEventListener('keydown', function(e) {
        if (e.key === 'Enter') submitAuth();
    });
});


// ==================== DOM 引用 ====================
const $ = id => document.getElementById(id);
const doctorSelect = $('doctorSelect');
const departmentSelect = $('departmentSelect');
const datePicker = $('datePicker');
const resultSection = $('resultSection');
const numberGrid = $('numberGrid');
const doctorInfo = $('doctorInfo');
const dateInfo = $('dateInfo');
const recordList = $('recordList');

// ==================== 工具函数 ====================
function formatDate(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function formatDateTime(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

function showToast(message, type = 'info') {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function switchPage(page) {
    state.currentPage = page;
    document.querySelectorAll('.page-content').forEach(el => el.style.display = 'none');
    if (page === 'search') {
        $('pageSearch').style.display = 'block';
    } else if (page === 'payment') {
        $('pagePayment').style.display = 'block';
    } else if (page === 'records') {
        $('pageRecords').style.display = 'block';
        loadRecords();
    }
    document.querySelectorAll('.nav-tab').forEach(el => el.classList.remove('active'));
    document.querySelector(`.nav-tab[data-page="${page}"]`)?.classList.add('active');
}

function showSearch() { switchPage('search'); }
function showRecords() { switchPage('records'); }

// ==================== 加载科室 ====================
async function loadDepartments() {
    try {
        const response = await fetch(`${API_BASE}/doctor/departments`);
        const result = await response.json();
        if (result.code === 200) {
            state.departments = result.data || [];
        } else {
            state.departments = ['心血管内科', '呼吸内科', '消化内科'];
        }
    } catch (e) {
        state.departments = ['心血管内科', '呼吸内科', '消化内科'];
    }
    renderDepartmentSelect();
}

function renderDepartmentSelect() {
    const departments = state.departments || [];
    departmentSelect.innerHTML = `
        <option value="">全部科室</option>
        ${departments.map(d => `<option value="${d}">${d}</option>`).join('')}
    `;
}

// ==================== 科室变更 ====================
async function onDepartmentChange() {
    const dept = departmentSelect.value;
    if (dept) {
        doctorSelect.innerHTML = '<option value="">加载中...</option>';
        await loadDoctorsByDepartment(dept);
    } else {
        doctorSelect.innerHTML = '<option value="">请先选择科室</option>';
        state.selectedDoctorId = null;
    }
    resultSection.style.display = 'none';
}

// ==================== 加载医生 ====================
async function loadDoctorsByDepartment(department) {
    try {
        const response = await fetch(`${API_BASE}/doctor/byDepartment?department=${encodeURIComponent(department)}`);
        const result = await response.json();
        if (result.code === 200) {
            state.doctors = result.data || [];
            renderDoctorSelect();
        } else {
            doctorSelect.innerHTML = '<option value="">加载失败</option>';
        }
    } catch (e) {
        doctorSelect.innerHTML = '<option value="">网络错误</option>';
    }
}

function renderDoctorSelect() {
    const doctors = state.doctors || [];
    if (doctors.length === 0) {
        doctorSelect.innerHTML = '<option value="">该科室暂无医生</option>';
        return;
    }
    doctorSelect.innerHTML = `
        <option value="">请选择医生</option>
        ${doctors.map(d => `<option value="${d.id}">${d.name} (${d.title || '医师'})</option>`).join('')}
    `;
}

// ==================== 查询号源 ====================
async function searchDoctors() {
    // 🔥 强制登录检查
    if (!state.userId) {
        showToast('请先登录', 'error');
        showAuthModal('login');
        return;
    }
    const doctorId = parseInt(doctorSelect.value);
    const date = datePicker.value;

    if (!doctorId || !date) {
        showToast('请选择医生和日期', 'error');
        return;
    }

    try {
        showToast('正在查询号源...', 'info');

        const response = await fetch(`${API_BASE}/register/available?doctorId=${doctorId}&date=${date}`);
        const result = await response.json();

        if (result.code === 200) {
            // 保存对象列表
            state.availableNumbers = result.data || [];
            renderNumbers(state.availableNumbers);

            const doctor = state.doctors.find(d => d.id === doctorId);
            const doctorName = doctor ? `${doctor.name} (${doctor.title || '医师'})` : '医生';
            doctorInfo.textContent = `👨‍⚕️ ${doctorName}`;
            dateInfo.textContent = `📅 ${date}`;

            document.getElementById('resultSection').style.display = 'block';
            showToast(`查询成功，共 ${state.availableNumbers.length} 个号源`, 'success');
        } else {
            showToast(result.message || '查询失败', 'error');
        }
    } catch (error) {
        console.error('查询号源失败:', error);
        showToast('网络错误，请检查后端服务', 'error');
    }
}

// ==================== 渲染号源（对象列表） ====================
function renderNumbers(numbers) {
    if (!numbers || numbers.length === 0) {
        numberGrid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 30px; color: #999;">
                😅 暂无可用号源
            </div>
        `;
        return;
    }

    // 按号序分组
    const groupMap = {};
    numbers.forEach(item => {
        const key = item.number;
        if (!groupMap[key]) groupMap[key] = [];
        groupMap[key].push(item);
    });

    const sortedKeys = Object.keys(groupMap).map(Number).sort((a, b) => a - b);

    numberGrid.innerHTML = sortedKeys.map(num => {
        const items = groupMap[num];
        const hasMorning = items.some(i => i.timeType === 1);
        const hasAfternoon = items.some(i => i.timeType === 2);

        let timeInfo = '';
        if (hasMorning && hasAfternoon) timeInfo = '🌅🌇';
        else if (hasMorning) timeInfo = '🌅';
        else if (hasAfternoon) timeInfo = '🌇';

        const detailIds = items.map(i => i.detailId).join(',');

        return `
            <div class="number-item available"
                 data-number="${num}"
                 data-detail-ids="${detailIds}"
                 onclick="selectNumber(${num}, '${detailIds}')">
                ${num}
                <span class="time-tag">${timeInfo}</span>
            </div>
        `;
    }).join('');
}

// ==================== 选择号源 ====================
function selectNumber(number, detailIds) {
        // 🔥 未登录禁止选号
        if (!state.userId) {
            showToast('请先登录', 'error');
            showAuthModal('login');
            return;
        }
    document.querySelectorAll('.number-item.selected').forEach(el => el.classList.remove('selected'));
    document.querySelectorAll('.number-item').forEach(el => {
        if (parseInt(el.dataset.number) === number) {
            el.classList.add('selected');
        }
    });

    const ids = detailIds.split(',').filter(id => id !== '').map(Number);
    let selectedDetailId = ids.length > 0 ? ids[0] : null;

    if (ids.length > 1) {
        const choices = ids.map((id, index) => {
            const item = state.availableNumbers.find(n => n.detailId === id);
            return `${index + 1}. ${item ? item.timeLabel : '未知'}`;
        }).join('\n');
        const choice = prompt(`请选择时段：\n${choices}\n\n请输入序号(1-${ids.length}):`);
        if (choice) {
            const idx = parseInt(choice) - 1;
            if (idx >= 0 && idx < ids.length) {
                selectedDetailId = ids[idx];
            }
        }
    }

    state.selectedNumber = number;
    state.selectedDetailId = selectedDetailId;

    const selectedItem = state.availableNumbers.find(n => n.detailId === selectedDetailId);
    showToast(`已选择 ${number} 号 (${selectedItem ? selectedItem.timeLabel : ''})`, 'info');
}

// ==================== 确认挂号 ====================
async function confirmRegister() {
    // 🔥 强制登录检查
    const token = localStorage.getItem('token');
    if (!token || !state.userId) {
        showToast('请先登录', 'error');
        showAuthModal('login');
        return;
    }
    if (!state.selectedNumber) {
        showToast('请先选择号源', 'error');
        return;
    }
    if (!state.selectedDetailId) {
        showToast('请选择具体的号源时段', 'error');
        return;
    }

    const realName = localStorage.getItem('realName');
    const phone = localStorage.getItem('phone');
    const idCard = localStorage.getItem('idCard');

    if (!realName || !phone || !idCard) {
        showToast('用户信息不完整，请重新登录', 'error');
        logout();
        showAuthModal('login');
        return;
    }

    const requestData = {
        detailId: state.selectedDetailId,
        userId: state.userId,
        patientName: realName,
        patientPhone: phone,
        patientIdCard: idCard
    };


    try {
        showToast('正在创建订单...', 'info');

        const lockResponse = await fetch(`${API_BASE}/register/lock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestData)
        });
        const lockResult = await lockResponse.json();

        if (lockResult.code !== 200) {
            showToast(lockResult.message || '创建订单失败', 'error');
            return;
        }

        const orderData = lockResult.data;
        state.selectedDetailId = orderData.detailId;

        // 跳转到支付页面
        showPaymentPage(orderData.orderNo, orderData);

    } catch (error) {
        console.error('创建订单失败:', error);
        showToast('网络错误，请检查后端服务', 'error');
    }
}

// ==================== 支付页面（只显示成功信息） ====================
function showPaymentPage(orderNo, data) {
    switchPage('payment');

    const expireTime = data?.expireTime ? formatDateTime(data.expireTime) : '15分钟内';
    const amount = data?.amount ? (data.amount / 100).toFixed(2) : '50.00';
    const detailId = data?.detailId;

    document.getElementById('paymentOrderNo').textContent = orderNo;
    document.getElementById('paymentAmount').textContent = `¥${amount}`;
    document.getElementById('paymentExpire').textContent = expireTime;
    document.getElementById('paymentStatus').textContent = '待支付 ⏳';
    document.getElementById('paymentStatus').className = 'badge pending';

    // 显示支付按钮并绑定事件
    const payBtn = document.querySelector('.payment-actions .btn-success');
    if (payBtn) {
        payBtn.style.display = 'block';
        payBtn.textContent = '💰 确认支付';
        payBtn.onclick = async function() {
            try {
                showToast('正在支付...', 'info');
                const payResponse = await fetch(
                    `${API_BASE}/register/pay?detailId=${detailId}&userId=${state.userId}&transactionId=TXN${Date.now()}`,
                    { method: 'POST' }
                );
                const payResult = await payResponse.json();

                if (payResult.code === 200) {
                    document.getElementById('paymentStatus').textContent = '已支付 ✅';
                    document.getElementById('paymentStatus').className = 'badge paid';
                    showToast('🎉 支付成功，挂号已完成！', 'success');
                    payBtn.style.display = 'none';
                    loadRecords();
                    setTimeout(() => switchPage('records'), 1500);
                } else {
                    showToast(payResult.message || '支付失败', 'error');
                }
            } catch (e) {
                console.error('支付失败:', e);
                showToast('网络错误', 'error');
            }
        };
    }
}

// ==================== 滑动验证码 ====================
let captchaResolve = null;
let captchaReject = null;
let captchaId = null;
let isDragging = false;
let startX = 0;
let currentX = 0;

async function showSliderCaptcha() {
    return new Promise((resolve, reject) => {
        captchaResolve = resolve;
        captchaReject = reject;
        initCaptcha();
    });
}

async function initCaptcha() {
    const modal = document.getElementById('captchaModal');
    modal.classList.add('show');

    const btn = document.getElementById('sliderBtn');
    const progress = document.getElementById('sliderProgress');
    const hint = document.getElementById('sliderHint');
    const confirmBtn = document.getElementById('captchaConfirmBtn');
    const gapMarker = document.getElementById('gapMarker');
    const bgContainer = document.getElementById('bgImageContainer');

    // 重置
    btn.style.left = '0px';
    progress.style.width = '0px';
    hint.textContent = '按住滑块拖动';
    confirmBtn.style.opacity = '0.5';
    confirmBtn.style.pointerEvents = 'none';
    confirmBtn.textContent = '验证中';
    gapMarker.style.display = 'none';

    try {
        const response = await fetch(`${API_BASE}/captcha/create`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        const result = await response.json();

        if (result.code === 200) {
            captchaId = result.data.captchaId;
            const sliderX = result.data.sliderX;
            const bgWidth = result.data.bgWidth || 280;

            window._sliderX = sliderX;
            window._bgWidth = bgWidth;

            // 🔥 显示缺口位置
            const gapMarker = document.getElementById('gapMarker');
            const bgContainer = document.getElementById('bgImageContainer');
            const containerWidth = bgContainer.offsetWidth || 320;

            // 根据滑块位置计算缺口在容器中的显示位置
            // 注意：缺口是40px宽，居中显示在目标位置
            const gapPx = (sliderX / bgWidth) * containerWidth;
            gapMarker.style.left = (gapPx - 20) + 'px';
            gapMarker.style.display = 'block';
            gapMarker.style.background = 'rgba(255, 107, 107, 0.4)';
            gapMarker.style.border = '2px dashed #ff6b6b';
            gapMarker.style.width = '40px';
            gapMarker.style.height = '100%';
            gapMarker.style.borderRadius = '4px';

            // 添加缺口位置文字提示
            document.getElementById('sliderHint').textContent = `👉 将滑块拖到红色缺口位置（约 ${sliderX}px）`;

            console.log('✅ 验证码创建成功，缺口位置:', sliderX, 'px');
        } else {
            showToast('验证码加载失败', 'error');
            closeCaptcha();
        }
    } catch (e) {
        console.error('创建验证码失败:', e);
        showToast('网络错误', 'error');
        closeCaptcha();
    }

    btn.addEventListener('mousedown', onSliderMouseDown);
    btn.addEventListener('touchstart', onSliderTouchStart);
}

function onSliderMouseDown(e) {
    isDragging = true;
    startX = e.clientX;
    document.addEventListener('mousemove', onSliderMouseMove);
    document.addEventListener('mouseup', onSliderMouseUp);
    document.getElementById('sliderHint').textContent = '拖动中...';
}

function onSliderTouchStart(e) {
    isDragging = true;
    startX = e.touches[0].clientX;
    document.addEventListener('touchmove', onSliderTouchMove);
    document.addEventListener('touchend', onSliderTouchEnd);
    document.getElementById('sliderHint').textContent = '拖动中...';
}

function onSliderMouseMove(e) {
    if (!isDragging) return;
    const track = document.getElementById('sliderTrack');
    const trackWidth = track.offsetWidth - 50;
    let offset = e.clientX - startX;
    if (offset < 0) offset = 0;
    if (offset > trackWidth) offset = trackWidth;
    currentX = offset;
    document.getElementById('sliderBtn').style.left = offset + 'px';
    document.getElementById('sliderProgress').style.width = (offset + 25) + 'px';

    // 实时计算偏差
    const bgWidth = window._bgWidth || 280;
    const percent = offset / trackWidth;
    const userX = Math.round(percent * bgWidth);
    const targetX = window._sliderX || 0;
    const diff = Math.abs(userX - targetX);

    const hint = document.getElementById('sliderHint');
    if (diff <= 10) {
        hint.textContent = '✅ 位置正确！释放鼠标验证';
        hint.style.color = '#48bb78';
    } else if (diff <= 25) {
        hint.textContent = `🟡 接近了！偏差 ${diff}px`;
        hint.style.color = '#f6ad55';
    } else {
        hint.textContent = `🔴 偏差 ${diff}px，继续拖动到红色缺口位置`;
        hint.style.color = '#fc8181';
    }
}

function onSliderTouchMove(e) {
    if (!isDragging) return;
    const track = document.getElementById('sliderTrack');
    const trackWidth = track.offsetWidth - 50;
    let offset = e.touches[0].clientX - startX;
    if (offset < 0) offset = 0;
    if (offset > trackWidth) offset = trackWidth;
    currentX = offset;
    document.getElementById('sliderBtn').style.left = offset + 'px';
    document.getElementById('sliderProgress').style.width = (offset + 25) + 'px';
}

function onSliderMouseUp() {
    finishCaptcha();
    document.removeEventListener('mousemove', onSliderMouseMove);
    document.removeEventListener('mouseup', onSliderMouseUp);
}

function onSliderTouchEnd() {
    finishCaptcha();
    document.removeEventListener('touchmove', onSliderTouchMove);
    document.removeEventListener('touchend', onSliderTouchEnd);
}

async function finishCaptcha() {
    if (!isDragging) return;
    isDragging = false;

    const track = document.getElementById('sliderTrack');
    const btn = document.getElementById('sliderBtn');
    const progress = document.getElementById('sliderProgress');
    const trackWidth = track.offsetWidth - 50;
    const bgWidth = window._bgWidth || 280;

    let offset = currentX;
    if (offset < 0) offset = 0;
    if (offset > trackWidth) offset = trackWidth;

    const percent = offset / trackWidth;
    const percentStr = percent.toFixed(6);

    const userX = Math.round(percent * bgWidth);
    const targetX = window._sliderX || 0;
    const diff = Math.abs(userX - targetX);

    console.log('滑块偏移:', offset, '百分比:', percentStr, '用户位置:', userX, '目标位置:', targetX, '差值:', diff);

    const confirmBtn = document.getElementById('captchaConfirmBtn');
    confirmBtn.textContent = '验证中...';
    document.getElementById('sliderHint').textContent = '⏳ 验证中...';

    try {
        const response = await fetch(`${API_BASE}/captcha/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                captchaId: captchaId,
                percent: percentStr
            })
        });
        const result = await response.json();

        console.log('验证结果:', result);

        let passed = false;
        if (result.code === 200) {
            if (typeof result.data === 'boolean') {
                passed = result.data;
            } else if (typeof result.data === 'string') {
                passed = result.data === 'true' || result.data === '1';
            } else if (typeof result.data === 'number') {
                passed = result.data === 1;
            }
        }

        if (passed) {
            document.getElementById('sliderHint').textContent = '✅ 验证通过！';
            confirmBtn.style.opacity = '1';
            confirmBtn.style.pointerEvents = 'auto';
            confirmBtn.textContent = '✅ 通过';
            confirmBtn.style.background = '#48bb78';

            // 🔥 先 resolve，再关闭
            if (captchaResolve) captchaResolve(true);
            setTimeout(() => {
                closeCaptcha();
            }, 300);
        } else {
            document.getElementById('sliderHint').textContent = '❌ 验证失败，请重试';
            setTimeout(() => {
                btn.style.left = '0px';
                progress.style.width = '0px';
                document.getElementById('sliderHint').textContent = '按住滑块拖动，对准红色缺口';
                confirmBtn.textContent = '验证中';
                confirmBtn.style.opacity = '0.5';
                confirmBtn.style.pointerEvents = 'none';
                initCaptcha();
            }, 800);
            if (captchaResolve) captchaResolve(false);
        }
    } catch (e) {
        console.error('验证失败:', e);
        showToast('验证失败，请重试', 'error');
        document.getElementById('sliderHint').textContent = '网络错误，请重试';
        setTimeout(() => {
            btn.style.left = '0px';
            progress.style.width = '0px';
            document.getElementById('sliderHint').textContent = '按住滑块拖动，对准红色缺口';
            initCaptcha();
        }, 1000);
        if (captchaResolve) captchaResolve(false);
    }
}

function closeCaptcha() {
    document.getElementById('captchaModal').classList.remove('show');
    document.removeEventListener('mousemove', onSliderMouseMove);
    document.removeEventListener('mouseup', onSliderMouseUp);
    document.removeEventListener('touchmove', onSliderTouchMove);
    document.removeEventListener('touchend', onSliderTouchEnd);
    // 🔥 不再主动 resolve，由调用方负责
}




// ==================== 加载挂号记录 ====================
async function loadRecords() {
    if (!state.userId) {
        recordList.innerHTML = `<p style="color:#999;text-align:center;padding:20px;">请先登录查看记录</p>`;
        return;
    }
    try {
        const response = await fetch(`${API_BASE}/register/records?userId=${state.userId}`);
        const result = await response.json();
        if (result.code === 200) {
            state.records = result.data || [];
            renderRecords(state.records);
        } else {
            recordList.innerHTML = '<p style="color:#999;text-align:center;padding:20px;">加载失败</p>';
        }
    } catch (e) {
        recordList.innerHTML = '<p style="color:#999;text-align:center;padding:20px;">网络错误</p>';
    }
}

function renderRecords(records) {
    if (!records || records.length === 0) {
        recordList.innerHTML = `
            <div style="text-align:center;padding:30px;color:#999;">
                📭 暂无挂号记录
                <br><br>
                <button class="btn btn-primary" onclick="showSearch()">去挂号</button>
            </div>
        `;
        return;
    }

    const statusMap = {
        0: { text: '空闲', class: 'cancelled' },
        1: { text: '待支付 ⏳', class: 'pending' },
        2: { text: '已挂号 ✅', class: 'paid' },
        3: { text: '已取消 ❌', class: 'cancelled' }
    };

    recordList.innerHTML = records.map(record => {
        const st = statusMap[record.status] || { text: '未知', class: '' };
        let actionButtons = '';
        if (record.status === 1) {
            actionButtons = `
                <button class="btn btn-success" style="padding:4px 12px;font-size:12px;" onclick="payForRecord(${record.id})">💳 支付</button>
            `;
        } else if (record.status === 2) {
            actionButtons = `
                <button class="btn btn-danger" style="padding:4px 12px;font-size:12px;" onclick="cancelRecord(${record.id})">✖ 取消（扣手续费）</button>
            `;
        }
        return `
            <div class="record-item" data-id="${record.id}">
                <div class="record-info">
                    <span><strong>ID:</strong> ${record.id}</span>
                    <span><strong>患者:</strong> ${record.patientName || '-'}</span>
                    <span><strong>号序:</strong> ${record.number || '-'}</span>
                    <span><strong>挂号时间:</strong> ${formatDateTime(record.createTime)}</span>
                </div>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <span class="record-status ${st.class}">${st.text}</span>
                    ${actionButtons}
                </div>
            </div>
        `;
    }).join('');
}

async function payForRecord(detailId) {
    if (!state.userId) {
        recordList.innerHTML = `<p style="color:#999;text-align:center;padding:20px;">请先登录查看记录</p>`;
        return;
    }
    try {
        showToast('正在支付...', 'info');
        const payResponse = await fetch(
            `${API_BASE}/register/pay?detailId=${detailId}&userId=${state.userId}&transactionId=TXN${Date.now()}`,
            { method: 'POST' }
        );
        const payResult = await payResponse.json();

        if (payResult.code === 200) {
            showToast('🎉 支付成功！', 'success');
            loadRecords();
        } else {
            showToast(payResult.message || '支付失败', 'error');
        }
    } catch (e) {
        console.error('支付失败:', e);
        showToast('网络错误', 'error');
    }
}

// ==================== 取消挂号 ====================
async function cancelRecord(detailId) {
    if (!state.userId) {
        recordList.innerHTML = `<p style="color:#999;text-align:center;padding:20px;">请先登录查看记录</p>`;
        return;
    }
    if (!confirm('取消将扣除10%手续费，确定取消吗？')) return;
    try {
        const response = await fetch(`${API_BASE}/register/cancel?detailId=${detailId}&userId=${state.userId}`, { method: 'POST' });
        const result = await response.json();
        if (result.code === 200) {
            showToast('✅ ' + (result.data || '取消成功'), 'success');
            loadRecords();
        } else {
            showToast(result.message || '取消失败', 'error');
        }
    } catch (e) {
        showToast('网络错误', 'error');
    }
}

// ==================== 初始化 ====================
async function init() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    datePicker.value = formatDate(tomorrow);
    state.selectedDate = datePicker.value;

    await loadDepartments();

    departmentSelect.addEventListener('change', onDepartmentChange);
    datePicker.addEventListener('change', function() {
        state.selectedDate = this.value;
        resultSection.style.display = 'none';
    });

    await loadRecords();
    switchPage('search');

    console.log('🏥 医院挂号系统初始化完成');
}

document.addEventListener('DOMContentLoaded', init);