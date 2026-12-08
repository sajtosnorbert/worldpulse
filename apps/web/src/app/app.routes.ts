import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'rules',
  },
  {
    path: 'rules',
    title: 'Alert Rules — WorldPulse',
    loadComponent: () =>
      import('@/features/user/rules-view.component').then((m) => m.RulesViewComponent),
  },
  {
    path: 'inbox',
    title: 'Notification Inbox — WorldPulse',
    loadComponent: () =>
      import('@/features/user/inbox-view.component').then((m) => m.InboxViewComponent),
  },
  {
    path: 'events',
    title: 'World Events — WorldPulse',
    loadComponent: () =>
      import('@/features/user/events-feed.component').then((m) => m.EventsFeedComponent),
  },
  {
    path: 'channels',
    title: 'Notification Channels — WorldPulse',
    loadComponent: () =>
      import('@/features/user/channels-view.component').then((m) => m.ChannelsViewComponent),
  },
  {
    path: 'admin',
    title: 'Admin Console — WorldPulse',
    loadComponent: () =>
      import('@/features/admin/admin-view.component').then((m) => m.AdminViewComponent),
  },
  {
    path: '**',
    redirectTo: 'rules',
  },
];
