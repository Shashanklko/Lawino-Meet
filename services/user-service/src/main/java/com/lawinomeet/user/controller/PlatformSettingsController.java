package com.lawinomeet.user.controller;

import com.lawinomeet.user.dto.ApiResponse;
import com.lawinomeet.user.entity.PlatformSettings;
import com.lawinomeet.user.service.PlatformSettingsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/platform")
@RequiredArgsConstructor
public class PlatformSettingsController {

    private final PlatformSettingsService platformSettingsService;

    @GetMapping("/settings")
    public ResponseEntity<ApiResponse<PlatformSettings>> getPublicSettings() {
        return ResponseEntity.ok(ApiResponse.ok("Platform settings retrieved", platformSettingsService.getSettings()));
    }
}
