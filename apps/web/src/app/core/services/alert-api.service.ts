import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  AdminOverview,
  AlertRule,
  ChannelTypeWithStatus,
  CreateAlertRuleDto,
  CreateUserChannelDto,
  DeleteResponse,
  DeliveryRecord,
  PollUsgsResponse,
  RulePreviewRequestDto,
  RulePreviewResponse,
  SendResult,
  SimulateEventDto,
  SimulateEventResponse,
  SimulatorPreset,
  UpdateAlertRuleDto,
  UpdateUserChannelDto,
  UserChannel,
  WorldEvent,
} from '@world-alert/shared';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AlertApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  private adminHeaders(): HttpHeaders {
    return new HttpHeaders({ 'x-demo-role': 'admin' });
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
    let params = new HttpParams();
    if (filters?.category && filters.category !== 'all') {
      params = params.set('category', filters.category);
    }
    if (filters?.severity && filters.severity !== 'all') {
      params = params.set('severity', filters.severity);
    }
    return this.http.get<WorldEvent[]>(`${this.baseUrl}/events`, { params });
  }

  getSimulatorPresets(): Observable<SimulatorPreset[]> {
    return this.http.get<SimulatorPreset[]>(`${this.baseUrl}/events/presets`);
  }

  getUserDeliveries(filters?: { status?: string; channelType?: string }): Observable<DeliveryRecord[]> {
    let params = new HttpParams();
    if (filters?.status && filters.status !== 'all') {
      params = params.set('status', filters.status);
    }
    if (filters?.channelType && filters.channelType !== 'all') {
      params = params.set('channelType', filters.channelType);
    }
    return this.http.get<DeliveryRecord[]>(`${this.baseUrl}/deliveries`, { params });
  }

  // --- Admin Operations ---
  getAdminOverview(): Observable<AdminOverview> {
    return this.http.get<AdminOverview>(`${this.baseUrl}/admin/overview`, {
      headers: this.adminHeaders(),
    });
  }

  toggleGlobalChannel(channelType: string, globallyEnabled: boolean): Observable<ChannelTypeWithStatus> {
    return this.http.patch<ChannelTypeWithStatus>(
      `${this.baseUrl}/admin/channels/${channelType}/toggle`,
      { globallyEnabled },
      { headers: this.adminHeaders() },
    );
  }

  pollUsgsNow(): Observable<PollUsgsResponse> {
    return this.http.post<PollUsgsResponse>(
      `${this.baseUrl}/admin/sources/usgs/poll`,
      {},
      { headers: this.adminHeaders() },
    );
  }

  simulateEvent(payload: SimulateEventDto): Observable<SimulateEventResponse> {
    return this.http.post<SimulateEventResponse>(
      `${this.baseUrl}/admin/events/simulate`,
      payload,
      { headers: this.adminHeaders() },
    );
  }

  getAdminDeliveries(filters?: { status?: string; channelType?: string }): Observable<DeliveryRecord[]> {
    let params = new HttpParams();
    if (filters?.status && filters.status !== 'all') {
      params = params.set('status', filters.status);
    }
    if (filters?.channelType && filters.channelType !== 'all') {
      params = params.set('channelType', filters.channelType);
    }
    return this.http.get<DeliveryRecord[]>(`${this.baseUrl}/admin/deliveries`, {
      headers: this.adminHeaders(),
      params,
    });
  }

  retryDelivery(id: string): Observable<DeliveryRecord> {
    return this.http.post<DeliveryRecord>(
      `${this.baseUrl}/admin/deliveries/${id}/retry`,
      {},
      { headers: this.adminHeaders() },
    );
  }

  getAdminRules(): Observable<AlertRule[]> {
    return this.http.get<AlertRule[]>(`${this.baseUrl}/admin/rules`, {
      headers: this.adminHeaders(),
    });
  }
}
