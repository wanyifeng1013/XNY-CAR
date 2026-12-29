<script setup>
import { onMounted, ref } from 'vue';
import { api } from '../api.js';

const form = ref(null);
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const success = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  success.value = '';
  try {
    form.value = await api('/api/admin/settings');
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

function addReason() {
  if (!form.value || form.value.homepage.reasons.length >= 6) return;
  const index = form.value.homepage.reasons.length + 1;
  form.value.homepage.reasons.push({ id: `reason_${index}`, title: '', desc: '' });
}

function removeReason(index) {
  if (form.value.homepage.reasons.length <= 1) return;
  form.value.homepage.reasons.splice(index, 1);
}

function addStat() {
  if (!form.value || form.value.homepage.stats.length >= 4) return;
  form.value.homepage.stats.push({ value: '', label: '' });
}

function removeStat(index) {
  form.value.homepage.stats.splice(index, 1);
}

async function save() {
  if (!form.value || saving.value) return;
  saving.value = true;
  error.value = '';
  success.value = '';
  try {
    form.value = await api('/api/admin/settings', { method: 'PUT', body: form.value });
    success.value = '保存成功。小程序重新进入首页、工作台或获取方案页面后会读取最新内容。';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    error.value = err.message;
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div>
    <div class="page-heading">
      <div>
        <h1>首页与品牌配置</h1>
        <p>编辑品牌介绍、首屏文案、节省测算和优势说明；保存后由小程序实时读取</p>
      </div>
      <button v-if="form" class="button" :disabled="saving" @click="save">{{ saving ? '正在保存…' : '保存并同步小程序' }}</button>
    </div>
    <div v-if="error" class="error-box">{{ error }}</div>
    <div v-if="success" class="success-box">{{ success }}</div>
    <div v-if="loading" class="card loading">正在读取首页配置…</div>

    <form v-else-if="form" class="settings-grid" @submit.prevent="save">
      <section class="card card-pad">
        <div class="settings-title"><span>01</span><div><h2>品牌信息</h2><p>显示在首页、工作台和获取方案页面</p></div></div>
        <div class="form-grid">
          <div class="field"><label>品牌全称</label><input v-model.trim="form.brand.name" class="input" /></div>
          <div class="field"><label>品牌简称</label><input v-model.trim="form.brand.shortName" class="input" /></div>
          <div class="field full"><label>品牌标语</label><input v-model.trim="form.brand.slogan" class="input" /></div>
          <div class="field full"><label>品牌说明</label><textarea v-model.trim="form.brand.tagline" class="textarea"></textarea></div>
          <div class="field full"><label>顾问服务时间</label><input v-model.trim="form.brand.serviceHours" class="input" /></div>
        </div>
      </section>

      <section class="card card-pad">
        <div class="settings-title"><span>02</span><div><h2>首屏主标题</h2><p>首页顶部两行大字，建议控制在每行 12 个字以内</p></div></div>
        <div class="form-grid">
          <div class="field full"><label>标题第一行</label><input v-model.trim="form.homepage.hero.titleLine1" class="input" /></div>
          <div class="field full"><label>标题第二行</label><input v-model.trim="form.homepage.hero.titleLine2" class="input" /></div>
        </div>
        <div class="sub-heading"><strong>首屏数据标签</strong><button v-if="form.homepage.stats.length < 4" type="button" class="text-button" @click="addStat">＋ 添加一项</button></div>
        <div v-for="(stat, index) in form.homepage.stats" :key="index" class="inline-group">
          <input v-model.trim="stat.value" class="input" placeholder="数值，例如 8 年" />
          <input v-model.trim="stat.label" class="input" placeholder="说明，例如 三电质保" />
          <button type="button" class="button button-danger button-small" @click="removeStat(index)">移除</button>
        </div>
      </section>

      <section class="card card-pad">
        <div class="settings-title"><span>03</span><div><h2>“算一笔账”卡片</h2><p>首页节约测算区的标题、金额和说明</p></div></div>
        <div class="form-grid">
          <div class="field"><label>卡片标题</label><input v-model.trim="form.homepage.calc.title" class="input" /></div>
          <div class="field"><label>提示语</label><input v-model.trim="form.homepage.calc.tag" class="input" /></div>
          <div class="field"><label>金额</label><input v-model.trim="form.homepage.calc.amount" class="input" /></div>
          <div class="field"><label>单位</label><input v-model.trim="form.homepage.calc.unit" class="input" /></div>
          <div class="field full"><label>测算说明</label><textarea v-model.trim="form.homepage.calc.desc" class="textarea"></textarea></div>
        </div>
      </section>

      <section class="card card-pad">
        <div class="settings-title"><span>04</span><div><h2>“为什么选我们”</h2><p>首页优势列表，可维护 1–6 项</p></div></div>
        <div v-for="(reason, index) in form.homepage.reasons" :key="reason.id" class="reason-editor">
          <div class="reason-index">{{ index + 1 }}</div>
          <div class="reason-fields">
            <input v-model.trim="reason.title" class="input" placeholder="优势标题" />
            <textarea v-model.trim="reason.desc" class="textarea compact-textarea" placeholder="优势说明"></textarea>
          </div>
          <button type="button" class="button button-danger button-small" :disabled="form.homepage.reasons.length <= 1" @click="removeReason(index)">移除</button>
        </div>
        <button v-if="form.homepage.reasons.length < 6" type="button" class="button button-secondary add-reason" @click="addReason">＋ 添加优势项</button>
      </section>

      <div class="settings-save">
        <span>保存后立即写入数据库，无需重新编译小程序。</span>
        <button class="button" type="submit" :disabled="saving">{{ saving ? '正在保存…' : '保存并同步小程序' }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.success-box { margin-bottom: 16px; padding: 11px 14px; border: 1px solid #b9ded5; border-radius: 10px; color: #116452; background: #e8f7f3; font-size: 13px; }
.settings-grid { display: grid; gap: 18px; }
.settings-title { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 20px; }
.settings-title > span { flex: 0 0 35px; width: 35px; height: 35px; border-radius: 10px; display: grid; place-items: center; color: var(--brand); background: #e2f3ef; font-size: 11px; font-weight: 800; }
.settings-title h2 { margin: 0 0 4px; font-size: 17px; }
.settings-title p { margin: 0; color: var(--muted); font-size: 12px; }
.sub-heading { display: flex; align-items: center; justify-content: space-between; margin: 22px 0 11px; font-size: 13px; }
.text-button { border: 0; color: var(--brand); background: transparent; font-size: 12px; font-weight: 650; }
.inline-group { display: grid; grid-template-columns: 1fr 1.3fr auto; gap: 10px; margin-top: 10px; }
.reason-editor { display: grid; grid-template-columns: 34px 1fr auto; gap: 12px; align-items: start; padding: 14px 0; border-top: 1px solid #edf2f0; }
.reason-index { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; color: white; background: var(--brand); font-size: 12px; font-weight: 700; }
.reason-fields { display: grid; gap: 9px; }
.compact-textarea { min-height: 70px; }
.add-reason { margin-top: 12px; }
.settings-save { position: sticky; bottom: 18px; padding: 14px 18px; display: flex; align-items: center; justify-content: space-between; gap: 20px; border: 1px solid #c5ddd7; border-radius: 14px; background: rgba(244,251,249,.94); box-shadow: 0 12px 35px rgba(20,67,57,.12); backdrop-filter: blur(12px); font-size: 12px; color: #49625c; }
@media (max-width: 650px) { .inline-group { grid-template-columns: 1fr; } .reason-editor { grid-template-columns: 30px 1fr; } .reason-editor > .button { grid-column: 2; justify-self: start; } .settings-save { align-items: stretch; flex-direction: column; } }
</style>
