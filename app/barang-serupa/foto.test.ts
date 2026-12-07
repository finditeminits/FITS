import { describe, expect, test } from 'vitest';
import { sumberFotoSerupa } from './foto';

describe('sumberFotoSerupa', () => {
  test('kosong, null, atau absen berarti tanpa foto', () => {
    expect(sumberFotoSerupa('uc05')).toBeNull();
    expect(sumberFotoSerupa('uc05', null)).toBeNull();
    expect(sumberFotoSerupa('uc07', '')).toBeNull();
    expect(sumberFotoSerupa('uc07', '   ')).toBeNull();
  });

  test('alamat berawalan / atau http(s) dipakai langsung', () => {
    expect(sumberFotoSerupa('uc05', '/uc08/contoh.png')).toEqual({ jenis: 'langsung', url: '/uc08/contoh.png' });
    expect(sumberFotoSerupa('uc07', 'https://x.test/a.jpg')).toEqual({ jenis: 'langsung', url: 'https://x.test/a.jpg' });
    expect(sumberFotoSerupa('uc07', 'http://x.test/a.jpg')).toEqual({ jenis: 'langsung', url: 'http://x.test/a.jpg' });
  });

  test('path lain dibaca dari storage sesuai asal', () => {
    expect(sumberFotoSerupa('uc05', 'u1/a.jpg')).toEqual({ jenis: 'storage', bucket: 'foto-temuan', path: 'u1/a.jpg' });
    expect(sumberFotoSerupa('uc07', 'u1/a.jpg')).toEqual({ jenis: 'storage', bucket: 'foto-kehilangan', path: 'u1/a.jpg' });
  });
});
