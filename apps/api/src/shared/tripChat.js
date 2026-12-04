export const CHAT_ACTIVE_STATUSES = ['ACCEPTED', 'CONTACTED', 'IN_PROGRESS'];
export const CHAT_QUICK_REPLIES = {
  DRIVER: ['Tôi xác nhận nhận chuyến và sẽ đón đúng lịch đã đặt.', 'Tôi đã đến điểm đón.', 'Anh/chị vui lòng gửi vị trí.', 'Tôi sẽ phản hồi khi dừng xe an toàn.'],
  PARTNER: ['Bên điều phối đã nhận thông tin.', 'Vui lòng chờ, chúng tôi đang liên hệ khách.', 'Khách đang ra điểm đón.'],
  RIDER: ['Tôi xác nhận chuyến và sẽ có mặt tại điểm đón đúng giờ đã đặt.', 'Tôi đang ra.', 'Tôi đang ở điểm đón đã gửi.', 'Tôi cần hỗ trợ tìm xe.'],
  ADMIN: ['Anh/chị tài xế vui lòng liên hệ khách liền sau khi nhận chuyến ạ!', 'GoViet247 đang kiểm tra.', 'Anh/chị vui lòng xác nhận điểm đón.', 'Thông tin chuyến đã được cập nhật.']
};
export const CHAT_BOOKING_NOTICE = 'Mở Liên hệ chuyến để nhắn GoViet247 khi cần hỗ trợ. Tài xế tham gia hội thoại sau khi nhận chuyến. Vui lòng bật chuông và thông báo để nhận phản hồi.';
export function chatCanSend(trip, actor) {
  if (actor.role === 'ADMIN') return !isRiderChatEnded(trip.status);
  if (['RIDER', 'PARTNER'].includes(actor.role)) return ['PENDING', ...CHAT_ACTIVE_STATUSES].includes(trip.status);
  return actor.role === 'DRIVER' && Boolean(trip.driverId) && CHAT_ACTIVE_STATUSES.includes(trip.status);
}
export function validateChatPayload(body) {
  const clientId = String(body.clientId || '');
  if (!/^[a-zA-Z0-9_-]{8,100}$/.test(clientId)) throw new Error('Mã tin nhắn không hợp lệ.');
  const kind = String(body.kind || 'TEXT');
  if (kind === 'TEXT') {
    const text = String(body.text || '').trim();
    if (!text || text.length > 2000) throw new Error('Tin nhắn cần từ 1 đến 2.000 ký tự.');
    return {
      clientId,
      kind,
      text
    };
  }
  if (kind === 'LOCATION') {
    const latitude = body.latitude,
      longitude = body.longitude;
    if (typeof latitude !== 'number' || typeof longitude !== 'number' || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error('Vị trí không hợp lệ.');
    return {
      clientId,
      kind,
      latitude,
      longitude,
      locationLabel: String(body.locationLabel || 'Vị trí được gửi').trim().slice(0, 300)
    };
  }
  throw new Error('Loại tin nhắn không hợp lệ.');
}

// Reject common phone-number formats without treating ordinary fares/times as phone numbers.
export function containsContactNumber(value) {
  const normalized = String(value || '').normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const candidates = normalized.match(/\+?\d(?:[\d\s()._\-–—/]*\d)?/g) || [];
  if (candidates.some(candidate => {
    const digits = candidate.replace(/\D/g, '');
    return /^(?:0[35789]\d{8}|02\d{9}|84[35789]\d{8}|842\d{9}|0084[35789]\d{8})$/.test(digits);
  })) return true;
  const words = {
    'khong': '0',
    'mot': '1',
    'hai': '2',
    'ba': '3',
    'bon': '4',
    'tu': '4',
    'nam': '5',
    'lam': '5',
    'sau': '6',
    'bay': '7',
    'tam': '8',
    'chin': '9'
  };
  const wordSequence = normalized.match(/(?:\b(?:khong|mot|hai|ba|bon|tu|nam|lam|sau|bay|tam|chin)\b[\s,._-]*){9,15}/g) || [];
  return wordSequence.some(sequence => {
    const digits = (sequence.match(/[a-z]+/g) || []).map(w => words[w] || '').join('');
    return /^(?:0[35789]\d{8}|84[35789]\d{8})$/.test(digits);
  });
}
export function assertNoContactNumber(value) {
  if (containsContactNumber(value)) throw Object.assign(new Error('Không được gửi số điện thoại cá nhân. Vui lòng liên hệ trong GoViet247 hoặc nhờ hỗ trợ.'), {code:'CHAT_CONTACT_BLOCKED'});
}

export const RIDER_CHAT_ENDED_NOTICE = 'Bạn không thể xem hoặc nhắn tin khi chuyến đã hoàn thành hoặc đã hủy. Nếu cần hỗ trợ, vui lòng liên hệ GoViet247 qua Zalo.';
export function isRiderChatEnded(status) { return ['COMPLETED', 'CANCELLED'].includes(String(status || '').trim().toUpperCase()); }

export function partnerChatSenderLabel(value) {
  const label = String(value || '').trim();
  const prefix = 'Đối Tác - ';
  if (!label) return 'Đối Tác';
  if (label.startsWith(prefix)) return label;
  const contactName = label.includes(' · ')
    ? label.slice(label.lastIndexOf(' · ') + 3).trim()
    : label;
  return contactName ? `${prefix}${contactName}` : 'Đối Tác';
}

// Older installed clients treat unknown kinds as locations; never send them IMAGE.
export function chatMessageForClient(message, supportsImages) {
  if (!message) return message;
  const safeMessage = message.senderRole === 'PARTNER'
    ? {...message, senderLabel: partnerChatSenderLabel(message.senderLabel)}
    : message;
  if (safeMessage.kind !== 'IMAGE' || supportsImages) return safeMessage;
  return {...safeMessage, kind:'TEXT', text:safeMessage.deletedAt ? null : 'Hình ảnh trong chuyến. Vui lòng cập nhật ứng dụng hoặc mở GoViet247 trên Web để xem.'};
}

export const DRIVER_CHAT_ENDED_NOTICE=RIDER_CHAT_ENDED_NOTICE;
export const COMPLETED_CHAT_NOTICE='Chuyến đã hoàn thành. Hội thoại đã đóng; chỉ Admin GoViet247 được xem lại lịch sử.';
