<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { login } from '../api.js';

const router = useRouter();
const username = ref('admin');
const password = ref('');
const error = ref('');
const loading = ref(false);

async function submit() {
  if (loading.value) return;
  error.value = '';
  loading.value = true;
  try {
    await login(username.value, password.value);
    router.replace('/');
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="login-page">
    <section class="login-hero">
      <span class="eyebrow">EV TRUCK · OPERATIONS</span>
      <h1>把车型、内容和客户线索，放进同一个工作台。</h1>
      <p>后台修改会直接写入小程序正在使用的数据库，无需重新发布前端页面即可同步展示。</p>
      <div class="login-points">
        <span>车型实时更新</span>
        <span>线索跟进管理</span>
        <span>素材统一维护</span>
      </div>
    </section>

    <section class="login-panel">
      <div class="login-card">
        <h2>管理员登录</h2>
        <p>登录后管理小程序内的业务数据与展示内容</p>
        <div v-if="error" class="error-box">{{ error }}</div>
        <form @submit.prevent="submit">
          <div class="field">
            <label for="username">管理员账号</label>
            <input id="username" v-model.trim="username" class="input" autocomplete="username" placeholder="请输入账号" />
          </div>
          <div class="field">
            <label for="password">密码</label>
            <input id="password" v-model="password" class="input" type="password" autocomplete="current-password" placeholder="请输入密码" />
          </div>
          <button class="button" type="submit" :disabled="loading">{{ loading ? '正在登录…' : '进入管理后台' }}</button>
        </form>
        <div class="login-note">首次使用请查看项目 README 中的默认账号，并在上线前通过 <code>server/.env</code> 修改密码。</div>
      </div>
    </section>
  </div>
</template>
