// Path: goviet247/apps/web/src/api/adminDrivers.js
import { getAdminToken } from "../utils/adminAuth";

const BASE_URL = "/api/admin";

function getHeaders() {
  const token = getAdminToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

function buildQuery(params) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (
      v === undefined ||
      v === null ||
      v === "" ||
      v === "ALL" ||
      v === "all"
    )
      return;
    qs.set(k, String(v));
  });
  const s = qs.toString();
  return s ? `?${s}` : "";
}

async function safeJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export async function fetchDrivers(params = {}) {
  const res = await fetch(`${BASE_URL}/drivers` + buildQuery(params), {
    headers: getHeaders(),
  });

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không tải được danh sách tài xế.");
  }

  return {
    items: data.items || data.drivers || [],
    meta: data.meta || null,
  };
}

export async function fetchDriverWalletSummary() {
  const res = await fetch(`${BASE_URL}/drivers/wallet-summary`, {
    headers: getHeaders(),
  });

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không tải được thống kê ví tài xế.");
  }

  return {
    totalDrivers: Number(data?.summary?.totalDrivers || 0),
    verifiedDrivers: Number(data?.summary?.verifiedDrivers || 0),
    totalWalletBalance: Number(data?.summary?.totalWalletBalance || 0),
  };
}

export async function issueDriverRecoveryCode(profileId) {
  const res = await fetch(`/api/driver-auth/admin/drivers/${encodeURIComponent(profileId)}/recovery-code`, {
    method: "POST", headers: getHeaders(), body: JSON.stringify({}),
  });
  const data = await safeJson(res);
  if (!res.ok || !data?.success) throw new Error(data?.message || "Không cấp được mã khôi phục.");
  return data;
}
export async function revokeDriverSessions(profileId) {
  const res = await fetch(`/api/driver-auth/admin/drivers/${encodeURIComponent(profileId)}/revoke-sessions`, {
    method: "POST", headers: getHeaders(), body: JSON.stringify({}),
  });
  const data = await safeJson(res);
  if (!res.ok || !data?.success) throw new Error(data?.message || "Không thu hồi được phiên.");
  return data;
}

export async function fetchDriverDetail(id) {
  const res = await fetch(`${BASE_URL}/drivers/${id}`, {
    headers: getHeaders(),
  });

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không tải được chi tiết tài xế.");
  }

  return data.driver || data.data || data;
}

export async function patchDriverProfile(id, payload) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/profile`, {
    method: "PATCH", headers: getHeaders(), body: JSON.stringify(payload),
  });
  const data = await safeJson(res);
  if (!res.ok || data?.success === false) throw new Error(data?.message || "Không cập nhật được thông tin tài xế.");
  return data;
}

export async function saveDriverBankAccount(id, payload) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/bank-accounts`, { method: "POST", headers: getHeaders(), body: JSON.stringify(payload) });
  const data = await safeJson(res);
  if (!res.ok || data?.success === false) throw new Error(data?.message || "Không lưu được tài khoản ngân hàng.");
  return data;
}

export async function saveDriverDocument(id, formData) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/documents`, { method: "POST", headers: { Authorization: `Bearer ${getAdminToken()}` }, body: formData });
  const data = await safeJson(res);
  if (!res.ok || data?.success === false) throw new Error(data?.message || "Không lưu được ảnh giấy tờ.");
  return data;
}

export async function fetchDriverLogs(id) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/logs`, {
    headers: getHeaders(),
  });

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không tải được lịch sử tài xế.");
  }

  return data;
}

export async function fetchDriverWalletTransactions(id, params = {}) {
  const res = await fetch(
    `${BASE_URL}/drivers/${id}/wallet-transactions` + buildQuery(params),
    {
      headers: getHeaders(),
    },
  );

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không tải được lịch sử ví tài xế.");
  }

  return {
    items: data.items || [],
  };
}

export async function topupDriverWallet(id, payload) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/wallet/topup`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không nạp được tiền vào ví tài xế.");
  }

  return data;
}

export async function adjustAddDriverWallet(id, payload, idempotencyKey) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/wallet/adjust-add`, {
    method: "POST",
    headers: { ...getHeaders(), ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
    body: JSON.stringify(payload),
  });

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không điều chỉnh cộng được ví tài xế.");
  }

  return data;
}

export async function fetchPenaltyRefundQuote(id, tripId) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/wallet/penalty-refund-quote?${new URLSearchParams({ tripId })}`, {
    headers: getHeaders(),
  });
  const data = await safeJson(res);
  if (!res.ok || data?.success === false) throw new Error(data?.message || "Không kiểm tra được khoản phạt chuyến.");
  return data;
}

export async function subtractDriverWallet(id, payload) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/wallet/adjust-subtract`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không điều chỉnh trừ được ví tài xế.");
  }

  return data;
}

export async function patchDriverKyc(id, payload) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/kyc`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không cập nhật được KYC tài xế");
  }

  return data;
}

export async function patchDriverAccount(id, payload) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/account`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  const data = await safeJson(res);

  if (!res.ok || data?.success === false) {
    throw new Error(data?.message || "Không cập nhật được trạng thái tài xế");
  }

  return data;
}

export async function patchDriverTripAcceptance(id, payload) {
  const res = await fetch(`${BASE_URL}/drivers/${id}/trip-acceptance`, {
    method: "PATCH", headers: getHeaders(), body: JSON.stringify(payload),
  });
  const data = await safeJson(res);
  if (!res.ok || data?.success === false) throw new Error(data?.message || "Không cập nhật được quyền nhận chuyến.");
  return data;
}

export async function downloadDriverContractEvidence(id) {
  const res = await fetch(`${BASE_URL}/drivers/${encodeURIComponent(id)}/contract-evidence?format=html`, {headers:getHeaders()});
  if (!res.ok) {const body=await safeJson(res);throw new Error(body.message || "Không xuất được bản ghi hợp đồng.");}
  const url=URL.createObjectURL(await res.blob());
  const link=document.createElement("a");link.href=url;link.download=`ban_ghi_hop_dong_${id}.html`;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
