# DESIGN_RULES.md — Standar UI/UX Anti-AI-Slop (Ayo Olahraga)

Panduan ini mengunci standar visual dan interaksi **Ayo Olahraga** agar setara produk kebugaran kelas dunia (*Hevy*, *GymLife*, *Gainflow*). Aturan di bawah ini mengadopsi prinsip terbaik dari `Nutlope/hallmark`, `Vanszs/AntiSlopUI`, dan `Krirox/anti-ai-slop-skills`.

---

## 1. Hard Gates (Dilarang Keras)

1. **Nol Neon Glow & Colored Shadow**: Dilarang menggunakan `shadow-[#DFFF00]/...`, `shadow-lime-...`, `shadow-amber-...`, `shadow-orange-...`, `drop-shadow-[0_0_...]`, atau `ring-4` bercahaya.
2. **Nol Gradient Soup**: Dilarang menggunakan `bg-gradient-to-*` pada kartu, tombol, modal, atau progress bar. Gunakan permukaan solid. *(Pengecualian tunggal: scrim gelap linear di atas foto latar user pada preview/export flexcard agar teks tetap terbaca.)*
3. **Nol Glassmorphism Berat**: Dilarang menggunakan `backdrop-blur-md`, `backdrop-blur-lg`, `backdrop-blur-xl`, atau `backdrop-filter: blur(20px)` pada navbar, modal, dan kartu. Gunakan permukaan solid dengan opacity tinggi (`bg-[#09090B]/95` atau solid `#111113`).
4. **Nol Drop Shadow Tebal**: Dilarang menggunakan `shadow-xl`, `shadow-2xl`, atau `shadow-[0_28px_80px_...]` pada kartu biasa. Hirarki kedalaman dibentuk lewat kontras permukaan dan border `1px`.
5. **Nol Emoji di UI**: Dilarang menaruh emoji di judul, tombol, badge, toast, atau label UI. Seluruh ikon wajib memakai `lucide-react` atau SVG kustom internal.
6. **Nol Teks Filler dalam Kurung**: Hindari keterangan redundan dalam kurung seperti `(Top Set)`, `(PR)`, `(tanpa login)`, atau `(Pilih Alat)` pada label utama UI.

---

## 2. Sistem Warna & Permukaan

- **Background Utama (Canvas)**: `#09090B` (`--background`)
- **Surface Kartu / Sheet**: `#111113` (`--surface`)
- **Surface Elevated / Input**: `#18181B` (`--surface-elevated`)
- **Border Standar**: `1px solid rgba(255, 255, 255, 0.08)` (`border-white/[0.08]`)
- **Border Hover / Fokus**: `1px solid rgba(255, 255, 255, 0.16)`
- **Teks Utama**: `#F4F4F5` (Zinc 100)
- **Teks Sekunder**: `#A1A1AA` (Zinc 400)
- **Aksen Fungsional Tunggal**: `#DFFF00` (Volt) untuk CTA primer, status aktif, dan sorotan angka kunci. Status semantik hanya untuk makna fungsional (hijau `emerald-400` untuk selesai, merah `rose-400` untuk hapus/peringatan).

---

## 3. Tipografi & Angka Latihan

- **Display / Metrik**: `Barlow Condensed` (`.font-metric`) — wajib `font-variant-numeric: tabular-nums`.
- **Body / UI**: `Plus Jakarta Sans` (`--font-jakarta`).
- **Monospace / Timer / Log**: `JetBrains Mono` (`.font-mono`) — wajib `font-variant-numeric: tabular-nums`.
- **Aturan Wajib `tabular-nums`**: Setiap timer istirahat, stopwatch set, durasi sesi, beban (kg), repetisi, rasio set (`3/4`), dan angka statistik wajib memakai `tabular-nums` agar angka tidak bergeser saat berubah.

---

## 4. Pola Mobile-First & Interaksi

- **Bottom Sheet untuk Modal Mobile**: Modal detail (Tutorial Gerakan, Ringkasan Sesi / Flexcard, dsb.) wajib menggunakan `ResponsiveSheet` (`src/components/ui/ResponsiveSheet.tsx`) berbasis `@radix-ui/react-dialog` yang muncul sebagai *bottom sheet* di layar mobile (`< sm`) dan dialog terpusat yang solid di desktop (`>= sm`).
- **Toast Minimalis**: Gunakan `toast()` dari `sonner` untuk konfirmasi aksi singkat (unduh PNG, simpan sesi, salin, hapus foto), bukan banner alert manual yang mendorong layout.
- **State Wajib**: Setiap halaman dan daftar inti (`/tracker`, `/program`, katalog gerakan, riwayat) wajib memiliki:
  - **Loading state** yang tenang dan solid (tanpa spinner norak).
  - **Empty state** dengan 1 pesan jelas + 1 tombol aksi primer.
  - **Error state** yang jujur dan mudah dipulihkan.

---

## 5. Pemeriksaan Otomatis

Jalankan linter lokal sebelum commit:
```bash
node scripts/sloplint.mjs
```
Linter ini memeriksa kemunculan emoji UI, neon glow shadow, `bg-gradient-to-*` berlebih, dan `backdrop-blur-lg/xl` di seluruh `src/app/` dan `src/components/`.
