import apiClient from './client';

const payload = (response) => response?.data?.data;
const listPayload = (value) => Array.isArray(value) ? value : (Array.isArray(value?.content) ? value.content : []);
const unavailable = (feature) => {
  throw new Error(`${feature} is not connected to a live administrative API yet.`);
};

export const adminApi = {
  getOverviewStats: async () => {
    const [users, appointments] = await Promise.all([
      apiClient.get('/api/admin/overview/stats'),
      apiClient.get('/api/admin/appointments/stats'),
    ]);
    return {
      success: true,
      data: {
        totalClients: payload(users)?.totalClients ?? 0,
        totalLawyers: payload(users)?.totalLawyers ?? 0,
        totalFirms: payload(users)?.totalFirms ?? 0,
        pendingVerifications: payload(users)?.pendingVerifications ?? 0,
        totalAppointments: payload(appointments)?.totalAppointments ?? 0,
        confirmedAppointments: payload(appointments)?.confirmed ?? 0,
        pendingAppointments: payload(appointments)?.pending ?? 0,
        completedAppointments: payload(appointments)?.completed ?? 0,
      },
    };
  },

  getClients: async () => {
    const res = await apiClient.get('/api/admin/clients');
    return {
      success: true,
      data: listPayload(payload(res)).map((client) => ({
        publicId: client.userPublicId || client.publicId || null,
        username: client.username || null,
        fullName: client.fullName || null,
        phone: client.phone || null,
        city: client.city || null,
        registeredAt: client.createdAt || null,
      })),
    };
  },

  updateClientStatus: async (publicId, status, reason = '') => {
    const res = await apiClient.patch(`/api/admin/clients/${encodeURIComponent(publicId)}/status`, { status, reason });
    return res.data;
  },
  addClientNote: () => unavailable('Client notes'),

  getAdvocates: async () => {
    const res = await apiClient.get('/api/admin/advocates');
    return {
      success: true,
      data: listPayload(payload(res)).map((advocate) => ({
        publicId: advocate.userPublicId || advocate.publicId || null,
        userPublicId: advocate.userPublicId || null,
        username: advocate.username || null,
        fullName: advocate.fullName || null,
        barCouncilNumber: advocate.enrollmentNumber || advocate.qualification || null,
        barCouncil: advocate.barCouncil || null,
        enrollmentNumber: advocate.enrollmentNumber || null,
        enrollmentYear: advocate.enrollmentYear ?? null,
        verificationDriveLink: advocate.verificationDriveLink || null,
        verificationNotes: advocate.verificationNotes || null,
        verificationRequestedAt: advocate.verificationRequestedAt || null,
        qualification: advocate.qualification || null,
        city: advocate.city || null,
        experienceYears: advocate.experienceYears ?? null,
        verificationStatus: advocate.verificationStatus || null,
        profileStatus: advocate.publicProfileStatus || null,
        services: advocate.services || [],
        firmAffiliation: advocate.associatedFirmName ? { firmName: advocate.associatedFirmName } : null,
      })),
    };
  },

  updateAdvocateVerification: async (publicId, verificationStatus, reason = '') => {
    const res = await apiClient.patch(`/api/admin/advocates/${encodeURIComponent(publicId)}/verification`, { status: verificationStatus, reason });
    return res.data;
  },

  updateAdvocateAccountStatus: async (publicId, accountStatus, reason = '') => {
    const res = await apiClient.patch(`/api/admin/advocates/${encodeURIComponent(publicId)}/status`, { status: accountStatus, reason });
    return res.data;
  },

  getFirms: async () => {
    const res = await apiClient.get('/api/admin/firms');
    return {
      success: true,
      data: listPayload(payload(res)).map((firm) => ({
        publicId: firm.publicId || null,
        firmName: firm.firmName || null,
        slug: firm.slug || null,
        city: firm.city || null,
        state: firm.state || null,
        contactEmail: firm.contactEmail || null,
        contactPhone: firm.contactPhone || null,
        verificationStatus: firm.verificationStatus || null,
      })),
    };
  },

  updateFirmVerification: async (publicId, verificationStatus, reason = '') => {
    const res = await apiClient.patch(`/api/admin/firms/${encodeURIComponent(publicId)}/verification`, { status: verificationStatus, reason });
    return res.data;
  },

  updateFirmAccountStatus: async (publicId, accountStatus, reason = '') => {
    const res = await apiClient.patch(`/api/admin/firms/${encodeURIComponent(publicId)}/status`, { status: accountStatus, reason });
    return res.data;
  },

  getAppointments: async (params = {}) => {
    const res = await apiClient.get('/api/admin/appointments', { params });
    return {
      success: true,
      data: listPayload(payload(res)).map((appointment) => ({
        publicId: appointment.publicId,
        appointmentId: appointment.shortUid || appointment.publicId,
        status: appointment.appointmentStatus,
        clientUsername: appointment.clientUsername || null,
        lawyerUsername: appointment.lawyerUsername || null,
        clientUserPublicId: appointment.clientUserPublicId || null,
        lawyerUserPublicId: appointment.lawyerUserPublicId || null,
        consultationReason: appointment.consultationReason || null,
        consultationType: appointment.consultationType || null,
        requestedAt: appointment.requestedAt || appointment.createdAt || null,
        scheduledStartAt: appointment.startTime || appointment.slot?.startTime || null,
        scheduledEndAt: appointment.endTime || appointment.slot?.endTime || null,
        fee: appointment.fee ?? null,
        paymentStatus: appointment.paymentStatus || null,
        meetingRoomPublicId: appointment.meetingRoomPublicId || null,
      })),
    };
  },

  escalateAppointment: async (publicId, reason = '', notes = '') => {
    const res = await apiClient.post(`/api/admin/appointments/${encodeURIComponent(publicId)}/escalate`, { reason, notes });
    return res.data;
  },

  getSupportTickets: () => unavailable('Support tickets'),
  updateTicketStatus: () => unavailable('Support ticket updates'),
  sendTicketMessage: () => unavailable('Support ticket messaging'),
  getFinanceOverview: () => unavailable('Finance overview'),
  approveRefund: async (appointmentPublicId, reason = '') => {
    const res = await apiClient.post(`/api/admin/appointments/${encodeURIComponent(appointmentPublicId)}/full-refund`, { reason });
    return res.data;
  },
  getWithdrawals: async (params = {}) => {
    const res = await apiClient.get('/api/admin/withdrawals', { params });
    return { success: true, data: listPayload(payload(res)) };
  },
  updateWithdrawalStatus: async (publicId, body) => {
    const res = await apiClient.patch(`/api/admin/withdrawals/${encodeURIComponent(publicId)}`, body);
    return res.data;
  },
  getReports: () => unavailable('Moderation reports'),
  updateReportStatus: () => unavailable('Moderation report updates'),
  getSettings: () => unavailable('Platform settings'),
  updateSettings: () => unavailable('Platform settings'),

  getAuditLogs: async (params = {}) => {
    const res = await apiClient.get('/api/admin/audit-logs', { params });
    return { success: true, data: listPayload(payload(res)) };
  },

  recordAuditLog: async (action, entityType, entityId, newValue, reason = '') => {
    const res = await apiClient.post('/api/admin/audit-logs', {
      action,
      entityType,
      entityId,
      newValue,
      reason,
    });
    return res.data;
  },
};
