<script setup>
import { onMounted, ref } from 'vue';
import { api } from '../api.js';

const media = ref([]);
const imageInput = ref(null);
const videoInput = ref(null);
const selectedFiles = ref([]);
const title = ref('');
const loading = ref(true);
const uploading = ref(false);
const uploadProgress = ref('');
const error = ref('');

function timeText(value) {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-';
}

function sizeText(bytes) {
  if (!bytes) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.ceil(bytes / 1024)} KB`;
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    media.value = await api('/api/admin/media');
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

function onFiles(event, expectedKind) {
  const files = Array.from(event.target.files || []);
  const invalid = files.find((file) => {
    const isVideo = String(file.type || '').startsWith('video/') || /\.(mp4|mov|m4v|3gp)$/i.test(file.name);
    return expectedKind === 'video' ? !isVideo : isVideo;
  });
  if (invalid) {
    error.value = expectedKind === 'video' ? '请选择题材类型为视频的文件' : '这里只能选择图片文件';
    selectedFiles.value = [];
    event.target.value = '';
    return;
  }
  error.value = '';
  selectedFiles.value = files;
}

function clearSelection() {
  selectedFiles.value = [];
  title.value = '';
  if (imageInput.value) imageInput.value.value = '';
  if (videoInput.value) videoInput.value.value = '';
}

async function upload() {
  if (!selectedFiles.value.length || uploading.value) return;
  uploading.value = true;
  error.value = '';
  let success = 0;
  try {
    for (let i = 0; i < selectedFiles.value.length; i += 1) {
      const file = selectedFiles.value[i];
      uploadProgress.value = `正在上传 ${i + 1} / ${selectedFiles.value.length}：${file.name}`;
      const form = new FormData();
      form.append('file', file, file.name);
      form.append('title', title.value.trim() || file.name.replace(/\.[^.]+$/, ''));
      form.append('originalName', file.name);
      await api('/api/admin/media', { method: 'POST', body: form });
      success += 1;
    }
    clearSelection();
    await load();
    window.alert(`已上传 ${success} 个素材，小程序首页已同步。`);
  } catch (err) {
    error.value = success ? `已上传 ${success} 个，后续文件失败：${err.message}` : err.message;
    if (success) await load();
  } finally {
    uploading.value = false;
    uploadProgress.value = '';
  }
}

async function remove(item) {
  if (!window.confirm(`确定删除素材“${item.title || item.originalName || item.id}”吗？`)) return;
  try {
    await api(`/api/admin/media/${item.id}`, { method: 'DELETE' });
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
        <h1>实拍素材</h1>
        <p>上传和管理小程序首页展示的现场图片、视频，单个图片不超过 10MB、视频不超过 50MB</p>
      </div>
      <button class="button button-secondary" @click="load">刷新素材</button>
    </div>
    <div v-if="error" class="error-box">{{ error }}</div>

    <section class="card card-pad upload-card">
      <div class="upload-copy"><strong>上传新素材</strong><span>支持 JPG、PNG、WebP、MP4、MOV，可一次选择多个文件</span></div>
      <div class="upload-form">
        <div class="picker-actions">
          <button type="button" class="button pick-button" @click="videoInput?.click()">选择视频</button>
          <button type="button" class="button button-secondary pick-button" @click="imageInput?.click()">选择图片</button>
          <input ref="videoInput" class="file-input-hidden" type="file" accept="video/*" multiple @change="onFiles($event, 'video')" />
          <input ref="imageInput" class="file-input-hidden" type="file" accept="image/*" multiple @change="onFiles($event, 'image')" />
        </div>
        <input v-model.trim="title" class="input" placeholder="素材标题（可不填，默认使用文件名）" />
        <button class="button" :disabled="!selectedFiles.length || uploading" @click="upload">{{ uploading ? '上传中…' : '上传并同步' }}</button>
      </div>
      <div v-if="uploading" class="upload-progress">{{ uploadProgress }}</div>
      <div v-if="selectedFiles.length && !uploading" class="selected-files">已选择 {{ selectedFiles.length }} 个文件：{{ selectedFiles.map((file) => file.name).join('、') }}</div>
    </section>

    <div v-if="loading" class="card loading">正在读取素材…</div>
    <div v-else-if="!media.length" class="card empty-state"><strong>还没有实拍素材</strong>上传车辆实拍、交付现场后，小程序首页会立即展示</div>
    <section v-else class="media-grid">
      <article v-for="item in media" :key="item.id" class="media-card card">
        <div class="media-preview">
          <img v-if="item.type === 'image'" :src="item.fileUrl" :alt="item.title || item.originalName" />
          <video v-else :src="item.fileUrl" :poster="item.posterUrl || undefined" controls preload="metadata"></video>
          <span class="media-type">{{ item.type === 'video' ? '视频' : '图片' }}</span>
        </div>
        <div class="media-info">
          <div><strong>{{ item.title || item.originalName || '未命名素材' }}</strong><small>{{ sizeText(item.size) }} · {{ timeText(item.createdAt) }}</small></div>
          <button class="button button-danger button-small" @click="remove(item)">删除</button>
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.upload-card { margin-bottom: 22px; }
.upload-copy strong { display: block; margin-bottom: 5px; font-size: 15px; }
.upload-copy span { color: var(--muted); font-size: 12px; }
.upload-form { display: grid; grid-template-columns: minmax(210px, 1.1fr) minmax(220px, 1fr) auto; gap: 12px; align-items: center; margin-top: 17px; }
.picker-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.pick-button { padding-left: 10px; padding-right: 10px; white-space: nowrap; }
.file-input-hidden { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; pointer-events: none; }
.upload-progress, .selected-files { margin-top: 12px; color: var(--brand-dark); font-size: 12px; }
.media-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 17px; }
.media-card { overflow: hidden; }
.media-preview { position: relative; height: 210px; background: #e8efed; }
.media-preview img, .media-preview video { width: 100%; height: 100%; object-fit: cover; display: block; }
.media-type { position: absolute; left: 10px; top: 10px; padding: 4px 8px; border-radius: 999px; color: white; background: rgba(8,49,42,.72); font-size: 10px; }
.media-info { padding: 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.media-info strong { display: block; max-width: 240px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 13px; }
.media-info small { display: block; margin-top: 5px; color: var(--muted); font-size: 10px; }
@media (max-width: 1100px) { .media-grid { grid-template-columns: repeat(2, 1fr); } .upload-form { grid-template-columns: 1fr 1fr; } .upload-form > .button { grid-column: 1 / -1; } }
@media (max-width: 650px) { .media-grid, .upload-form { grid-template-columns: 1fr; } }
</style>
