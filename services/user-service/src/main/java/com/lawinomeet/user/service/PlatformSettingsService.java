package com.lawinomeet.user.service;

import com.lawinomeet.user.entity.AuditLog;
import com.lawinomeet.user.entity.PlatformSettings;
import com.lawinomeet.user.repository.AuditLogRepository;
import com.lawinomeet.user.repository.ClientProfileRepository;
import com.lawinomeet.user.repository.LawFirmRepository;
import com.lawinomeet.user.repository.LawyerProfileRepository;
import com.lawinomeet.user.repository.PlatformSettingsRepository;
import com.lawinomeet.user.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class PlatformSettingsService {

    private static final Long SETTINGS_ID = 1L;
    private static final String DEFAULT_MAINTENANCE_MSG =
            "Platform is currently under maintenance. New appointment bookings and checkouts are temporarily paused while ongoing hearings continue safely.";

    private final PlatformSettingsRepository settingsRepository;
    private final AuditLogRepository auditLogRepository;
    private final ClientProfileRepository clientProfileRepository;
    private final LawyerProfileRepository lawyerProfileRepository;
    private final LawFirmRepository lawFirmRepository;
    private final LawyerService lawyerService;

    @Transactional
    public PlatformSettings getSettings() {
        return settingsRepository.findById(SETTINGS_ID).orElseGet(() ->
                settingsRepository.save(PlatformSettings.builder()
                        .id(SETTINGS_ID)
                        .platformCommissionPercent(new BigDecimal("10.00"))
                        .platformGstPercent(new BigDecimal("18.00"))
                        .appointmentResponseExpiryHours(48)
                        .clientCompletionConfirmHours(24)
                        .cancellationFreeWindowHours(2)
                        .freeCancellationsPerMonth(1)
                        .standardCancelRefundPercent(new BigDecimal("90.00"))
                        .lateCancelRefundPercent(new BigDecimal("80.00"))
                        .minimumWithdrawalAmount(new BigDecimal("1000.00"))
                        .maintenanceMode(false)
                        .maintenanceMessage(DEFAULT_MAINTENANCE_MSG)
                        .lastUpdatedBy("System Default")
                        .lastAuditReason("Initial platform defaults")
                        .updatedAt(Instant.now())
                        .build())
        );
    }

    @Transactional
    public Map<String, Object> updateSettings(UserPrincipal admin, Map<String, Object> body) {
        PlatformSettings current = getSettings();
        boolean wasMaintenance = Boolean.TRUE.equals(current.getMaintenanceMode());

        if (body.get("platformCommissionPercent") != null) {
            current.setPlatformCommissionPercent(clampPercent(toBigDecimal(body.get("platformCommissionPercent"), current.getPlatformCommissionPercent()), 0, 50));
        }
        if (body.get("platformGstPercent") != null) {
            current.setPlatformGstPercent(clampPercent(toBigDecimal(body.get("platformGstPercent"), current.getPlatformGstPercent()), 0, 50));
        }
        if (body.get("appointmentResponseExpiryHours") != null) {
            current.setAppointmentResponseExpiryHours(clampInt(toInt(body.get("appointmentResponseExpiryHours"), current.getAppointmentResponseExpiryHours()), 1, 168));
        }
        if (body.get("clientCompletionConfirmHours") != null) {
            current.setClientCompletionConfirmHours(clampInt(toInt(body.get("clientCompletionConfirmHours"), current.getClientCompletionConfirmHours() != null ? current.getClientCompletionConfirmHours() : 24), 1, 168));
        }
        if (body.get("cancellationFreeWindowHours") != null) {
            current.setCancellationFreeWindowHours(clampInt(toInt(body.get("cancellationFreeWindowHours"), current.getCancellationFreeWindowHours()), 1, 72));
        }
        if (body.get("freeCancellationsPerMonth") != null) {
            current.setFreeCancellationsPerMonth(clampInt(toInt(body.get("freeCancellationsPerMonth"), current.getFreeCancellationsPerMonth()), 0, 10));
        }
        if (body.get("standardCancelRefundPercent") != null) {
            current.setStandardCancelRefundPercent(clampPercent(toBigDecimal(body.get("standardCancelRefundPercent"), current.getStandardCancelRefundPercent()), 0, 100));
        }
        if (body.get("lateCancelRefundPercent") != null) {
            current.setLateCancelRefundPercent(clampPercent(toBigDecimal(body.get("lateCancelRefundPercent"), current.getLateCancelRefundPercent()), 0, 100));
        }
        if (body.get("minimumWithdrawalAmount") != null) {
            BigDecimal minW = toBigDecimal(body.get("minimumWithdrawalAmount"), current.getMinimumWithdrawalAmount());
            current.setMinimumWithdrawalAmount(minW.max(new BigDecimal("1.00")));
        }
        if (body.get("maintenanceMode") != null) {
            current.setMaintenanceMode(Boolean.parseBoolean(String.valueOf(body.get("maintenanceMode"))));
        }
        if (body.get("maintenanceMessage") != null && !String.valueOf(body.get("maintenanceMessage")).isBlank()) {
            current.setMaintenanceMessage(String.valueOf(body.get("maintenanceMessage")).trim());
        } else if (current.getMaintenanceMessage() == null || current.getMaintenanceMessage().isBlank()) {
            current.setMaintenanceMessage(DEFAULT_MAINTENANCE_MSG);
        }

        String reason = body.get("reason") != null && !String.valueOf(body.get("reason")).isBlank()
                ? String.valueOf(body.get("reason")).trim()
                : "Global platform policy updated by Super Admin";
        String adminName = admin != null && admin.getUsername() != null ? admin.getUsername() : "Super Admin";
        current.setLastUpdatedBy(adminName);
        current.setLastAuditReason(reason);
        current.setUpdatedAt(Instant.now());

        PlatformSettings saved = settingsRepository.save(current);

        String newSummary = String.format("fee=%s%%,gst=%s%%,std=%s%%,late=%s%%,maint=%s",
                saved.getPlatformCommissionPercent(),
                saved.getPlatformGstPercent(),
                saved.getStandardCancelRefundPercent(),
                saved.getLateCancelRefundPercent(),
                saved.getMaintenanceMode());
        if (newSummary.length() > 100) {
            newSummary = newSummary.substring(0, 100);
        }

        auditLogRepository.save(AuditLog.builder()
                .publicId(java.util.UUID.randomUUID().toString())
                .adminUserPublicId(admin != null ? admin.getPublicId() : "SYSTEM")
                .adminUsername(adminName.length() > 50 ? adminName.substring(0, 50) : adminName)
                .action("SYSTEM_SETTINGS_UPDATED")
                .entityType("CONFIGURATION")
                .entityPublicId("GLOBAL")
                .previousValue("maintenance=" + wasMaintenance)
                .newValue(newSummary)
                .reason(reason)
                .build());

        int broadcastCount = 0;
        boolean nowMaintenance = Boolean.TRUE.equals(saved.getMaintenanceMode());
        if (nowMaintenance && !wasMaintenance) {
            broadcastCount = broadcastToAllUsers(
                    admin,
                    "Platform Maintenance Mode Enabled",
                    saved.getMaintenanceMessage()
            );
        } else if (!nowMaintenance && wasMaintenance) {
            broadcastCount = broadcastToAllUsers(
                    admin,
                    "Platform Back Online",
                    "Scheduled maintenance is complete. New appointment bookings and wallet checkouts are now active."
            );
        }

        return Map.of(
                "settings", saved,
                "maintenanceBroadcastCount", broadcastCount
        );
    }

    private int broadcastToAllUsers(UserPrincipal admin, String title, String message) {
        Set<String> recipients = new LinkedHashSet<>();
        clientProfileRepository.findAll().forEach(c -> {
            if (c.getUserPublicId() != null) recipients.add(c.getUserPublicId());
        });
        lawyerProfileRepository.findAll().forEach(l -> {
            if (l.getUserPublicId() != null) recipients.add(l.getUserPublicId());
        });
        lawFirmRepository.findAll().forEach(f -> {
            if (f.getAdminUserPublicId() != null) recipients.add(f.getAdminUserPublicId());
        });

        String senderId = admin != null ? admin.getPublicId() : "admin";
        for (String recipientId : recipients) {
            try {
                lawyerService.dispatchNotification(recipientId, "SYSTEM_ALERT", title, message, "MAINTENANCE_MODE", senderId);
            } catch (Exception ex) {
                log.warn("Failed to deliver maintenance notification to {}: {}", recipientId, ex.getMessage());
            }
        }
        log.info("Dispatched '{}' notification to {} users (clients, lawyers, firms)", title, recipients.size());
        return recipients.size();
    }

    private BigDecimal toBigDecimal(Object val, BigDecimal fallback) {
        try {
            return new BigDecimal(String.valueOf(val));
        } catch (Exception e) {
            return fallback;
        }
    }

    private int toInt(Object val, int fallback) {
        try {
            return Integer.parseInt(String.valueOf(val));
        } catch (Exception e) {
            return fallback;
        }
    }

    private BigDecimal clampPercent(BigDecimal val, double min, double max) {
        BigDecimal minBd = BigDecimal.valueOf(min);
        BigDecimal maxBd = BigDecimal.valueOf(max);
        if (val.compareTo(minBd) < 0) return minBd;
        if (val.compareTo(maxBd) > 0) return maxBd;
        return val;
    }

    private int clampInt(int val, int min, int max) {
        return Math.max(min, Math.min(max, val));
    }
}
