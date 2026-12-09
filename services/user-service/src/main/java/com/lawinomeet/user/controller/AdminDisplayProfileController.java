package com.lawinomeet.user.controller;

import com.lawinomeet.user.dto.AdminDisplayProfileDto;
import com.lawinomeet.user.dto.ApiResponse;
import com.lawinomeet.user.repository.ClientProfileRepository;
import com.lawinomeet.user.repository.LawyerProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users/admin/display-profiles")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class AdminDisplayProfileController {

    private static final int MAX_PROFILES = 100;
    private final ClientProfileRepository clientProfiles;
    private final LawyerProfileRepository lawyerProfiles;

    /** Returns only names and usernames required for an administrator's appointment record. */
    @GetMapping
    public ResponseEntity<ApiResponse<List<AdminDisplayProfileDto>>> getDisplayProfiles(
            @RequestParam List<String> userPublicIds) {
        if (userPublicIds == null || userPublicIds.isEmpty() || userPublicIds.size() > MAX_PROFILES) {
            return ResponseEntity.badRequest().body(ApiResponse.<List<AdminDisplayProfileDto>>builder()
                    .success(false).message("Supply between 1 and 100 user IDs").data(List.of()).build());
        }

        Map<String, AdminDisplayProfileDto> profiles = new LinkedHashMap<>();
        clientProfiles.findAllByUserPublicIdIn(userPublicIds).forEach(profile -> profiles.put(
                profile.getUserPublicId(), AdminDisplayProfileDto.builder()
                        .userPublicId(profile.getUserPublicId()).username(profile.getUsername())
                        .fullName(profile.getFullName()).role("CLIENT").build()));
        lawyerProfiles.findAllByUserPublicIdIn(userPublicIds).forEach(profile -> profiles.put(
                profile.getUserPublicId(), AdminDisplayProfileDto.builder()
                        .userPublicId(profile.getUserPublicId()).username(profile.getUsername())
                        .fullName(profile.getFullName()).role("LAWYER").build()));

        return ResponseEntity.ok(ApiResponse.ok("Display profiles retrieved", new ArrayList<>(profiles.values())));
    }
}
