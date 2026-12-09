package com.lawinomeet.user.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RefundFundsRequest {

    @NotBlank(message = "Client user public ID is required")
    private String clientUserPublicId;

    private String lawyerUserPublicId;

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.00", message = "Amount cannot be negative")
    private BigDecimal amount;

    private BigDecimal chargedAmount;

    private BigDecimal lawyerFee;

    private BigDecimal platformFee;

    private BigDecimal gstAmount;

    private BigDecimal lawyerRetainedAmount;

    private BigDecimal platformFeeRetainedAmount;

    private BigDecimal gstRetainedAmount;

    @NotBlank(message = "Appointment public ID is required")
    private String appointmentPublicId;

    private String description;
}
