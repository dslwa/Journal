import { describe, expect, it } from 'vitest';
import { parseCsv } from './csv';
import { readForexTester } from './forexTesterImport';
import { calculatePL, realizedR } from './tradeCalculations';

const HEADER = 'id,symbol,type,displayUnitLabel,lots,lotSize,openTime,openPrice,swap,commision,points,profit,sl,tp,comment,closePrice,closeTime,orderStatus,tags';
const DEPOSIT = '"0","","DEPOSIT","points","0","10000","2003-01-02 00:00:00","0","0","0","0","100000","0","0","Initial deposit","0","2003-01-02 00:00:00","None",""';
const FUTURES = '"1","MNQ","SELL","ticks","42","2","2023-07-04 17:22:39","11056.25","0","0","184","3864","11050","11010.25","<p>A=1, &amp; ""b""</p><p>INITIAL_SL=46</p>","11010.25","2023-07-04 17:58:01","Filled","MS, INV"';
const JPY = '"2","USDJPY","BUY","points","0.5","100000","2023-01-04 10:00:00","150","-2","-3.5","100","331.13","149.5","0","","151","2023-01-05 10:00:00","Filled",""';
const TRAILED = '"3","MNQ","BUY","ticks","1","2","2023-01-04 10:00:00","100","0","0","40","20","105","0","","110","2023-01-04 11:00:00","Filled",""';
const PENDING = '"4","MNQ","BUY_LIMIT","ticks","1","2","2023-01-04 10:00:00","100","0","0","0","0","0","0","","0","","Pending",""';

const read = (...rows: string[]) =>
  readForexTester(parseCsv(['sep=,', 'Trade History', HEADER, ...rows].join('\r\n')), false);

describe('Forex Tester import', () => {
  it('reads a futures trade with its original stop and matches the profit in the file', () => {
    const { trades: [t], deposit } = read(DEPOSIT, FUTURES);
    expect(deposit).toBe(100000);
    expect(t).toMatchObject({
      ticker: 'MNQ', direction: 'SHORT', positionSize: 42, pointValue: 2, stopLoss: 11067.75,
      openedAt: '2023-07-04T17:22:39', tags: 'MS, INV', notes: 'A=1, & "b"\nINITIAL_SL=46',
    });
    expect(calculatePL(t)).toBe(3864);
    expect(realizedR(t)).toBe(4);
  });
  it('converts forex lots to units and takes the exchange rate from the profit', () => {
    const { trades: [t] } = read(JPY);
    expect(t.positionSize).toBe(50000);
    expect(calculatePL(t)).toBeCloseTo(331.13 - 3.5 - 2, 6);
  });
  it('drops a stop that was moved past the entry', () => {
    const preview = read(TRAILED, PENDING);
    expect(preview.trades).toHaveLength(1);
    expect(preview.trades[0].stopLoss).toBeNull();
    expect(preview).toMatchObject({ withoutStop: 1, ignored: 1, deposit: null });
  });
  it('adds a commission per lot only where the file has none', () => {
    const cells = parseCsv([HEADER, FUTURES, JPY].join('\n'));
    const { trades, hasCommission } = readForexTester(cells, false, 1.24);
    expect(trades[0].commission).toBeCloseTo(52.08);
    expect(trades[1].commission).toBe(3.5);
    expect(hasCommission).toBe(true);
  });
  it('rejects other files', () => {
    expect(() => readForexTester([['a', 'b']], false)).toThrow('Forex Tester Online');
  });
});
