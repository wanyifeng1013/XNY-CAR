<script setup>
import { computed } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { logout } from './api.js';

const route = useRoute();
const router = useRouter();
const isLogin = computed(() => route.path === '/login');

const navigation = [
  { to: '/', label: '数据概览', icon: '⌂' },
  { to: '/trucks', label: '车型管理', icon: '▰' },
  { to: '/leads', label: '客户线索', icon: '☎' },
  { to: '/media', label: '实拍素材', icon: '▧' },
  { to: '/chat', label: 'AI 对话', icon: '◌' },
  { to: '/settings', label: '首页配置', icon: '⚙' },
];

async function handleLogout() {
  await logout();
  router.replace('/login');
}
</script>

<template>
  <RouterView v-if="isLogin" />
  <div v-else class="admin-shell">
    <aside class="sidebar">
      <div class="brand-block">
        <div class="brand-mark">绿</div>
        <div>
          <strong>重卡智营</strong>
          <span>小程序管理后台</span>
        </div>
      </div>

      <nav class="nav-list">
        <RouterLink
          v-for="item in navigation"
          :key="item.to"
          :to="item.to"
          class="nav-item"
          :class="{ active: route.path === item.to }"
        >
          <span class="nav-icon">{{ item.icon }}</span>
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar-foot">
        <div class="sync-state"><i></i> 数据实时同步中</div>
        <button class="logout-button" @click="handleLogout">退出登录</button>
      </div>
    </aside>

    <main class="main-area">
      <header class="topbar">
        <div>
          <span class="topbar-kicker">新能源重卡获客系统</span>
          <strong>让每一条线索和每一次编辑都及时同步</strong>
        </div>
        <div class="account-chip">
          <span class="avatar">管</span>
          <span>系统管理员</span>
        </div>
      </header>
      <div class="page-content">
        <RouterView />
      </div>
    </main>
  </div>
</template>
