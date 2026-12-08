import { Injectable } from '@nestjs/common';
import { EventSeverity, WorldEvent } from '../common/types/domain.types';

export const USGS_FEED_URL =
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson';

export interface NormalizedIncomingEvent {
  source: string;
  externalId: string;
  category: WorldEvent['category'];
  severity: EventSeverity;
  title: string;
  summary: string;
  region: string;
  url: string | null;
  metrics: WorldEvent['metrics'];
  tags: string[];
  occurredAt: string;
}

interface UsgsFeature {
  id?: string;
  properties?: {
    mag?: number | null;
    place?: string | null;
    time?: number | null;
    url?: string | null;
    alert?: string | null;
    tsunami?: number | null;
    status?: string | null;
    title?: string | null;
  };
  geometry?: {
    coordinates?: number[];
  };
}

@Injectable()
export class UsgsSourceService {
  async fetchLatestEvents(feedUrl = USGS_FEED_URL): Promise<NormalizedIncomingEvent[]> {
    const response = await fetch(feedUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`USGS feed returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { features?: UsgsFeature[] };
    if (!Array.isArray(payload.features)) {
      throw new Error('Malformed USGS GeoJSON payload: missing "features" array.');
    }

    return payload.features
      .map((feature) => this.normalizeFeature(feature))
      .filter((event): event is NormalizedIncomingEvent => event !== null);
  }

  /**
   * Empirically grounded USGS normalizer (see ADR-002 & CV-004):
   * - properties.alert is null on most M4.5-M5.5 earthquakes, so severity uses mag + tsunami + optional alert override.
   * - GeoJSON coordinates order is [longitude, latitude, depthKm].
   */
  normalizeFeature(feature: UsgsFeature): NormalizedIncomingEvent | null {
    const id = feature.id;
    const props = feature.properties;
    if (!id || !props) {
      return null;
    }

    const mag = typeof props.mag === 'number' && !Number.isNaN(props.mag) ? props.mag : 0;
    const tsunami = props.tsunami === 1;
    const alertColor = typeof props.alert === 'string' ? props.alert.toLowerCase() : null;
    const coords = Array.isArray(feature.geometry?.coordinates)
      ? feature.geometry.coordinates
      : [];

    const longitude = typeof coords[0] === 'number' ? coords[0] : undefined;
    const latitude = typeof coords[1] === 'number' ? coords[1] : undefined;
    const depthKm = typeof coords[2] === 'number' ? Number(coords[2].toFixed(1)) : undefined;

    const place = props.place?.trim() || 'Unknown seismic region';
    const region = place.includes(',') ? place.split(',').slice(-1)[0].trim() : place;
    const title = props.title?.trim() || `M ${mag.toFixed(1)} - ${place}`;
    const occurredAt =
      typeof props.time === 'number' && !Number.isNaN(props.time)
        ? new Date(props.time).toISOString()
        : new Date().toISOString();

    const severity = this.classifySeverity(mag, tsunami, alertColor);
    const summaryParts = [
      `USGS ${props.status ?? 'detected'} earthquake (M ${mag.toFixed(1)}) near ${place}.`,
      depthKm !== undefined ? `Depth: ${depthKm} km.` : null,
      tsunami ? 'Tsunami advisory flag active.' : 'No tsunami flag reported.',
    ].filter(Boolean);

    return {
      source: 'usgs_earthquake',
      externalId: id,
      category: 'natural_disaster',
      severity,
      title,
      summary: summaryParts.join(' '),
      region,
      url: props.url ?? null,
      metrics: {
        magnitude: Number(mag.toFixed(1)),
        depthKm,
        tsunami,
        latitude,
        longitude,
      },
      tags: [
        'earthquake',
        'seismic',
        'usgs',
        ...(tsunami ? ['tsunami'] : []),
        region.toLowerCase(),
      ],
      occurredAt,
    };
  }

  private classifySeverity(
    mag: number,
    tsunami: boolean,
    alertColor: string | null,
  ): EventSeverity {
    if (tsunami || mag >= 6.5 || alertColor === 'red') return 'critical';
    if (mag >= 5.5 || alertColor === 'orange') return 'high';
    if (mag >= 4.8 || alertColor === 'yellow') return 'medium';
    return 'low';
  }
}
