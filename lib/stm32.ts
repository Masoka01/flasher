// Bootloader UART STM32 (AN3155): 115200, 8E1. Blue Pill harus BOOT0=1 lalu reset.
const ACK = 0x79;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const xor = (b: number[]) => b.reduce((a, c) => a ^ c, 0);

export class Stm32 {
  private q: number[] = [];
  private reader!: ReadableStreamDefaultReader<Uint8Array>;
  private writer!: WritableStreamDefaultWriter<Uint8Array>;
  constructor(private port: SerialPort) {}

  async open() {
    await this.port.open({ baudRate: 115200, dataBits: 8, stopBits: 1, parity: "even" });
    this.reader = this.port.readable!.getReader();
    this.writer = this.port.writable!.getWriter();
    (async () => {
      try { for (;;) { const { value, done } = await this.reader.read(); if (done) break; if (value) this.q.push(...value); } } catch {}
    })();
  }
  async close() {
    try { await this.reader.cancel(); } catch {}
    this.reader.releaseLock(); this.writer.releaseLock();
    await this.port.close();
  }
  private send(b: number[]) { return this.writer.write(new Uint8Array(b)); }
  private async take(n: number, ms = 1500) {
    const t = Date.now();
    while (this.q.length < n) { if (Date.now() - t > ms) throw new Error("Timeout: board tidak menjawab"); await sleep(5); }
    return this.q.splice(0, n);
  }
  private async ack(ms = 1500) {
    const [b] = await this.take(1, ms);
    if (b !== ACK) throw new Error("NACK 0x" + b.toString(16));
  }
  private async cmd(c: number) { await this.send([c, c ^ 0xff]); await this.ack(); }
  private addr(a: number) {
    const b = [(a >>> 24) & 255, (a >>> 16) & 255, (a >>> 8) & 255, a & 255];
    return [...b, xor(b)];
  }

  async init() {
    this.q = [];
    await this.send([0x7f]);
    const [b] = await this.take(1, 1500);
    if (b !== ACK && b !== 0x1f) throw new Error("Bootloader tidak merespon. Cek BOOT0=1, reset, TX/RX tidak tertukar.");
  }
  async chipId() {
    await this.cmd(0x02);
    const [n] = await this.take(1);
    const d = await this.take(n + 1);
    await this.ack();
    return (d[0] << 8) | d[1];
  }
  async eraseAll() { await this.cmd(0x43); await this.send([0xff, 0x00]); await this.ack(30000); }
  async write(data: Uint8Array, start: number, onProgress: (p: number) => void) {
    for (let off = 0; off < data.length; off += 256) {
      const chunk = Array.from(data.subarray(off, off + 256));
      while (chunk.length % 4) chunk.push(0xff);
      await this.cmd(0x31);
      await this.send(this.addr(start + off)); await this.ack();
      const n = chunk.length - 1;
      await this.send([n, ...chunk, xor([n, ...chunk])]); await this.ack(5000);
      onProgress(Math.min(1, (off + 256) / data.length));
    }
  }
  async go(a: number) { await this.cmd(0x21); await this.send(this.addr(a)); await this.ack(); }
}
