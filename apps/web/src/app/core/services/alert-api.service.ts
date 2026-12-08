import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  AdminOverview,
  AlertRule,
  AuthResponse,
  AuthUser,
  AutoPollStatus,
  ChannelTypeWithStatus,
  CreateAlertRuleDto,
  CreateUserChannelDto,
  DeleteResponse,
  DeliveryRecord,
  DemoAccountHint,
  LiveSourceKey,
  LoginRequestDto,
  MarkReadResponse,
  PollAllSourcesResponse,
  PollSourceResponse,
  RetryAllResponse,
  RulePreviewRequestDto,
  RulePreviewResponse,
  SendResult,
  SimulateEventDto,
  SimulateEventResponse,
  SimulatorPreset,
  UpdateAlertRuleDto,
  UpdateAutoPollDto,
  UpdatePreferencesDto,
  UpdateUserChannelDto,
  UserChannel,
  WorldEvent,
} from '@world-alert/shared';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AlertApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  // --- Auth ---
  getDemoAccounts(): Observable<DemoAccountHint[]> {
    return this.http.get<DemoAccountHint[]>(`${this.baseUrl}/auth/demo-accounts`);
  }

  login(payload: LoginRequestDto): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, payload);
  }

  getMe(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${this.baseUrl}/auth/me`);
  }

  updatePreferences(payload: UpdatePreferencesDto): Observable<AuthUser> {
    return this.http.patch<AuthUser>(`${this.baseUrl}/auth/preferences`, payload);
  }

  logout(): Observable<{ loggedOut: boolean }> {
    return this.http.post<{ loggedOut: boolean }>(`${this.baseUrl}/auth/logout`, {});
  }

  // --- Channels ---
  getChannelTypes(): Observable<ChannelTypeWithStatus[]> {
    return this.http.get<ChannelTypeWithStatus[]>(`${this.baseUrl}/channels/types`);
  }

  getChannels(): Observable<UserChannel[]> {
    return this.http.get<UserChannel[]>(`${this.baseUrl}/channels`);
  }

  createChannel(payload: CreateUserChannelDto): Observable<UserChannel> {
    return this.http.post<UserChannel>(`${this.baseUrl}/channels`, payload);
  }

  updateChannel(id: string, payload: UpdateUserChannelDto): Observable<UserChannel> {
    return this.http.patch<UserChannel>(`${this.baseUrl}/channels/${id}`, payload);
  }

  deleteChannel(id: string): Observable<DeleteResponse> {
    return this.http.delete<DeleteResponse>(`${this.baseUrl}/channels/${id}`);
  }

  testChannel(id: string): Observable<SendResult> {
    return this.http.post<SendResult>(`${this.baseUrl}/channels/${id}/test`, {});
  }

  // --- Rules ---
  getRules(): Observable<AlertRule[]> {
    return this.http.get<AlertRule[]>(`${this.baseUrl}/rules`);
  }

  createRule(payload: CreateAlertRuleDto): Observable<AlertRule> {
    return this.http.post<AlertRule>(`${this.baseUrl}/rules`, payload);
  }

  updateRule(id: string, payload: UpdateAlertRuleDto): Observable<AlertRule> {
    return this.http.patch<AlertRule>(`${this.baseUrl}/rules/${id}`, payload);
  }

  deleteRule(id: string): Observable<DeleteResponse> {
    return this.http.delete<DeleteResponse>(`${this.baseUrl}/rules/${id}`);
  }

  previewRule(payload: RulePreviewRequestDto): Observable<RulePreviewResponse> {
    return this.http.post<RulePreviewResponse>(`${this.baseUrl}/rules/preview`, payload);
  }

  // --- Events & User Inbox ---
  getEvents(filters?: { category?: string; severity?: string }): Observable<WorldEvent[]> {
    return this.http.get<WorldEvent[]>(`${this.baseUrl}/events`, {
      params: this.buildFilterParams(filters),
    });
  }

  getSimulatorPresets(): Observable<SimulatorPreset[]> {
    return this.http.get<SimulatorPreset[]>(`${this.baseUrl}/events/presets`);
  }

  getUserDeliveries(filters?: { status?: string; channelType?: string }): Observable<DeliveryRecord[]> {
    return this.http.get<DeliveryRecord[]>(`${this.baseUrl}/deliveries`, {
      params: this.buildFilterParams(filters),
    });
  }

  markDeliveryRead(id: string): Observable<DeliveryRecord> {
    return this.http.patch<DeliveryRecord>(`${this.baseUrl}/deliveries/${id}/read`, {});
  }

  markAllDeliveriesRead(): Observable<MarkReadResponse> {
    return this.http.post<MarkReadResponse>(`${this.baseUrl}/deliveries/mark-all-read`, {});
  }

  // --- Admin Operations (authorized via authenticated Admin Bearer token) ---
  getAdminOverview(): Observable<AdminOverview> {
    return this.http.get<AdminOverview>(`${this.baseUrl}/admin/overview`);
  }

  toggleGlobalChannel(channelType: string, globallyEnabled: boolean): Observable<ChannelTypeWithStatus> {
    return this.http.patch<ChannelTypeWithStatus>(
      `${this.baseUrl}/admin/channels/${channelType}/toggle`,
      { globallyEnabled },
    );
  }

  pollUsgsNow(): Observable<PollSourceResponse> {
    return this.pollSource('usgs_earthquake');
  }

  pollSource(source: LiveSourceKey): Observable<PollSourceResponse> {
    return this.http.post<PollSourceResponse>(`${this.baseUrl}/admin/sources/${source}/poll`, {});
  }

  pollAllSources(): Observable<PollAllSourcesResponse> {
    return this.http.post<PollAllSourcesResponse>(`${this.baseUrl}/admin/sources/poll-all`, {});
  }

  updateAutoPoll(payload: UpdateAutoPollDto): Observable<AutoPollStatus> {
    return this.http.patch<AutoPollStatus>(`${this.baseUrl}/admin/sources/auto-poll`, payload);
  }

  simulateEvent(payload: SimulateEventDto): Observable<SimulateEventResponse> {
    return this.http.post<SimulateEventResponse>(`${this.baseUrl}/admin/events/simulate`, payload);
  }

  getAdminDeliveries(filters?: { status?: string; channelType?: string }): Observable<DeliveryRecord[]> {
    return this.http.get<DeliveryRecord[]>(`${this.baseUrl}/admin/deliveries`, {
      params: this.buildFilterParams(filters),
    });
  }

  retryDelivery(id: string): Observable<DeliveryRecord> {
    return this.http.post<DeliveryRecord>(`${this.baseUrl}/admin/deliveries/${id}/retry`, {});
  }

  retryAllFailed(): Observable<RetryAllResponse> {
    return this.http.post<RetryAllResponse>(`${this.baseUrl}/admin/deliveries/retry-all`, {});
  }

  getAdminRules(): Observable<AlertRule[]> {
    return this.http.get<AlertRule[]>(`${this.baseUrl}/admin/rules`);
  }

  toggleAdminRule(id: string, isActive: boolean): Observable<AlertRule> {
    return this.http.patch<AlertRule>(`${this.baseUrl}/admin/rules/${id}/toggle`, { isActive });
  }

  private buildFilterParams(filters?: Record<string, string | undefined>): HttpParams {
    let params = new HttpParams();
    if (!filters) return params;
    for (const [key, value] of Object.entries(filters)) {
      if (value && value !== 'all') {
        params = params.set(key, value);
      }
    }
    return params;
  }
}
