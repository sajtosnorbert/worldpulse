import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from '@/core/interceptors/auth.interceptor';
import { AppStateService } from '@/core/services/app-state.service';
import { AuthService } from '@/core/services/auth.service';
import { ZardSonnerService } from '@/shared/components/sonner';
import { safeExternalUrl } from '@/shared/ui/ui-helpers';
import { AppComponent } from './app.component';
import { routes } from './app.routes';

describe('AppComponent, Auth Guards & Routing', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('redirects unauthenticated visitors to /login with redirect query param', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    await router.navigateByUrl('/channels');
    expect(router.url).toBe('/login?redirect=%2Fchannels');
  });

  it('blocks non-admin subscribers from /admin and renders user sidebar links', async () => {
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    auth.persistSession('tok-alex', {
      id: 'user-demo-1',
      email: 'alex@worldpulse.dev',
      name: 'Alex Rivera',
      title: 'Risk & Seismic Analyst',
      role: 'user',
      initials: 'AR',
    });

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('WorldPulse');
    expect(compiled.textContent).toContain('Alex Rivera');
    const hrefs = Array.from(compiled.querySelectorAll('aside nav a')).map((a) =>
      a.getAttribute('href'),
    );
    expect(hrefs).toEqual(['/rules', '/inbox', '/events', '/channels']);

    await router.navigateByUrl('/admin');
    expect(router.url).toBe('/rules');
  });

  it('allows Ops Admin into /admin and syncs activeSection across all 5 routes', async () => {
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const state = TestBed.inject(AppStateService);

    auth.persistSession('tok-admin', {
      id: 'user-admin-1',
      email: 'admin@worldpulse.dev',
      name: 'Ops Admin',
      title: 'Platform Operations',
      role: 'admin',
      initials: 'OP',
    });

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const hrefs = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('aside nav a'),
    ).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['/rules', '/inbox', '/events', '/channels', '/admin']);

    for (const path of ['rules', 'inbox', 'events', 'channels', 'admin'] as const) {
      await router.navigateByUrl(`/${path}`);
      fixture.detectChanges();
      expect(router.url).toBe(`/${path}`);
      expect(state.activeSection()).toBe(path);
    }

    await router.navigateByUrl('/unknown-section');
    expect(router.url).toBe('/rules');
  });

  it('applies saved per-user theme on init and persists theme toggles via PATCH /api/auth/preferences', () => {
    const auth = TestBed.inject(AuthService);
    const state = TestBed.inject(AppStateService);
    const httpMock = TestBed.inject(HttpTestingController);

    auth.persistSession('tok-alex', {
      id: 'user-demo-1',
      email: 'alex@worldpulse.dev',
      name: 'Alex Rivera',
      title: 'Risk & Seismic Analyst',
      role: 'user',
      initials: 'AR',
      theme: 'light',
    });

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(state.theme()).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBeFalse();

    state.toggleTheme();
    expect(state.theme()).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBeTrue();

    const prefReq = httpMock.expectOne('/api/auth/preferences');
    expect(prefReq.request.method).toBe('PATCH');
    expect(prefReq.request.body).toEqual({ theme: 'dark' });
    prefReq.flush({ ...auth.user()!, theme: 'dark' });
  });

  it('sends Authorization Bearer token on POST /api/auth/logout before clearing local session', async () => {
    const auth = TestBed.inject(AuthService);
    const httpMock = TestBed.inject(HttpTestingController);

    auth.persistSession('tok-signout', {
      id: 'user-demo-1',
      email: 'alex@worldpulse.dev',
      name: 'Alex Rivera',
      title: 'Risk & Seismic Analyst',
      role: 'user',
      initials: 'AR',
    });

    const logoutPromise = auth.logout(false);

    const logoutReq = httpMock.expectOne('/api/auth/logout');
    expect(logoutReq.request.method).toBe('POST');
    expect(logoutReq.request.headers.get('Authorization')).toBe('Bearer tok-signout');
    logoutReq.flush({ ok: true });

    await logoutPromise;
    expect(auth.token()).toBeNull();
    expect(auth.isAuthenticated()).toBeFalse();
  });

  it('dispatches all notification kinds through ZardSonnerService', () => {
    const state = TestBed.inject(AppStateService);
    const sonner = TestBed.inject(ZardSonnerService);

    const successSpy = spyOn(sonner, 'success').and.returnValue('id-1');
    const errorSpy = spyOn(sonner, 'error').and.returnValue('id-2');
    const warningSpy = spyOn(sonner, 'warning').and.returnValue('id-3');
    const infoSpy = spyOn(sonner, 'info').and.returnValue('id-4');
    const dismissSpy = spyOn(sonner, 'dismiss');

    state.notify('success', 'Rule saved');
    state.notify('error', 'Request failed');
    state.notify('warning', 'Cooldown active');
    state.notify('info', 'Marked as read');
    state.dismissToast('id-1');

    expect(successSpy).toHaveBeenCalledWith('Rule saved');
    expect(errorSpy).toHaveBeenCalledWith('Request failed');
    expect(warningSpy).toHaveBeenCalledWith('Cooldown active');
    expect(infoSpy).toHaveBeenCalledWith('Marked as read');
    expect(dismissSpy).toHaveBeenCalledWith('id-1');
  });

  it('safeExternalUrl allows only http(s) URLs and rejects javascript:/data: schemes', () => {
    expect(safeExternalUrl('https://earthquake.usgs.gov/event/1')).toBe(
      'https://earthquake.usgs.gov/event/1',
    );
    expect(safeExternalUrl('http://example.com/news')).toBe('http://example.com/news');
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('data:text/html,<h1>x</h1>')).toBeNull();
    expect(safeExternalUrl('')).toBeNull();
    expect(safeExternalUrl(null)).toBeNull();
  });
});
