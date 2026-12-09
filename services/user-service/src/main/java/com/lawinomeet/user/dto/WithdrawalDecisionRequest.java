package com.lawinomeet.user.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WithdrawalDecisionRequest {
    private String action; // APPROVE or REJECT
    private String payoutReference;
    private String notes;
}
