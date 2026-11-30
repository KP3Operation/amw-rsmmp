import axios from "axios";

const config = {};
const apiRequest = axios.create(config);

/**
 * Status yang berarti servernya sendiri sedang tidak melayani: 502 (gateway
 * tidak mendapat jawaban dari PHP), 503 (maintenance / `artisan down` /
 * overload) dan 504 (gateway timeout). Pada keadaan ini pesan JSON-nya hanya
 * "Service Unavailable" -- tidak ada yang bisa dilakukan pengguna dari alert
 * itu, sedangkan memuat ulang halaman menampilkan halaman maintenance yang
 * benar atau langsung pulih begitu servernya kembali.
 */
const SERVER_DOWN_STATUSES = [502, 503, 504];

/**
 * Pengaman supaya halaman tidak memuat ulang tanpa henti selama servernya
 * masih mati: paling banyak MAX_RELOADS kali dalam RELOAD_WINDOW_MS. Setelah
 * itu error diteruskan ke pemanggil dan tampil sebagai alert biasa.
 */
const RELOAD_STORAGE_KEY = "server-down-reloads";
const MAX_RELOADS = 2;
const RELOAD_WINDOW_MS = 30 * 1000;

const canReloadPage = () => {
    try {
        const now = Date.now();
        const recent = JSON.parse(
            sessionStorage.getItem(RELOAD_STORAGE_KEY) ?? "[]"
        ).filter((time) => now - time < RELOAD_WINDOW_MS);

        if (recent.length >= MAX_RELOADS) {
            return false;
        }

        sessionStorage.setItem(
            RELOAD_STORAGE_KEY,
            JSON.stringify([...recent, now])
        );
    } catch {
        // sessionStorage bisa melempar (mode privat / data situs diblokir).
        // Tanpa penghitung, jangan memuat ulang sama sekali: lebih baik
        // menampilkan alert daripada berisiko loop tak berujung.
        return false;
    }

    return true;
};

apiRequest.interceptors.response.use(
    (response) => response,
    (error) => {
        // error.response kosong saat tidak ada balasan sama sekali (jaringan
        // putus, timeout, request dibatalkan). Itu BUKAN tanda server mati --
        // bisa jadi hanya ponselnya yang offline -- jadi tidak dimuat ulang.
        const status = error.response?.status;

        if (status === 401) {
            window.location.href = `/auth/login`;
        }

        if (SERVER_DOWN_STATUSES.includes(status) && canReloadPage()) {
            window.location.reload();
            // Promise yang sengaja tidak pernah selesai: .catch() milik
            // halaman tidak jalan, jadi alert "Service Unavailable" tidak
            // sempat berkedip sebelum halamannya dimuat ulang.
            return new Promise(() => {});
        }

        return Promise.reject(error);
    }
);

export default apiRequest;
