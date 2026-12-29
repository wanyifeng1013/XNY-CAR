<script setup>
import { onMounted, ref } from 'vue';
import { api } from '../api.js';

const trucks = ref([]);
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const showModal = ref(false);
const editingId = ref('');
const form = ref(emptyTruck());

function emptyTruck() {
  return {
    id: '',
    model: '',
    name: '',
    category: '牵引车',
    tag: '',
    sceneTag: '',
    price: '',
    priceNote: '',
    range: '',
    rangeValue: 300,
    battery: '',
    batteryShort: '',
    powerShort: '',
    charge: '',
    power: '',
    load: '最大总重 49 吨',
    warranty: '三电质保 8 年 / 40 万公里',
    highlightsText: '',
    suitable: '',
    coverFrom: '#0f7d68',
    coverTo: '#0a3d33',
    sortOrder: 0,
  };
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    trucks.value = await api('/api/admin/trucks');
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  editingId.value = '';
  form.value = emptyTruck();
  form.value.sortOrder = trucks.value.length;
  showModal.value = true;
  error.value = '';
}

function openEdit(truck) {
  editingId.value = truck.id;
  form.value = {
    ...truck,
    highlightsText: (truck.highlights || []).join('\n'),
  };
  showModal.value = true;
  error.value = '';
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  error.value = '';
  try {
    const payload = {
      ...form.value,
      highlights: form.value.highlightsText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
    };
    delete payload.highlightsText;
    await api(editingId.value ? `/api/admin/trucks/${editingId.value}` : '/api/admin/trucks', {
      method: editingId.value ? 'PUT' : 'POST',
      body: payload,
    });
    showModal.value = false;
    await load();
  } catch (err) {
    error.value = err.message;
  } finally {
    saving.value = false;
  }
}

