import { describe, expect, it } from 'vitest';
import { parseRoute } from '../main/services/routeService';

describe('parseRoute', () => {
  it('uses city names and IATA codes of first and last airport', () => {
    const route = parseRoute({
      callsign: 'UAL123',
      airline_code: 'UAL',
      airport_codes: 'KORD-KDEN-KSFO',
      plausible: true,
      _airports: [
        { icao: 'KORD', iata: 'ORD', name: "Chicago O'Hare International", location: 'Chicago' },
        { icao: 'KDEN', iata: 'DEN', name: 'Denver International', location: 'Denver' },
        { icao: 'KSFO', iata: 'SFO', name: 'San Francisco International', location: 'San Francisco' }
      ]
    });
    expect(route).toEqual({
      airlineIcao: 'UAL',
      from: { code: 'ORD', city: 'Chicago' },
      to: { code: 'SFO', city: 'San Francisco' }
    });
  });

  it('ignores unknown and implausible routes', () => {
    expect(parseRoute({ callsign: 'X', airport_codes: 'unknown', _airports: [] })).toBeUndefined();
    expect(
      parseRoute({
        callsign: 'X',
        airport_codes: 'A-B',
        plausible: false,
        _airports: [{ location: 'A' }, { location: 'B' }]
      })
    ).toBeUndefined();
  });
});
