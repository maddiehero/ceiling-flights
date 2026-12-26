import { afterEach, describe, expect, it, vi } from 'vitest';
import { findRoute, isOnLeg, parseCsvLine } from '../main/services/routeService';

const ORD = { code: 'ORD', city: 'Chicago', lat: 41.9786, lon: -87.9048 };
const JFK = { code: 'JFK', city: 'New York', lat: 40.6398, lon: -73.7789 };

describe('routeService', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('parses quoted CSV fields', () => {
    expect(parseCsvLine('KORD,"Chicago O\'Hare, Intl",KORD,ORD,Chicago')).toEqual([
      'KORD',
      "Chicago O'Hare, Intl",
      'KORD',
      'ORD',
      'Chicago'
    ]);
  });

  it('accepts planes near the route line and rejects ones far away', () => {
    expect(isOnLeg(41.5, -81.7, ORD, JFK)).toBe(true); // over Cleveland
    expect(isOnLeg(33.7, -84.4, ORD, JFK)).toBe(false); // Atlanta
    expect(isOnLeg(41.9, -95.0, ORD, JFK)).toBe(false); // west of Chicago, behind the start
  });

  it('finds the route from the airline and airport files', async () => {
    const files: Record<string, string> = {
      'routes/schema-01/U/UAL-all.csv': '\uFEFFCallsign,Code,Number,AirlineCode,AirportCodes\nUAL5,UAL,5,UAL,KORD-KJFK\n',
      'airports/schema-01/K/KO.csv':
        'Code,Name,ICAO,IATA,Location,CountryISO2,Latitude,Longitude,AltitudeFeet\nKORD,"Chicago O\'Hare International Airport",KORD,ORD,Chicago,US,41.9786,-87.9048,672\n',
      'airports/schema-01/K/KJ.csv':
        'Code,Name,ICAO,IATA,Location,CountryISO2,Latitude,Longitude,AltitudeFeet\nKJFK,John F Kennedy International Airport,KJFK,JFK,New York,US,40.6398,-73.7789,13\n'
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const key = Object.keys(files).find((k) => url.endsWith(k));
        return new Response(key ? files[key] : '', { status: key ? 200 : 404 });
      })
    );
    await expect(findRoute('UAL5', 41.5, -81.7)).resolves.toEqual({
      airlineIcao: 'UAL',
      from: { code: 'ORD', city: 'Chicago' },
      to: { code: 'JFK', city: 'New York' }
    });
    await expect(findRoute('UAL5', 33.7, -84.4)).resolves.toBeUndefined();
    await expect(findRoute('N123AB', 41.5, -81.7)).resolves.toBeUndefined();
  });
});
