import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AdminOverview,
  AlertRule,
  ChannelTypeWithStatus,
  DeliveryRecord,
  EventCategory,
  EventMetrics,
  EventSeverity,
  MetricField,
  RuleCategory,
  RulePreviewResponse,
  SendResult,
  SimulatorPreset,
  SourceRunRecord,
  UserChannel,
  WorldEvent,
} from '../models/alert.models';

export interface CreateRulePayload {
  name: string;
  category: RuleCategory;
  minSeverity: EventSeverity;
  keywords: string[];
  metricField: MetricField | null;
  metricMinValue: number | null;
  cooldownMinutes: number;
  channelIds: string[];
  isActive: boolean;
}

export interface SimulateEventPayload {
  category: EventCategory;
  severity: EventSeverity;
  title: string;
  summary: string;
  region?: string;
  url?: string;
  metrics?: EventMetrics;
  tags?: string[];
}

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

  createChannel(payload: {
    channelType: string;
    label: string;
    config: Record<string, unknown>;
    isActive?: boolean;
  }): Observable<UserChannel> {
    return this.http.post<UserChannel>(`${this.baseUrl}/channels`, payload);
  }

  updateChannel(
    id: string,
    payload: Partial<{ label: string; config: Record<string, unknown>; isActive: boolean }>,
  ): Observable<UserChannel> {
    return this.http.patch<UserChannel>(`${this.baseUrl}/channels/${id}`, payload);
  }

  deleteChannel(id: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.baseUrl}/channels/${id}`);
  }

  testChannel(id: string): Observable<SendResult> {
    return this.http.post<SendResult>(`${this.baseUrl}/channels/${id}/test`, {});
  }

  // --- Rules ---
  getRules(): Observable<AlertRule[]> {
    return this.http.get<AlertRule[]>(`${this.baseUrl}/rules`);
  }

  createRule(payload: CreateRulePayload): Observable<AlertRule> {
    return this.http.post<AlertRule>(`${this.baseUrl}/rules`, payload);
  }

  updateRule(id: string, payload: Partial<CreateRulePayload>): Observable<AlertRule> {
    return this.http.patch<AlertRule>(`${this.baseUrl}/rules/${id}`, payload);
  }

  deleteRule(id: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.baseUrl}/rules/${id}`);
  }

  previewRule(payload: {
    category: RuleCategory;
    minSeverity: EventSeverity;
    keywords: string[];
    metricField: MetricField | null;
    metricMinValue: number | null;
  }): Observable<RulePreviewResponse> {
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

  pollUsgsNow(): Observable<{
    run: SourceRunRecord;
    insertedEvents: WorldEvent[];
    deliveriesTriggered: number;
  }> {
    return this.http.post<{
      run: SourceRunRecord;
      insertedEvents: WorldEvent[];
      deliveriesTriggered: number;
    }>(`${this.baseUrl}/admin/sources/usgs/poll`, {}, { headers: this.adminHeaders() });
  }

  simulateEvent(payload: SimulateEventPayload): Observable<{
    inserted: boolean;
    event: WorldEvent;
    deliveries: DeliveryRecord[];
  }> {
    return this.http.post<{
      inserted: boolean;
      event: WorldEvent;
      deliveries: DeliveryRecord[];
    }>(`${this.baseUrl}/admin/events/simulate`, payload, { headers: this.adminHeaders() });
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
