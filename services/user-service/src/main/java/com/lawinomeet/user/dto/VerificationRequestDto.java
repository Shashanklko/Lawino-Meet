package com.lawinomeet.user.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VerificationRequestDto {
    private String barCouncil;
    private String enrollmentNumber;
    private Integer enrollmentYear;
    private String driveLink;
    private String reason;
}
