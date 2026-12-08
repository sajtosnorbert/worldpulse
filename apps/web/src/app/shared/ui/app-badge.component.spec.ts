import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { DeliveryStatus } from '@world-alert/shared';
import { DeliveryStatusBadgeComponent } from './app-badge.component';
import { SeverityBadgeComponent } from './severity-badge.component';

@Component({
  standalone: true,
  imports: [SeverityBadgeComponent, DeliveryStatusBadgeComponent],
  template: `
    <div class="flex items-center gap-2">
      <app-severity-badge severity="critical" />
      <app-delivery-status-badge [status]="status()" />
    </div>
  `,
})
class BadgeAlignmentHostComponent {
  readonly status = signal<DeliveryStatus>('sent');
}

describe('Reusable Badge Components', () => {
  it('renders both severity and delivery status badges with consistent flex host alignment and h-5 sizing', async () => {
    await TestBed.configureTestingModule({
      imports: [BadgeAlignmentHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(BadgeAlignmentHostComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const sevHost = el.querySelector('app-severity-badge') as HTMLElement;
    const statusHost = el.querySelector('app-delivery-status-badge') as HTMLElement;

    expect(sevHost.classList.contains('inline-flex')).toBeTrue();
    expect(sevHost.classList.contains('items-center')).toBeTrue();
    expect(statusHost.classList.contains('inline-flex')).toBeTrue();
    expect(statusHost.classList.contains('items-center')).toBeTrue();

    const zBadges = Array.from(el.querySelectorAll('z-badge'));
    expect(zBadges.length).toBe(2);
    for (const badge of zBadges) {
      expect(badge.classList.contains('h-5')).toBeTrue();
      expect(badge.classList.contains('leading-none')).toBeTrue();
      expect(badge.classList.contains('text-[10px]')).toBeTrue();
      expect(badge.classList.contains('transition-all')).toBeFalse();
      expect(badge.classList.contains('text-xs')).toBeFalse();
    }
  });

  it('preserves text-[10px] and h-5 without falling back to text-xs when status changes dynamically', async () => {
    await TestBed.configureTestingModule({
      imports: [BadgeAlignmentHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(BadgeAlignmentHostComponent);
    fixture.detectChanges();

    const statusBadge = fixture.nativeElement.querySelector(
      'app-delivery-status-badge z-badge',
    ) as HTMLElement;

    for (const nextStatus of ['failed', 'suppressed', 'sent'] as DeliveryStatus[]) {
      fixture.componentInstance.status.set(nextStatus);
      fixture.detectChanges();
      expect(statusBadge.classList.contains('text-[10px]')).toBeTrue();
      expect(statusBadge.classList.contains('h-5')).toBeTrue();
      expect(statusBadge.classList.contains('text-xs')).toBeFalse();
      expect(statusBadge.classList.contains('transition-all')).toBeFalse();
    }
  });
});
