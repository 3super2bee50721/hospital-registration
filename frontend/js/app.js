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
    } catch (error) {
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

// ==================== 根据科室加载医生 ====================
async function loadDoctorsByDepartment(department) {
    try {
        const response = await fetch(`${API_BASE}/doctor/byDepartment?department=${encodeURIComponent(department)}`);
        const result = await response.json();
        if (result.code === 200) {
            state.doctors = result.data || [];
            renderDoctorSelect();
        } else {
            doctorSelect.innerHTML = '<option value="">加载失败，请重试</option>';
        }
    } catch (error) {
        doctorSelect.innerHTML = '<option value="">网络错误，请重试</option>';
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
    const doctorId = parseInt(doctorSelect.value);
    const date = datePicker.value;
    if (!doctorId) { showToast('请先选择医生', 'error'); return; }
    if (!date) { showToast('请选择就诊日期', 'error'); return; }

    state.selectedDoctorId = doctorId;
    state.selectedDate = date;

    try {
        showToast('正在查询号源...', 'info');
        const response = await fetch(`${API_BASE}/register/available?doctorId=${doctorId}&date=${date}`);
        const result = await response.json();

        if (result.code === 200) {
            state.availableNumbers = result.data || [];
            renderNumbers(state.availableNumbers);

            const doctor = state.doctors.find(d => d.id === doctorId);
            const doctorName = doctor ? `${doctor.name} (${doctor.title || '医师'})` : '医生';
            doctorInfo.textContent = `👨‍⚕️ ${doctorName}`;
            dateInfo.textContent = `📅 ${date}`;

            resultSection.style.display = 'block';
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
    document.querySelectorAll('.number-item.selected').forEach(el => el.classList.remove('selected'));
    document.querySelectorAll('.number-item').forEach(el => {
        if (parseInt(el.dataset.number) === number) {
            el.classList.add('selected');
        }
    });

    const ids = detailIds.split(',').map(Number);
    let selectedDetailId = ids[0];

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
    if (selectedItem) {
        showToast(`已选择 ${number} 号 (${selectedItem.timeLabel})`, 'info');
    } else {
        showToast(`已选择 ${number} 号`, 'info');
    }
}

// ==================== 确认挂号 ====================
async function confirmRegister() {
    if (!state.selectedNumber) {
        showToast('请先点击选择一个号源', 'error');
        return;
    }
    if (!state.selectedDetailId) {
        showToast('请选择具体的号源时段', 'error');
        return;
    }

    const requestData = {
        detailId: state.selectedDetailId,
        userId: state.userId,
        patientName: '张三',
        patientPhone: '13800138001',
        patientIdCard: '110101199001011234'
    };

    try {
        showToast('正在挂号...', 'info');
        const response = await fetch(`${API_BASE}/register/lock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestData)
        });
        const result = await response.json();

        if (result.code === 200) {
            const orderNo = result.data?.orderNo || '未知';
            state.selectedDetailId = result.data?.detailId;
            showPaymentPage(orderNo, result.data);
            showToast('✅ 挂号成功，请完成支付', 'success');
        } else {
            showToast(result.message || '挂号失败', 'error');
        }
    } catch (error) {
        console.error('挂号失败:', error);
        showToast('网络错误，请查看控制台日志', 'error');
    }
}

// ==================== 支付页面 ====================
function showPaymentPage(orderNo, data) {
    switchPage('payment');
    const expireTime = data?.expireTime ? formatDateTime(data.expireTime) : '15分钟内';
    const amount = data?.amount ? (data.amount / 100).toFixed(2) : '50.00';
    document.getElementById('paymentOrderNo').textContent = orderNo;
    document.getElementById('paymentAmount').textContent = `¥${amount}`;
    document.getElementById('paymentExpire').textContent = expireTime;
    document.getElementById('paymentStatus').textContent = '待支付';
    document.getElementById('paymentStatus').className = 'badge pending';
}

// ==================== 支付 ====================
async function doPay() {
    const detailId = state.selectedDetailId;
    if (!detailId) {
        showToast('没有待支付的订单', 'error');
        return;
    }
    try {
        showToast('正在支付...', 'info');
        const response = await fetch(`${API_BASE}/register/pay?detailId=${detailId}&userId=${state.userId}`, { method: 'POST' });
        const result = await response.json();
        if (result.code === 200) {
            document.getElementById('paymentStatus').textContent = '已支付 ✅';
            document.getElementById('paymentStatus').className = 'badge paid';
            showToast('🎉 支付成功！', 'success');
            setTimeout(() => switchPage('records'), 1500);
        } else {
            showToast(result.message || '支付失败', 'error');
        }
    } catch (error) {
        console.error('支付失败:', error);
        showToast('网络错误', 'error');
    }
}

// ==================== 挂号记录 ====================
async function loadRecords() {
    try {
        const response = await fetch(`${API_BASE}/register/records?userId=${state.userId}`);
        const result = await response.json();
        if (result.code === 200) {
            state.records = result.data || [];
            renderRecords(state.records);
        } else {
            recordList.innerHTML = `<p style="color:#999;text-align:center;padding:20px;">加载失败</p>`;
        }
    } catch (error) {
        recordList.innerHTML = `<p style="color:#999;text-align:center;padding:20px;">加载失败，请检查网络</p>`;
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
        const status = statusMap[record.status] || { text: '未知', class: '' };
        return `
            <div class="record-item" data-id="${record.id}">
                <div class="record-info">
                    <span><strong>ID:</strong> ${record.id}</span>
                    <span><strong>患者:</strong> ${record.patientName || '-'}</span>
                    <span><strong>号序:</strong> ${record.number || '-'}</span>
                    <span><strong>挂号时间:</strong> ${formatDateTime(record.createTime)}</span>
                </div>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <span class="record-status ${status.class}">${status.text}</span>
                    ${record.status === 1 ? `
                        <button class="btn btn-success" style="padding:4px 12px;font-size:12px;" onclick="goPay(${record.id})">💳 支付</button>
                    ` : ''}
                    ${record.status === 1 || record.status === 2 ? `
                        <button class="btn btn-danger" style="padding:4px 12px;font-size:12px;" onclick="cancelRecord(${record.id})">✖ 取消</button>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function goPay(detailId) {
    state.selectedDetailId = detailId;
    const record = state.records.find(r => r.id === detailId);
    if (record) {
        showPaymentPage('ORD' + detailId, { detailId, amount: 5000, expireTime: record.lockTime });
    }
}

async function cancelRecord(detailId) {
    if (!confirm('确定要取消这个挂号吗？')) return;
    try {
        const response = await fetch(`${API_BASE}/register/cancel?detailId=${detailId}&userId=${state.userId}`, { method: 'POST' });
        const result = await response.json();
        if (result.code === 200) {
            showToast('✅ 取消成功', 'success');
            loadRecords();
        } else {
            showToast(result.message || '取消失败', 'error');
        }
    } catch (error) {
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