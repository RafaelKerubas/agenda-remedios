import { empty, parseBackup, type Agenda } from "./domain";
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("agenda-remedios-publica", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("data");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function load(): Promise<Agenda> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction("data"),
      r = t.objectStore("data").get("current");
    r.onsuccess = () => {
      try {
        resolve(r.result ? parseBackup(JSON.stringify(r.result)) : empty());
      } catch (e) {
        reject(e);
      }
    };
    r.onerror = () => reject(r.error);
    t.oncomplete = () => db.close();
  });
}
export async function save(d: Agenda): Promise<void> {
  parseBackup(JSON.stringify(d));
  if (new Blob([JSON.stringify(d)]).size > 25 * 1024 * 1024)
    throw Error(
      "A agenda excede 25 MB. Remova fotos ou exporte e arquive os registros.",
    );
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction("data", "readwrite");
    t.objectStore("data").put(d, "current");
    t.oncomplete = () => {
      db.close();
      resolve();
    };
    t.onerror = t.onabort = () => {
      db.close();
      reject(t.error);
    };
  });
}
