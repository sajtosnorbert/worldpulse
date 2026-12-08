import { Injectable, MessageEvent } from '@nestjs/common';
import { interval, map, merge, Observable, Subject } from 'rxjs';
import type { RealtimeUpdateEvent } from '@world-alert/shared';

@Injectable()
export class RealtimeService {
  private readonly updates$ = new Subject<RealtimeUpdateEvent>();

  emit(type: RealtimeUpdateEvent['type'], summary?: string): void {
    this.updates$.next({
      type,
      timestamp: new Date().toISOString(),
      summary,
    });
  }

  stream(): Observable<MessageEvent> {
    const live$ = this.updates$.pipe(
      map((data): MessageEvent => ({ data })),
    );
    const heartbeat$ = interval(25_000).pipe(
      map(
        (): MessageEvent => ({
          data: {
            type: 'heartbeat',
            timestamp: new Date().toISOString(),
          } satisfies RealtimeUpdateEvent,
        }),
      ),
    );
    return merge(live$, heartbeat$);
  }
}
