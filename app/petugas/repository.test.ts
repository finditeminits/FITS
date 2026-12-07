import { describe, expect, it } from 'vitest';
import { jenisPratinjau } from './repository';

describe('UC-16 jenis pratinjau dokumentasi serah terima', () => {
  it('gambar yang diizinkan -> gambar', () => {
    for (const t of ['image/jpeg', 'image/png', 'image/webp']) expect(jenisPratinjau(t)).toBe('gambar');
  });
  it('pdf -> pdf', () => {
    expect(jenisPratinjau('application/pdf')).toBe('pdf');
  });
  it('tipe lain atau kosong -> null', () => {
    expect(jenisPratinjau('image/gif')).toBeNull();
    expect(jenisPratinjau('text/plain')).toBeNull();
    expect(jenisPratinjau('')).toBeNull();
  });
});
