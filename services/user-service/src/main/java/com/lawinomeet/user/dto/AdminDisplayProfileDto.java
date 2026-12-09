package com.lawinomeet.user.dto;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class AdminDisplayProfileDto {
    String userPublicId;
    String username;
    String fullName;
    String role;
}
