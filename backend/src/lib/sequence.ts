import type { Tx } from './prisma';

/** Atomik sayaç: eşzamanlı isteklerde bile aynı numara iki kez verilmez. */
export async function nextSequence(tx: Tx, name: string): Promise<number> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "Sequence" ("name", "value") VALUES (${name}, 1)
    ON CONFLICT ("name") DO UPDATE SET "value" = "Sequence"."value" + 1
    RETURNING "value"`;
  return Number(rows[0].value);
}

export async function nextAssetTag(tx: Tx): Promise<string> {
  const n = await nextSequence(tx, 'asset');
  return `IT-${String(n).padStart(6, '0')}`;
}

export async function nextDocumentNo(tx: Tx, date = new Date()): Promise<string> {
  const year = date.getFullYear();
  const n = await nextSequence(tx, `document-${year}`);
  return `ZIM-${year}-${String(n).padStart(4, '0')}`;
}
