// Only verified Rider phone variants are passed to these authorization predicates.
export function normalizePartnerPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (/^0[35789]\d{8}$/.test(digits)) return `+84${digits.slice(1)}`;
  if (/^84[35789]\d{8}$/.test(digits)) return `+${digits}`;
  return null;
}
function canonicalPartnerPhones(phones) {
  return [...new Set(phones.map(normalizePartnerPhone).filter(Boolean))];
}

export function partnerRiderCompletionWhere(phones) {
  const canonical = canonicalPartnerPhones(phones);
  if (!canonical.length) return { id: '__no_partner_rider_access__' };
  const activeMember = { isActive: true, phone: { in: canonical } };
  return {
    partnerCompanyId: { not: null },
    partnerCompany: { isActive: true },
    OR: [
      { partnerCompany: { managementPhone: { in: canonical } } },
      { partnerAssignedTo: activeMember },
      { partnerCompany: { members: { some: { ...activeMember, role: 'ADMIN' } } } },
    ],
  };
}

export function partnerRiderAccessWhere(phones = []) {
  const where = partnerRiderCompletionWhere(phones);
  if (!where.OR) return where;
  // The original booker can still follow the trip after handing it over.
  where.OR.push({ partnerCreatedBy: { isActive: true, phone: { in: canonicalPartnerPhones(phones) } } });
  return where;
}

export async function getPartnerRiderContext(db, trip, phones) {
  if (!trip?.partnerCompanyId) return null;
  return db.trip.findFirst({
    where: { id: trip.id, ...partnerRiderAccessWhere(phones) },
    include: {
      partnerCompany: {
        include: {
          members: {
            where: { isActive: true, phone: { in: canonicalPartnerPhones(phones) } },
            select: { phone: true, displayName: true },
            orderBy: { id: 'asc' },
          },
        },
      },
    },
  });
}

export async function partnerParticipantPhones(db, trip) {
  const company = await db.partnerCompany.findUnique({ where: { id: trip.partnerCompanyId } });
  if (!company?.isActive) return [];
  const memberIds = [trip.partnerCreatedById, trip.partnerAssignedToId].filter(Boolean);
  const members = await db.partnerMember.findMany({
    where: {
      companyId: company.id, isActive: true,
      OR: [{ id: { in: memberIds } }, { role: 'ADMIN' }],
    },
    select: { phone: true },
  });
  return canonicalPartnerPhones([company.managementPhone, ...members.map(member => member.phone)]);
}
