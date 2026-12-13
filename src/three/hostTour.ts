export interface BuildingFocusTarget {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface HostTourNode {
  x: number;
  z: number;
  pauseSec: number;
  lookYaw?: number;
  pointArm?: boolean;
  landmark?: string;
  speech?: string;
  walkSpeech?: string;
  focusBuilding?: BuildingFocusTarget;
}

export const HOST_TOUR_NODES: HostTourNode[] = [
  {
    x: 0,
    z: 3.4,
    pauseSec: 5.5,
    lookYaw: 0,
    pointArm: true,
    landmark: 'ALUN-ALUN PUSAT',
    speech: 'Selamat datang di Kota Mega 800 Kavling! Komen buat bangun rumah atau tanya "rumah saya mana" buat langsung disorot!',
    walkSpeech: 'Yuk ikut aku keliling kota lihat Gedung TikTok, Mall, Masjid, Sekolah, sampai Taman Hiburan!',
  },
  {
    x: 17.0,
    z: -3.2,
    pauseSec: 8.2,
    lookYaw: Math.PI,
    pointArm: true,
    landmark: 'GEDUNG TIKTOK HQ',
    speech: 'Ini dia Gedung TikTok Live HQ dengan menara siaran neon! Pusat komentar & gift penonton kota ini!',
    focusBuilding: { x: 17.0, y: 10.5, z: -20.0, radius: 30, height: 22 },
  },
  {
    x: 52.5,
    z: -3.2,
    pauseSec: 8.5,
    lookYaw: Math.PI,
    pointArm: true,
    landmark: 'GRAND MALL PUSAT',
    speech: 'Sebelahnya ada Grand Mall pusat belanja kota! Warga sering jalan kaki atau naik mobil ke sini!',
    focusBuilding: { x: 52.5, y: 6.5, z: -20.0, radius: 36, height: 20 },
  },
  {
    x: 89.0,
    z: -3.2,
    pauseSec: 8.0,
    lookYaw: Math.PI,
    pointArm: true,
    landmark: 'RUMAH SAKIT RSUD',
    speech: 'Di depan ada Rumah Sakit Utama lengkap dengan helipad medis di atap & ambulans siaga 24 jam!',
    focusBuilding: { x: 89.0, y: 5.5, z: -20.0, radius: 28, height: 17 },
  },
  {
    x: 120.0,
    z: 2.2,
    pauseSec: 7.5,
    lookYaw: 0,
    pointArm: true,
    landmark: 'SUNGAI & JEMBATAN MERAH',
    speech: 'Lihat ke bawah jembatan! Ada ikan warna-warni berenang, buaya di tepi sungai, dan burung terbang di langit!',
    focusBuilding: { x: 120.0, y: 2.0, z: 0, radius: 26, height: 15 },
  },
  {
    x: 176.0,
    z: -3.2,
    pauseSec: 8.2,
    lookYaw: Math.PI,
    pointArm: true,
    landmark: 'MASJID, TOKO & MALL TIMUR',
    speech: 'Kawasan Timur lengkap dengan Masjid Al-Ikhlas, deretan toko 24 jam, Sekolah Timur, SPBU, dan Mall XXI!',
    focusBuilding: { x: 180.0, y: 4.5, z: -20.0, radius: 36, height: 18 },
  },
  {
    x: 238.0,
    z: 0,
    pauseSec: 0,
    walkSpeech: 'Kita meluncur ke Selatan lihat Taman Hiburan Bianglala, Kampus, Pabrik, dan Perkebunan Raya!',
  },
  {
    x: 238.0,
    z: 175.0,
    pauseSec: 0,
  },
  {
    x: 154.0,
    z: 178.4,
    pauseSec: 8.2,
    lookYaw: 0,
    pointArm: true,
    landmark: 'MASJID & GEREJA SELATAN',
    speech: 'Di Distrik Selatan berdiri megah Masjid Kubah Emas, Gereja Menara Lonceng, serta SPBU Tol Selatan!',
    focusBuilding: { x: 168.0, y: 5.5, z: 201.0, radius: 34, height: 18 },
  },
  {
    x: 120.0,
    z: 175.0,
    pauseSec: 0,
  },
  {
    x: 4.0,
    z: 178.4,
    pauseSec: 9.0,
    lookYaw: 0,
    pointArm: true,
    landmark: 'TAMAN HIBURAN BIANGLALA',
    speech: 'Wih seru banget! Ini dia Taman Hiburan Dunia Fantasi dengan Bianglala raksasa yang terus berputar!',
    focusBuilding: { x: 4.0, y: 10.0, z: 201.0, radius: 36, height: 22 },
  },
  {
    x: -56.0,
    z: 178.4,
    pauseSec: 8.2,
    lookYaw: 0,
    pointArm: true,
    landmark: 'KAMPUS UNIVERSITAS MEGA',
    speech: 'Di sebelahnya berdiri Universitas Mega Nusantara lengkap dengan gedung rektorat & kampus mahasiswa!',
    focusBuilding: { x: -56.0, y: 6.5, z: 201.0, radius: 36, height: 20 },
  },
  {
    x: -126.0,
    z: 178.4,
    pauseSec: 8.2,
    lookYaw: 0,
    pointArm: true,
    landmark: 'KAWASAN PABRIK & PERKEBUNAN',
    speech: 'Area selatan barat ini pusat Pabrik Industri dan Perkebunan Teh hijau dengan kincir anginnya!',
    focusBuilding: { x: -145.0, y: 5.5, z: 201.0, radius: 38, height: 20 },
  },
  {
    x: -105.0,
    z: 175.0,
    pauseSec: 0,
  },
  {
    x: -105.0,
    z: 0,
    pauseSec: 0,
  },
  {
    x: -146.0,
    z: 3.2,
    pauseSec: 8.2,
    lookYaw: 0,
    pointArm: true,
    landmark: 'PETERNAKAN, SAWAH & KEBUN',
    speech: 'Kawasan Barat penuh sawah berteras, perkebunan buah kelapa, SPBU, dan peternakan sapi & ayam!',
    focusBuilding: { x: -146.0, y: 3.5, z: 20.0, radius: 34, height: 18 },
  },
  {
    x: -54.0,
    z: -3.2,
    pauseSec: 8.5,
    lookYaw: Math.PI,
    pointArm: true,
    landmark: 'SEKOLAH & MASJID AGUNG',
    speech: 'Di sini ada Sekolah SD-SMA Nusantara, Masjid Agung Raya, Stadion Lapangan Kota, dan Taman Air Mancur!',
    focusBuilding: { x: -66.0, y: 5.5, z: -20.0, radius: 34, height: 19 },
  },
  {
    x: 0,
    z: 3.4,
    pauseSec: 0,
  },
];

// Full scenic road loop for touring cars & Car Interior POV across all corridors & landmarks!
export const CAR_LOOP_ROUTE: [number, number][] = [
  [-105, 1.4],
  [0, 1.4],
  [52.5, 1.4],
  [120, 1.4],
  [238, 1.4],
  [238, 175],
  [120, 175],
  [4, 175],
  [-212, 175],
  [-212, -106],
  [120, -106],
  [238, -106],
  [238, 1.4],
  [135, 1.4],
  [135, 40],
  [-105, 40],
  [-105, 1.4],
];

// Spoken in between walks when no viewer is commenting so the Live stays energetic!
export const HOST_PROMO_LINES_RAMAH: string[] = [
  'Yang baru mampir dan belum bergabung, silakan bergabung ya! Komen aja langsung muncul karaktermu di kota!',
  'Ayo yang belum punya lahan, ketik beli atau sebut bangunan impianmu biar langsung aku bangunin sekarang!',
  'Jangan cuma nonton aja guys, masih banyak kavling kosong! Yuk komen sekarang biar namamu jadi warga kota!',
  'Yang sudah punya rumah dan lupa posisinya, komen aja rumah saya mana, kamera langsung sorot ke depan rumahmu!',
  'Mau rumahmu naik level jadi mega mansion pakai helipad? Bisa komen upgrade atau kirim gift di live ya!',
];

export const HOST_PROMO_LINES_TEMPERAMEN: string[] = [
  'Woi yang belum bergabung silakan bergabung sekarang! Jangan cuma ngintip doang, komen yang jelas biar langsung gue kasih lahan!',
  'Yang masih diem di pojokan live, ayo buruan komen! Sebut mau bangun rumah, kafe, atau menara, jangan cuma tes-tes doang ya!',
  'Masih ratusan kavling kosong nih! Yang belum gabung cepetan masuk, komen niat dikit langsung gue ACC sekarang juga!',
  'Heh yang udah punya kavling, jangan lupa di-upgrade! Komen upgrade atau kirim gift biar rumahmu gak kalah sama tetangga!',
  'Buat yang baru gabung di live, ayo ramein kota! Komen yang sopan dan jelas, ntar langsung gue tunjukin kavlingnya!',
];

