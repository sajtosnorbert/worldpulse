import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AppStateService } from '@/core/services/app-state.service';
import { AppComponent } from './app.component';
import { routes } from './app.routes';

describe('AppComponent & Routing', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('renders the WorldPulse left sidebar workspace and navigation links', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('WorldPulse');
    expect(compiled.textContent).toContain('Alert Rules');
    expect(compiled.textContent).toContain('Notification Inbox');
    expect(compiled.textContent).toContain('Channels');
    expect(compiled.textContent).toContain('Admin Console');

    const hrefs = Array.from(compiled.querySelectorAll('aside nav a')).map((a) =>
      a.getAttribute('href'),
    );
    expect(hrefs).toEqual(['/rules', '/inbox', '/events', '/channels', '/admin']);
  });

  it('redirects root path to /rules and syncs activeSection/role across all page routes', async () => {
    const router = TestBed.inject(Router);
    const state = TestBed.inject(AppStateService);
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    await router.navigateByUrl('/');
    expect(router.url).toBe('/rules');
    expect(state.activeSection()).toBe('rules');
    expect(state.role()).toBe('user');

    for (const path of ['inbox', 'events', 'channels', 'admin'] as const) {
      await router.navigateByUrl(`/${path}`);
      fixture.detectChanges();
      expect(router.url).toBe(`/${path}`);
      expect(state.activeSection()).toBe(path);
      expect(state.role()).toBe(path === 'admin' ? 'admin' : 'user');
    }

    await router.navigateByUrl('/unknown-section');
    expect(router.url).toBe('/rules');
    expect(state.activeSection()).toBe('rules');
  });
});
