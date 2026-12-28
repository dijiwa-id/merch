class ApiError extends Error {
  constructor(message: string, public data: Record<string, any>) { super(message); }
}
/** Memanggil API sendiri; objek dikirim sebagai JSON, FormData apa adanya. */
export async function api<T = any>(path: string, method = "POST", payload?: object, signal?: AbortSignal): Promise<T> {
  const form = payload instanceof FormData;
  const res = await fetch(`/api/v1/${path}`, { method, signal, body: form ? payload : payload && JSON.stringify(payload), headers: form || !payload ? {} : { "Content-Type": "application/json" } })
    .catch((e) => { throw signal?.aborted ? e : new ApiError("Koneksi terputus. Periksa internet Anda lalu coba lagi.", {}); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Permintaan gagal. Coba lagi.", data);
  return data;
}
export const message = (e: unknown) => (e instanceof Error ? e.message : "Terjadi kesalahan.");
/** Di alamat http, `navigator.clipboard` tidak ada; karena async, itu menjadi penolakan yang bisa ditangani pemanggil. */
export const copy = async (text: string) => navigator.clipboard.writeText(text);
