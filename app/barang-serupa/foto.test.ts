import { describe, expect, test } from 'vitest';
import { sumberFotoSerupa } from './foto';

describe('sumberFotoSerupa', () => {
  test('kosong, null, atau absen berarti tanpa foto', () => {
    expect(sumberFotoSerupa('uc05')).toBeNull();
    expect(sumberFotoSerupa('uc05', null)).toBeNull();
    expect(sumberFotoSerupa('uc07', '')).toBeNull();
    expect(sumberFotoSerupa('uc07', '   ')).toBeNull();
  });

  test('foto asli dan URL langsung tidak dipakai sebagai potongan', () => {
    expect(sumberFotoSerupa('uc05', '/uc08/contoh.png')).toBeNull();
    expect(sumberFotoSerupa('uc07', 'https://x.test/a.jpg')).toBeNull();
    expect(sumberFotoSerupa('uc07', '00000000-0000-0000-0000-000000000001.jpg')).toBeNull();
  });

  test('potongan dibaca dari bucket laporan pasangan', () => {
    const path = '00000000-0000-0000-0000-000000000001-potongan.jpg';
    expect(sumberFotoSerupa('uc05', path)).toEqual({ bucket: 'foto-temuan', path });
    expect(sumberFotoSerupa('uc07', path)).toEqual({ bucket: 'foto-kehilangan', path });
  });
});
