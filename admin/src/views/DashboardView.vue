<script setup>
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api.js';

const data = ref(null);
const loading = ref(true);
const error = ref('');

const statuses = [
  ['new', '新线索', 'blue'],
  ['contacted', '已联系', 'amber'],
  ['following', '跟进中', 'green'],
  ['won', '已成交', 'green'],
  ['lost', '已流失', 'gray'],
];

function statusLabel(value) {
  return (statuses.find((item) => item[0] === value) || ['new', '新线索'])[1];
}

function timeText(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('zh-CN', { hour12: false });
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    data.value = await api('/api/admin/dashboard');
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <h1>数据概览</h1>
        <p>查看小程序当前的数据规模与最新客户动态</p>
      </div>
      <button class="button button-secondary" @click="load">刷新数据</button>
    </div>

    <div v-if="error" class="error-box">{{ error }}</div>
    <div v-if="loading && !data" class="card loading">正在读取经营数据…</div>
    <template v-else-if="data">
      <section class="stats-grid">
        <RouterLink to="/leads" class="stat-card card">
          <span class="stat-icon green">☎</span>
          <div><small>累计客户线索</small><strong>{{ data.stats.leads }}</strong><span>查看并跟进客户 →</span></div>
        </RouterLink>
        <RouterLink to="/trucks" class="stat-card card">
          <span class="stat-icon blue">▰</span>
          <div><small>在售车型</small><strong>{{ data.stats.trucks }}</strong><span>编辑车型与参数 →</span></div>
        </RouterLink>
        <RouterLink to="/media" class="stat-card card">
          <span class="stat-icon amber">▧</span>
          <div><small>实拍素材</small><strong>{{ data.stats.media }}</strong><span>维护图片与视频 →</span></div>
        </RouterLink>
        <RouterLink to="/chat" class="stat-card card">
          <span class="stat-icon gray">◌</span>
          <div><small>顾问对话消息</small><strong>{{ data.stats.chatMessages }}</strong><span>查看 AI 对话记录 →</span></div>
        </RouterLink>
      </section>

      <section class="dashboard-grid">
        <div class="card card-pad">
          <div class="section-title-row">
            <div><h2>最新线索</h2><p>小程序访客最近提交的咨询</p></div>
            <RouterLink to="/leads" class="text-link">全部线索 →</RouterLink>
          </div>
          <div v-if="!data.recentLeads.length" class="empty-state"><strong>还没有客户线索</strong>小程序提交后会立即显示在这里</div>
          <div v-else class="recent-list">
            <RouterLink
              v-for="lead in data.recentLeads"
              :key="lead.id"
              :to="{ path: '/leads', query: { lead: lead.id } }"
              class="recent-item"
            >
              <span class="lead-avatar">{{ lead.name.slice(0, 1) }}</span>
              <div class="recent-main">
                <strong>{{ lead.name }} <em>{{ lead.phone }}</em></strong>
                <span>{{ lead.truck }} · {{ lead.need || '未填写具体需求' }}</span>
              </div>
              <div class="recent-side">
                <span class="badge blue">{{ statusLabel(lead.status) }}</span>
                <small>{{ timeText(lead.createdAt) }}</small>
              </div>
            </RouterLink>
          </div>
        </div>

        <div class="card card-pad">
          <div class="section-title-row">
            <div><h2>线索进度</h2><p>当前线索所处跟进阶段</p></div>
          </div>
          <div class="status-summary">
            <div v-for="[key, label, color] in statuses" :key="key" class="status-line">
              <span class="badge" :class="color">{{ label }}</span>
              <div class="status-bar"><i :style="{ width: `${data.stats.leads ? Math.max(3, data.leadStatus[key] / data.stats.leads * 100) : 0}%` }"></i></div>
              <strong>{{ data.leadStatus[key] || 0 }}</strong>
            </div>
          </div>
          <div class="dashboard-tip">
            <strong>编辑同步说明</strong>
            <span>后台保存后，小程序重新进入对应页面即可读取最新数据库内容。</span>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
.stat-card { padding: 20px; display: flex; align-items: center; gap: 15px; transition: .18s ease; }
.stat-card:hover { transform: translateY(-2px); border-color: #a9d2c8; box-shadow: 0 12px 30px rgba(25,62,53,.09); }
.stat-icon { width: 46px; height: 46px; border-radius: 13px; display: grid; place-items: center; font-size: 20px; }
.stat-card small { display: block; color: var(--muted); font-size: 12px; }
.stat-card strong { display: block; margin: 3px 0; font-size: 27px; color: #173b33; }
.stat-card div > span { color: #6d817b; font-size: 11px; }
.dashboard-grid { display: grid; grid-template-columns: 1.35fr .85fr; gap: 18px; }
.section-title-row { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 16px; }
.section-title-row h2 { margin: 0 0 5px; font-size: 17px; }
.section-title-row p { margin: 0; color: var(--muted); font-size: 12px; }
.text-link { color: var(--brand); font-size: 12px; font-weight: 650; }
.recent-item { display: flex; align-items: center; gap: 12px; padding: 13px 8px; margin: 0 -8px; border-top: 1px solid #edf2f0; border-radius: 10px; transition: .16s ease; }
.recent-item:hover { background: #f2f8f6; }
.lead-avatar { flex: 0 0 38px; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: #e1f1ed; color: var(--brand-dark); font-weight: 700; }
.recent-main { min-width: 0; flex: 1; }
.recent-main strong { display: block; font-size: 13px; }
.recent-main em { margin-left: 6px; color: #45615a; font-style: normal; font-weight: 500; }
.recent-main span { display: block; margin-top: 5px; color: var(--muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.recent-side { text-align: right; }
.recent-side small { display: block; margin-top: 6px; color: #93a09c; font-size: 10px; }
.status-summary { display: grid; gap: 14px; padding-top: 4px; }
.status-line { display: grid; grid-template-columns: 60px 1fr 26px; gap: 10px; align-items: center; font-size: 12px; }
.status-bar { height: 7px; overflow: hidden; background: #edf2f0; border-radius: 99px; }
.status-bar i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #55bca4, #0e7c66); }
.dashboard-tip { margin-top: 25px; padding: 14px; border-radius: 12px; background: #eff8f5; color: #42605a; font-size: 12px; line-height: 1.6; }
.dashboard-tip strong { display: block; color: #1b5c4f; margin-bottom: 3px; }
@media (max-width: 1150px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } .dashboard-grid { grid-template-columns: 1fr; } }
@media (max-width: 620px) { .stats-grid { grid-template-columns: 1fr; } }
</style>
