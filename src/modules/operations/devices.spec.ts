import { Device } from './ports';
import { workbook } from './workbook';
import { input, values } from './contracts';
class TestDevice<T> implements Device<T> {
  online = false;
  constructor(private data: T) {}
  async connect() {
    this.online = true;
  }
  async disconnect() {
    this.online = false;
  }
  async read(signal: AbortSignal) {
    signal.throwIfAborted();
    if (!this.online) throw Error('offline');
    return this.data;
  }
}
it.each([{ kg: '1' }, { values: { X: '1' } }])(
  'simulates device disconnect, timeout and recovery %p',
  async (data) => {
    const d = new TestDevice(data);
    const signal = new AbortController().signal;
    await d.connect();
    await expect(d.read(signal)).resolves.toEqual(data);
    await d.disconnect();
    await expect(d.read(signal)).rejects.toThrow('offline');
    await d.connect();
    await expect(d.read(AbortSignal.abort(Error('timeout')))).rejects.toThrow('timeout');
    await expect(d.read(signal)).resolves.toEqual(data);
  },
);
it('rejects non-workbooks', () =>
  expect(() => workbook(Buffer.from('text'))).toThrow('Invalid XLSX'));
it.each([{}, { X: 'abc' }, { X: '101' }, { X: '-1' }, { X: '99', Y: '2' }, { X: 1 }])(
  'rejects invalid analysis %p',
  (v) => expect(values.safeParse(v).success).toBe(false),
);
it('requires a weight source record', () =>
  expect(input.weight.safeParse({ kg: '1' }).success).toBe(false));
