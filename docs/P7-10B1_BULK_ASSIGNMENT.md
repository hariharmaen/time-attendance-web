# P7-10B.1 — Bulk Employee Schedule Assignment UI

Dalam Employee Schedules tersedia tombol **Bulk assignment**. Pilih **Organization Level**, lalu **All active employees in this level** atau pilih subset employee lintas halaman, pilih Schedule, tanggal From/To, klik **Preview** dan **Apply**. Tidak ada bulk assignment melalui banyak POST dari browser. Semua disimpan oleh satu transaksi backend.

Level tidak termasuk descendants. `Select this page` hanya mencentang 20 karyawan pada halaman saat ini, sedangkan `All active employees` akan dipilih oleh backend sesuai lokasi user. Setelah Preview, perubahan input mengharuskan Preview ulang.

Patch frontend bergantung pada endpoint `/api/v1/employee-schedules/bulk/preview` dan `/bulk/apply`. Permission existing `employee_schedules.read` dan `employee_schedules.create` dipakai kembali. Tidak ada perubahan RBAC baru.

**Belum mencakup weekly rotation**, masih tahap P7-10B.2. QA: typecheck/build dan live scope/conflict/atomicity belum dijalankan pada Windows; jangan commit sebelum acceptance.
