import { chunks, replyWaiter } from "../pm5/csafe";
import { PM5_REQUEST, PM5_UUID } from "../pm5/pm5";
import { LISTEN, type ErgLink, type Found, type Handlers } from "./link";

/* BLUETOOTH IN A BROWSER (Chrome, Edge, Android Chrome): Web Bluetooth. The
 * browser shows its own chooser, so there is no scan list. On a phone this
 * file is replaced by ble.native.ts. */

/* eslint-disable @typescript-eslint/no-explicit-any */
const bt = (): any => (typeof navigator !== "undefined" ? (navigator as any).bluetooth : undefined);

export const hasScanList = false;
export const available = (): boolean => !!bt();

export async function scan(_onFound: (d: Found) => void): Promise<() => void> {
  return () => {};
}

export async function connect(_id: string | null, h: Handlers): Promise<ErgLink> {
  const device = await bt().requestDevice(PM5_REQUEST);
  const server = await device.gatt.connect();
  const svc = await server.getPrimaryService(PM5_UUID.rowingService);
  for (const uuid of LISTEN) {
    try {
      const ch = await svc.getCharacteristic(uuid);
      ch.addEventListener("characteristicvaluechanged", (e: any) => h.onPacket({ uuid, dv: e.target.value as DataView }));
      await ch.startNotifications();
    } catch {
      /* An older monitor has no force curve; the rest still streams. */
    }
  }
  device.addEventListener("gattserverdisconnected", () => h.onDrop("The monitor disconnected."));
  let control: any = null;
  /* The monitor's answer to each frame (CSAFE out, 0x0022), waited for before the next is written
     (ble.native.ts says why). */
  const replies = replyWaiter();
  const write = async (c: number[]) => {
    try {
      await control.writeValueWithResponse(new Uint8Array(c));
    } catch {
      await new Promise((r) => setTimeout(r, 300));
      await control.writeValueWithResponse(new Uint8Array(c));
    }
  };
  return {
    name: device.name ?? "PM5",
    stop: () => device.gatt?.disconnect(),
    async send(bytes: number[]) {
      if (!control) {
        const svc = await server.getPrimaryService(PM5_UUID.controlService);
        control = await svc.getCharacteristic(PM5_UUID.controlReceive);
        try {
          const tx = await svc.getCharacteristic(PM5_UUID.controlTransmit);
          tx.addEventListener("characteristicvaluechanged", (e: any) => replies.heard(e.target.value as DataView));
          await tx.startNotifications();
        } catch {
          /* No answers to wait for: each frame then waits the second out. */
        }
      }
      const answered = replies.next();
      for (const c of chunks(bytes)) await write(c);
      await answered;
    },
  };
}