async function removeTruck(truck) {
  if (!window.confirm(`确定删除车型“${truck.name}”吗？小程序将不再展示这款车型。`)) return;
  try {
    await api(`/api/admin/trucks/${truck.id}`, { method: 'DELETE' });
    await load();
  } catch (err) {
    error.value = err.message;
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <h1>车型管理</h1>
        <p>新增、编辑和排序车型；保存后小程序首页、车型库、详情和顾问问答同步读取</p>
      </div>
      <button class="button" @click="openCreate">＋ 新增车型</button>
    </div>
    <div v-if="error && !showModal" class="error-box">{{ error }}</div>
    <div v-if="loading" class="card loading">正在读取车型数据…</div>
    <div v-else class="card table-wrap">
      <table class="data-table trucks-table">
        <thead>
          <tr><th>排序</th><th>车型</th><th>分类 / 标签</th><th>参考价格</th><th>续航</th><th>电池</th><th>操作</th></tr>
        </thead>
        <tbody>
          <tr v-for="truck in trucks" :key="truck.id">
            <td>{{ truck.sortOrder }}</td>
            <td>
              <div class="truck-identity">
                <span class="truck-swatch" :style="{ background: `linear-gradient(135deg, ${truck.coverFrom}, ${truck.coverTo})` }">{{ truck.model }}</span>
                <span><strong>{{ truck.name }}</strong><small>{{ truck.id }}</small></span>
              </div>
            </td>
            <td>{{ truck.category }}<span class="sub-cell">{{ truck.tag }}</span></td>
            <td class="primary-cell">{{ truck.price }}</td>
            <td>{{ truck.range }}</td>
            <td>{{ truck.batteryShort }}</td>
            <td class="actions">
              <button class="button button-secondary button-small" @click="openEdit(truck)">编辑</button>
              <button class="button button-danger button-small" @click="removeTruck(truck)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="showModal" class="modal-mask" @mousedown.self="showModal = false">
      <section class="modal">
        <header class="modal-head">
          <div><h2>{{ editingId ? '编辑车型' : '新增车型' }}</h2></div>
          <button class="modal-close" type="button" @click="showModal = false">×</button>
        </header>
        <div class="modal-body">
          <div v-if="error" class="error-box">{{ error }}</div>
          <div class="form-grid">
            <div class="field"><label>车型 ID</label><input v-model.trim="form.id" class="input" :disabled="Boolean(editingId)" placeholder="例如 x9，仅小写字母/数字" /><span class="field-hint">作为车型唯一标识，创建后不可修改</span></div>
            <div class="field"><label>车型代号</label><input v-model.trim="form.model" class="input" placeholder="例如 X9" /></div>
            <div class="field full"><label>车型名称</label><input v-model.trim="form.name" class="input" placeholder="例如 X9 纯电牵引车" /></div>
            <div class="field"><label>车型分类</label><input v-model.trim="form.category" class="input" list="truck-categories" placeholder="牵引车 / 自卸车 / 换电 / 增程" /><datalist id="truck-categories"><option value="牵引车" /><option value="自卸车" /><option value="换电" /><option value="增程" /></datalist></div>
            <div class="field"><label>车型标签</label><input v-model.trim="form.tag" class="input" placeholder="例如 长续航旗舰" /></div>
            <div class="field"><label>参考价格</label><input v-model.trim="form.price" class="input" placeholder="例如 36.8 万起" /></div>
            <div class="field"><label>列表排序</label><input v-model.number="form.sortOrder" class="input" type="number" /><span class="field-hint">数字越小越靠前</span></div>
            <div class="field full"><label>价格说明</label><input v-model.trim="form.priceNote" class="input" placeholder="补贴、金融或电池方案说明" /></div>
            <div class="field full"><label>适用场景短语</label><input v-model.trim="form.sceneTag" class="input" placeholder="展示在车型卡片上的场景标签" /></div>
            <div class="field"><label>续航文案</label><input v-model.trim="form.range" class="input" placeholder="例如 420–460 km" /></div>
            <div class="field"><label>续航数值（km）</label><input v-model.number="form.rangeValue" class="input" type="number" /></div>
            <div class="field"><label>电池参数</label><input v-model.trim="form.battery" class="input" /></div>
            <div class="field"><label>电池简称</label><input v-model.trim="form.batteryShort" class="input" /></div>
            <div class="field"><label>动力参数</label><input v-model.trim="form.power" class="input" /></div>
            <div class="field"><label>动力简称</label><input v-model.trim="form.powerShort" class="input" /></div>
            <div class="field"><label>补能说明</label><input v-model.trim="form.charge" class="input" /></div>
            <div class="field"><label>载重</label><input v-model.trim="form.load" class="input" /></div>
            <div class="field full"><label>质保</label><input v-model.trim="form.warranty" class="input" /></div>
            <div class="field full"><label>核心卖点</label><textarea v-model="form.highlightsText" class="textarea" placeholder="每行填写一条卖点，最多 8 条"></textarea><span class="field-hint">每行一条，将同步到小程序车型详情和 AI 顾问</span></div>
            <div class="field full"><label>适合工况</label><textarea v-model.trim="form.suitable" class="textarea" placeholder="说明线路、里程、补能条件和推荐人群"></textarea></div>
            <div class="field"><label>封面渐变起始色</label><input v-model.trim="form.coverFrom" class="input" type="color" /></div>
            <div class="field"><label>封面渐变结束色</label><input v-model.trim="form.coverTo" class="input" type="color" /></div>
          </div>
        </div>
        <footer class="modal-foot">
          <button class="button button-secondary" type="button" @click="showModal = false">取消</button>
          <button class="button" type="button" :disabled="saving" @click="save">{{ saving ? '正在保存…' : '保存并同步' }}</button>
        </footer>
      </section>
    </div>
  </div>
</template>

<style scoped>
.trucks-table td { white-space: nowrap; }
.truck-identity { display: flex; align-items: center; gap: 11px; }
.truck-swatch { width: 52px; height: 38px; border-radius: 9px; display: grid; place-items: center; color: white; font-size: 12px; font-weight: 800; }
.truck-identity strong { display: block; font-size: 13px; }
.truck-identity small { display: block; margin-top: 3px; color: #91a09b; font-size: 10px; }
.actions { display: flex; gap: 7px; }
input[type="color"] { padding: 4px; min-width: 80px; }
</style>
