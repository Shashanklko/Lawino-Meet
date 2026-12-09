package com.lawinomeet.user.dto;

import com.lawinomeet.user.entity.TransactionStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminWithdrawalDto {
    private String publicId;
    private String userPublicId;
    private String username;
    private String userRole;
    private BigDecimal amount;
    private TransactionStatus status;
    private String referenceId;
    private String description;
    private String paymentMethod;
    private BigDecimal balanceAfter;
    private Instant createdAt;
}
