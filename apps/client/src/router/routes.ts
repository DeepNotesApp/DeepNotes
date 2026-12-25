import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('src/features/marketing/Index/Index.vue'),
      },
    ],
  },

  {
    path: '/login',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    meta: { requiresGuest: true },
    children: [
      {
        path: '',
        name: 'login',
        component: () => import('src/features/auth/login/Login.vue'),
      },
    ],
  },

  {
    path: '/register',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    meta: { requiresGuest: true },
    children: [
      {
        path: '',
        name: 'register',
        component: () => import('src/features/auth/Register.vue'),
      },
    ],
  },

  {
    path: '/finish-registration',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    meta: { requiresGuest: true },
    children: [
      {
        path: '',
        name: 'finish-registration',
        component: () => import('src/features/auth/FinishRegistration.vue'),
      },
    ],
  },

  {
    path: '/verify-email/:code',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'verify-email',
        component: () => import('src/features/auth/VerifyEmail.vue'),
      },
    ],
  },

  // For who cannot log in: the links in the mails lead to the other two
  {
    path: '/delete-account',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'delete-account',
        component: () => import('src/features/auth/DeleteAccountRequest.vue'),
      },
      {
        path: 'confirm',
        name: 'delete-account/confirm',
        component: () => import('src/features/auth/DeleteAccountLink.vue'),
      },
      {
        path: 'keep',
        name: 'delete-account/keep',
        component: () => import('src/features/auth/DeleteAccountLink.vue'),
      },
    ],
  },

  {
    path: '/pricing',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'pricing',
        component: () => import('src/features/marketing/Pricing/Pricing.vue'),
      },
    ],
  },

  {
    path: '/articles',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: 'comparing-obsidian',
        component: () =>
          import('src/features/marketing/Articles/ComparingObsidian.vue'),
        name: 'articles/comparing-obsidian',
      },
    ],
  },

  {
    path: '/compare',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'compare',
        component: () => import('src/features/marketing/Compare/Compare.vue'),
      },
    ],
  },

  {
    path: '/limits',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'limits',
        component: () => import('src/features/marketing/Limits/Limits.vue'),
      },
    ],
  },

  // Tells people who follow old links that the other apps were discontinued
  {
    path: '/download',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'download',
        component: () => import('src/features/marketing/Download/Download.vue'),
      },
    ],
  },

  {
    path: '/whitepaper',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'whitepaper',
        component: () =>
          import('src/features/marketing/Whitepaper/Whitepaper.vue'),
      },
    ],
  },

  {
    path: '/privacy-policy',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'privacy-policy',
        component: () =>
          import('src/features/marketing/PrivacyPolicy/PrivacyPolicy.vue'),
      },
    ],
  },
  {
    path: '/terms-of-service',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'terms-of-service',
        component: () =>
          import('src/features/marketing/TermsOfService/TermsOfService.vue'),
      },
    ],
  },

  {
    path: '/subscribed',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'subscribed',
        component: () => import('src/features/account/Subscribed.vue'),
      },
    ],
  },

  {
    path: '/account',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        component: () => import('src/features/account/Account.vue'),
        children: [
          {
            path: 'general',
            name: 'account/general',
            component: () => import('src/features/account/General/General.vue'),
          },
          {
            path: 'billing',
            name: 'account/billing',
            component: () => import('src/features/account/Billing/Billing.vue'),
          },
          {
            path: 'security',
            name: 'account/security',
            component: () =>
              import('src/features/account/Security/Security.vue'),
          },
        ],
      },
    ],
  },

  {
    path: '/groups/:groupId',
    component: () => import('src/layouts/PagesLayout/PagesLayout.vue'),
    children: [
      {
        path: '',
        name: 'group',
        component: () => import('src/features/pages/view/Group.vue'),
      },
    ],
  },

  {
    path: '/pages',
    name: 'pages',
    component: () => import('src/features/pages/view/Pages.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/pages/:pageId',
    component: () => import('src/layouts/PagesLayout/PagesLayout.vue'),
    children: [
      {
        path: '',
        name: 'page',
        component: () => import('src/features/pages/view/Page.vue'),
      },
    ],
  },

  // Always leave this as last one,
  // but you can also remove it
  {
    path: '/:catchAll(.*)*',
    component: () => import('src/pages/ErrorNotFound.vue'),
  },
];

export default routes;
