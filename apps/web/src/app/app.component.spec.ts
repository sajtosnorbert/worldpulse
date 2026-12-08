import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('renders the WorldPulse left sidebar workspace and navigation sections', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('WorldPulse');
    expect(compiled.textContent).toContain('Alert Rules');
    expect(compiled.textContent).toContain('Notification Inbox');
    expect(compiled.textContent).toContain('Channels');
    expect(compiled.textContent).toContain('Admin Console');
  });
});
