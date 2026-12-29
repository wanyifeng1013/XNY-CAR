<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';

const route = useRoute();
const leads = ref([]);
const loading = ref(true);
const error = ref('');
const keyword = ref('');
const statusFilter = ref('');
const showModal = ref(false);
const saving = ref(false);
const current = ref(null);
const editStatus = ref('new');
const editRemark = ref('');

const statuses = [
  { value: 'new', label: '新线索', color: 'blue' },
  { value: 'contacted', label: '已联系', color: 'amber' },
  { value: 'following', label: '跟进中', color: 'green' },
  { value: 'won', label: '已成交', color: 'green' },
  { value: 'lost', label: '已流失', color: 'gray' },
];

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase();
  return leads.value.filter((lead) => {
    const matchStatus = !statusFilter.value || lead.status === statusFilter.value;
    const matchText = !text || [lead.name, lead.phone, lead.truck, lead.need, lead.source]
      .some((value) => String(value || '').toLowerCase().includes(text));
    return matchStatus && matchText;
  });
});

function statusInfo(value) {
  return statuses.find((item) => item.value === value) || statuses[0];
}

function timeText(value) {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-';
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    leads.value = await api('/api/admin/leads');
    const targetId = String(route.query.lead || '');
    if (targetId) {
      const target = leads.value.find((item) => item.id === targetId);
      if (target) openEdit(target);
    }
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

function openEdit(lead) {
  current.value = lead;
  editStatus.value = lead.status || 'new';
  editRemark.value = lead.remark || '';
  showModal.value = true;
  error.value = '';
}

async function save() {
  if (!current.value || saving.value) return;
  saving.value = true;
  error.value = '';
  try {
    await api(`/api/admin/leads/${current.value.id}`, {
      method: 'PATCH',
      body: { status: editStatus.value, remark: editRemark.value },
    });
    showModal.value = false;
    await load();
  } catch (err) {
    error.value = err.message;
  } finally {
    saving.value = false;
  }
}

async function removeLead(lead) {
  if (!window.confirm(`确定删除“${lead.name}”的客户线索吗？删除后不可恢复。`)) return;
  try {
    await api(`/api/admin/leads/${lead.id}`, { method: 'DELETE' });
    await load();
  } catch (err) {
    error.value = err.message;
  }
}

async function copyPhone(phone) {
  try {
    await navigator.clipboard.writeText(phone);
  } catch (_) {
    const input = document.createElement('textarea');
    input.value = phone;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <h1>客户线索</h1>
        <p>统一查看小程序留资，记录跟进状态与备注；每次修改都会写入同一个数据库</p>
      </div>
      <button class="button button-secondary" @click="load">刷新线索</button>
    </div>
    <div v-if="error && !showModal" class="error-box">{{ error }}</div>

    <div class="card card-pad">
      <div class="toolbar lead-toolbar">
        <input v-model="keyword" class="input search-input" placeholder="搜索姓名、手机号、车型或需求" />
        <select v-model="statusFilter" class="select status-select">
          <option value="">全部状态</option>
          <option v-for="item in statuses" :key="item.value" :value="item.value">{{ item.label }}</option>
        </select>
        <span class="result-count">共 {{ filtered.length }} 条</span>
      </div>

      <div v-if="loading" class="loading">正在加载客户线索…</div>
      <div v-else-if="!filtered.length" class="empty-state"><strong>{{ leads.length ? '没有符合条件的线索' : '还没有客户线索' }}</strong>{{ leads.length ? '换个关键词或状态试试' : '客户在小程序提交方案后会立即出现在这里' }}</div>
      <div v-else class="table-wrap">
        <table class="data-table">
          <thead><tr><th>客户</th><th>意向车型</th><th>需求 / 来源</th><th>状态</th><th>提交时间</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="lead in filtered" :key="lead.id" class="lead-row" @click="openEdit(lead)">
              <td><strong class="primary-cell">{{ lead.name }}</strong><button class="phone-link" title="复制手机号" @click="copyPhone(lead.phone)">{{ lead.phone }}</button></td>
              <td>{{ lead.truck }}</td>
              <td><span class="need-text">{{ lead.need || '未填写具体需求' }}</span><span class="sub-cell">来源：{{ lead.source }}</span></td>
              <td><span class="badge" :class="statusInfo(lead.status).color">{{ statusInfo(lead.status).label }}</span><span v-if="lead.remark" class="remark-preview">{{ lead.remark }}</span></td>
              <td>{{ timeText(lead.createdAt) }}<span class="sub-cell" v-if="lead.updatedAt !== lead.createdAt">更新于 {{ timeText(lead.updatedAt) }}</span></td>
              <td class="actions"><button class="button button-secondary button-small" @click.stop="openEdit(lead)">跟进</button><button class="button button-danger button-small" @click.stop="removeLead(lead)">删除</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="showModal" class="modal-mask" @mousedown.self="showModal = false">
      <section class="modal small-modal">
        <header class="modal-head"><h2>客户跟进</h2><button class="modal-close" @click="showModal = false">×</button></header>
        <div v-if="current" class="modal-body">
          <div v-if="error" class="error-box">{{ error }}</div>
          <div class="lead-summary">
            <div><small>客户</small><strong>{{ current.name }}</strong></div>
            <div><small>手机号</small><strong>{{ current.phone }}</strong></div>
            <div><small>意向车型</small><strong>{{ current.truck }}</strong></div>
            <div><small>来源</small><strong>{{ current.source }}</strong></div>
          </div>
          <div class="field"><label>跟进状态</label><select v-model="editStatus" class="select"><option v-for="item in statuses" :key="item.value" :value="item.value">{{ item.label }}</option></select></div>
          <div class="field"><label>跟进备注</label><textarea v-model="editRemark" class="textarea" maxlength="500" placeholder="记录电话沟通结果、试驾安排、报价方案等"></textarea><span class="field-hint">最多 500 个字</span></div>
        </div>
        <footer class="modal-foot"><button class="button button-secondary" @click="showModal = false">取消</button><button class="button" :disabled="saving" @click="save">{{ saving ? '正在保存…' : '保存跟进记录' }}</button></footer>
      </section>
    </div>
  </div>
</template>

<style scoped>
.lead-toolbar { margin-bottom: 8px; }
.search-input { max-width: 360px; }
.status-select { width: 140px; }
.result-count { margin-left: auto; color: var(--muted); font-size: 12px; }
.phone-link { display: block; margin-top: 4px; padding: 0; border: 0; color: var(--brand); background: none; font-size: 12px; }
.need-text { display: block; max-width: 260px; line-height: 1.5; }
.remark-preview { display: block; max-width: 180px; margin-top: 5px; color: var(--muted); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.actions { display: flex; gap: 6px; }
.lead-row { cursor: pointer; }
.lead-row:hover td { background: #f5faf8; }
.small-modal { width: min(620px, 100%); }
.lead-summary { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 18px; padding: 15px; border-radius: 12px; background: #f1f7f5; }
.lead-summary div { display: grid; gap: 4px; }
.lead-summary small { color: var(--muted); font-size: 11px; }
.lead-summary strong { font-size: 13px; }
.modal-body .field + .field { margin-top: 16px; }
@media (max-width: 650px) { .lead-summary { grid-template-columns: 1fr; } .result-count { width: 100%; margin-left: 0; } }
</style>
