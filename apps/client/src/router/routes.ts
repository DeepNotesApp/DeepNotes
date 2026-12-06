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
    path: '/help',
    component: () => import('src/features/marketing/layout/HomeLayout.vue'),
    children: [
      {
        path: '',
        name: 'help',
        component: () => import('src/features/marketing/Help/Help.vue'),
      },
      {
        path: 'what-is-deepnotes',
        component: () => import('src/features/marketing/Help/HelpLayout.vue'),
        children: [
          {
            path: '',
            name: 'help/what-is-deepnotes',
            component: () =>
              import('src/features/marketing/Help/Pages/WhatIsDeepNotes.vue'),
          },
        ],
      },
      {
        path: 'creating-group',
        component: () => import('src/features/marketing/Help/HelpLayout.vue'),
        children: [
          {
            path: '',
            name: 'help/creating-group',
            component: () =>
              import('src/features/marketing/Help/Pages/CreatingGroup.vue'),
          },
        ],
      },
      {
        path: 'inviting-users',
        component: () => import('src/features/marketing/Help/HelpLayout.vue'),
        children: [
          {
            path: '',
            name: 'help/inviting-users',
            component: () =>
              import('src/features/marketing/Help/Pages/InvitingUsers.vue'),
          },
        ],
      },
      {
        path: 'joining-group',
        component: () => import('src/features/marketing/Help/HelpLayout.vue'),
        children: [
          {
            path: '',
            name: 'help/joining-group',
            component: () =>
              import('src/features/marketing/Help/Pages/JoiningGroup.vue'),
          },
        ],
      },
      {
        path: 'forgot-password',
        component: () => import('src/features/marketing/Help/HelpLayout.vue'),
        children: [
          {
            path: '',
            name: 'help/forgot-password',
            component: () =>
              import('src/features/marketing/Help/Pages/ForgotPassword.vue'),
          },
        ],
      },
      {
        path: 'offline-usage',
        component: () => import('src/features/marketing/Help/HelpLayout.vue'),
        children: [
          {
            path: '',
            name: 'help/offline-usage',
            component: () =>
              import('src/features/marketing/Help/Pages/OfflineUsage.vue'),
          },
        ],
      },
      {
        path: 'multi-page-text-search',
        component: () => import('src/features/marketing/Help/HelpLayout.vue'),
        children: [
          {
            path: '',
            name: 'help/multi-page-text-search',
            component: () =>
              import(
                'src/features/marketing/Help/Pages/MultiPageTextSearch.vue'
              ),
          },
        ],
      },
      {
        path: 'refund-policy',
        component: () => import('src/features/marketing/Help/HelpLayout.vue'),
        children: [
          {
            path: '',
            name: 'help/refund-policy',
            component: () =>
              import('src/features/marketing/Help/Pages/RefundPolicy.vue'),
          },
        ],
      },
      {
        path: 'subscription-expiration',
        component: () => import('src/features/marketing/Help/HelpLayout.vue'),
        children: [
          {
            path: '',
            name: 'help/subscription-expiration',
            component: () =>
              import(
                'src/features/marketing/Help/Pages/SubscriptionExpiration.vue'
              ),
          },
        ],
      },
      // The roadmap page was retired: old links land on the help index
      { path: 'roadmap', redirect: { name: 'help' } },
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
