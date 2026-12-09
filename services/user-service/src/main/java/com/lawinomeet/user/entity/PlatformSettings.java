package com.lawinomeet.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "platform_settings")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PlatformSettings {

    @Id
    private Long id;

    @Column(name = "platform_commission_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal platformCommissionPercent;

    @Column(name = "platform_gst_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal platformGstPercent;

    @Column(name = "appointment_response_expiry_hours", nullable = false)
    private Integer appointmentResponseExpiryHours;

    @Column(name = "client_completion_confirm_hours", nullable = false, columnDefinition = "INT NOT NULL DEFAULT 24")
    private Integer clientCompletionConfirmHours;

    @Column(name = "cancellation_free_window_hours", nullable = false)
    private Integer cancellationFreeWindowHours;

    @Column(name = "free_cancellations_per_month", nullable = false)
    private Integer freeCancellationsPerMonth;

    @Column(name = "standard_cancel_refund_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal standardCancelRefundPercent;

    @Column(name = "late_cancel_refund_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal lateCancelRefundPercent;

    @Column(name = "minimum_withdrawal_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal minimumWithdrawalAmount;

    @Column(name = "maintenance_mode", nullable = false)
    private Boolean maintenanceMode;

    @Column(name = "maintenance_message", length = 500)
    private String maintenanceMessage;

    @Column(name = "last_updated_by", length = 120)
    private String lastUpdatedBy;

    @Column(name = "last_audit_reason", length = 500)
    private String lastAuditReason;

    @Column(name = "updated_at")
    private Instant updatedAt;
}
