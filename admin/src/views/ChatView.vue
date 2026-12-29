<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../api.js';

const messages = ref([]);
const loading = ref(true);
const error = ref('');
const groups = computed(() => {
  const map = new Map();
  messages.value.forEach((message) => {
    const key = message.clientId || 'legacy';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(message);
  });
  return Array.from(map, ([clientId, items], index) => ({
    clientId,
    label: `客户会话 ${index + 1}`,
    items,
  }));
});

function timeText(value) {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-';
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    messages.value = await api('/api/admin/chat');
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function clearAll() {
  if (!window.confirm('确定清空小程序当前的顾问聊天记录吗？此操作不可恢复。')) return;
  try {
    await api('/api/admin/chat', { method: 'DELETE' });
    messages.value = [];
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
        <h1>AI 对话记录</h1>
        <p>查看小程序内保存的选车顾问对话，并可一键清空当前会话</p>
      </div>
      <button class="button button-danger" :disabled="!messages.length" @click="clearAll">清空全部对话</button>
    </div>
    <div v-if="error" class="error-box">{{ error }}</div>
    <div v-if="loading" class="card loading">正在加载对话记录…</div>
    <div v-else-if="!messages.length" class="card empty-state"><strong>暂无对话</strong>用户在小程序咨询选车顾问后，对话会同步到这里</div>
    <div v-else class="chat-groups">
      <section v-for="group in groups" :key="group.clientId" class="card card-pad">
        <div class="group-head"><strong>{{ group.label }}</strong><code>{{ group.clientId }}</code><span>{{ group.items.length }} 条消息</span></div>
        <div class="chat-card">
          <div v-for="message in group.items" :key="message.id" class="chat-row" :class="message.role">
            <span class="chat-role">{{ message.role === 'user' ? '访客' : 'AI 顾问' }}</span>
            <div class="chat-bubble">
              <p>{{ message.text }}</p>
              <small>{{ timeText(message.ts) }}</small>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.chat-groups { display: grid; gap: 16px; }
.group-head { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
.group-head code { padding: 3px 7px; border-radius: 6px; color: #55706a; background: #edf4f2; font-size: 10px; }
.group-head span { margin-left: auto; color: var(--muted); font-size: 11px; }
.chat-card { display: grid; gap: 16px; }
.chat-row { display: flex; align-items: flex-start; gap: 11px; max-width: 82%; }
.chat-row.user { margin-left: auto; flex-direction: row-reverse; }
.chat-role { flex: 0 0 auto; margin-top: 5px; color: var(--muted); font-size: 11px; }
.chat-bubble { padding: 12px 14px; border-radius: 5px 15px 15px 15px; background: #eef6f4; color: #29453f; }
.user .chat-bubble { border-radius: 15px 5px 15px 15px; background: var(--brand); color: white; }
.chat-bubble p { margin: 0; white-space: pre-wrap; line-height: 1.65; font-size: 13px; }
.chat-bubble small { display: block; margin-top: 7px; color: #849994; font-size: 10px; }
.user .chat-bubble small { color: #c9ebe3; text-align: right; }
@media (max-width: 620px) {
  .group-head { align-items: flex-start; flex-wrap: wrap; }
  .group-head span { width: 100%; margin-left: 0; }
  .chat-row { max-width: 94%; }
}
</style>
