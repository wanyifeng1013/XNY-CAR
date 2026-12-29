import { createRouter, createWebHashHistory } from 'vue-router';
import { getToken } from './api.js';
import LoginView from './views/LoginView.vue';
import DashboardView from './views/DashboardView.vue';
import TrucksView from './views/TrucksView.vue';
import LeadsView from './views/LeadsView.vue';
import MediaView from './views/MediaView.vue';
import ChatView from './views/ChatView.vue';
import SettingsView from './views/SettingsView.vue';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: LoginView, meta: { public: true } },
    { path: '/', component: DashboardView },
    { path: '/trucks', component: TrucksView },
    { path: '/leads', component: LeadsView },
    { path: '/media', component: MediaView },
    { path: '/chat', component: ChatView },
    { path: '/settings', component: SettingsView },
  ],
});

router.beforeEach((to) => {
  const loggedIn = Boolean(getToken());
  if (!to.meta.public && !loggedIn) {
    return '/login';
  }
  if (to.path === '/login' && loggedIn) {
    return '/';
  }
  return true;
});

export default router;
