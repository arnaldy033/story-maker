# Reader

## Menjalankan reader

Dari folder utama proyek, jalankan:

```sh
python3 -m http.server 8000
```

Buka <http://localhost:8000/reader/> di browser. Gunakan server HTTP, bukan membuka file melalui `file://`, agar browser dapat memuat JSON. Tekan `Ctrl+C` di terminal untuk menghentikan server.

## Menambahkan bab

Simpan setiap bab sebagai file JSON terpisah di `story/chapters/`. Tambahkan entri ke array `chapters` di `story/chapters/index.json` sesuai urutan baca. Isi `id`, `number`, `title`, dan `status` sesuai JSON bab, serta `file` dengan nama file relatif terhadap direktori manifest. Pertahankan status sebenarnya (`draft`, `published`, atau `archived`); jangan mengubah draft menjadi published hanya untuk menambahkannya ke manifest.

## Path gambar

Pada blok `image` di JSON bab, `src` harus relatif terhadap lokasi file JSON bab, bukan terhadap halaman reader. Misalnya, untuk gambar `assets/scenes/chapter-001-scene-01.webp` dari file `story/chapters/chapter-001.json`, gunakan `../../assets/scenes/chapter-001-scene-01.webp`. Tambahkan blok gambar hanya jika file gambarnya benar-benar tersedia.
