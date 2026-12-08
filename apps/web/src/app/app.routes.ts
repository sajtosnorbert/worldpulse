import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from '@/core/guards/auth.guards';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign In — WorldPulse',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('@/features/auth/login-view.component').then((m) => m.LoginViewComponent),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'rules',
  },
  {
    path: 'rules',
    title: 'Alert Rules — WorldPulse',
    canActivate: [authGuard],
    loadComponent: () =>
      import('@/features/user/rules-view.component').then((m) => m.RulesViewComponent),
  },
  {
    path: 'inbox',
    title: 'Notification Inbox — WorldPulse',
    canActivate: [authGuard],
    loadComponent: () =>
      import('@/features/user/inbox-view.component').then((m) => m.InboxViewComponent),
  },
  {
    path: 'events',
    title: 'World Events — WorldPulse',
    canActivate: [authGuard],
    loadComponent: () =>
      import('@/features/user/events-feed.component').then((m) => m.EventsFeedComponent),
  },
  {
    path: 'channels',
    title: 'Notification Channels — WorldPulse',
    canActivate: [authGuard],
    loadComponent: () =>
      import('@/features/user/channels-view.component').then((m) => m.ChannelsViewComponent),
  },
  {
    path: 'admin',
    title: 'Admin Console — WorldPulse',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('@/features/admin/admin-view.component').then((m) => m.AdminViewComponent),
  },
  {
    path: '**',
    redirectTo: 'rules',
  },
];
