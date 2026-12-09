package com.lawinomeet.user.service;

import com.lawinomeet.user.dto.*;
import com.lawinomeet.user.entity.*;
import com.lawinomeet.user.exception.ApiException;
import com.lawinomeet.user.repository.FirmMemberRepository;
import com.lawinomeet.user.repository.LawyerProfileRepository;
import com.lawinomeet.user.repository.LegalServiceRepository;
import com.lawinomeet.user.repository.LegalSpecializationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.time.Year;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class LawyerService {

    private final LawyerProfileRepository lawyerProfileRepository;
    private final LegalSpecializationRepository specializationRepository;
    private final LegalServiceRepository legalServiceRepository;
    private final FirmMemberRepository firmMemberRepository;

    @Value("${app.services.notification-service-url:http://localhost:8085}")
    private String notificationServiceUrl;

    @Value("${app.admin.user-public-id:55555555-5555-5555-5555-555555555555}")
    private String platformAdminUserPublicId;

    @Transactional
    public LawyerProfileDto getOrCreateMyProfile(String userPublicId, String username) {
        LawyerProfile profile = lawyerProfileRepository.findByUserPublicId(userPublicId)
                .orElseGet(() -> {
                    String slug = generateSlug(username);
                    LawyerProfile newProfile = LawyerProfile.builder()
                            .userPublicId(userPublicId)
                            .username(username)
                            .slug(slug)
                            .fullName(username)
                            .city("Delhi")
                            .country("India")
                            .messagingEnabled(true)
                            .verificationStatus(VerificationStatus.VERIFIED)
                            .publicProfileStatus(ProfileStatus.PUBLISHED)
                            .build();
                    return lawyerProfileRepository.save(newProfile);
                });

        return enrichWithFirmInfo(profile);
    }

    @Transactional
    public LawyerProfileDto updateMyProfile(String userPublicId, String username, UpdateLawyerProfileRequest request) {
        LawyerProfile profile = lawyerProfileRepository.findByUserPublicId(userPublicId)
                .orElseGet(() -> LawyerProfile.builder()
                        .userPublicId(userPublicId)
                        .username(username)
                        .slug(generateSlug(username))
                        .verificationStatus(VerificationStatus.VERIFIED)
                        .publicProfileStatus(ProfileStatus.PUBLISHED)
                        .build());

        if (request.getFullName() != null) profile.setFullName(request.getFullName().trim());
        if (request.getBiography() != null) profile.setBiography(request.getBiography().trim());
        if (request.getProfileImageUrl() != null) profile.setProfileImageUrl(request.getProfileImageUrl().trim());
        if (request.getQualification() != null) profile.setQualification(request.getQualification().trim());
        if (request.getExperienceYears() != null) profile.setExperienceYears(request.getExperienceYears());
        if (request.getPhone() != null) profile.setPhone(request.getPhone().trim());
        if (request.getEmailPublic() != null) profile.setEmailPublic(request.getEmailPublic().trim());
        if (request.getCity() != null) profile.setCity(request.getCity().trim());
        if (request.getState() != null) profile.setState(request.getState().trim());
        if (request.getCountry() != null) profile.setCountry(request.getCountry().trim());
        if (request.getMessagingEnabled() != null) profile.setMessagingEnabled(request.getMessagingEnabled());
        if (request.getPublicProfileStatus() != null) profile.setPublicProfileStatus(request.getPublicProfileStatus());
        if (request.getWorkingDays() != null) profile.setWorkingDays(request.getWorkingDays().trim());
        if (request.getWorkingHoursStart() != null) profile.setWorkingHoursStart(request.getWorkingHoursStart().trim());
        if (request.getWorkingHoursEnd() != null) profile.setWorkingHoursEnd(request.getWorkingHoursEnd().trim());
        if (request.getBreakStartTime() != null) profile.setBreakStartTime(request.getBreakStartTime().trim());
        if (request.getBreakEndTime() != null) profile.setBreakEndTime(request.getBreakEndTime().trim());
        if (request.getTimeZone() != null) profile.setTimeZone(request.getTimeZone().trim());
        if (request.getAvailabilityStatus() != null) profile.setAvailabilityStatus(request.getAvailabilityStatus().trim());
        if (request.getChamberAddress() != null) profile.setChamberAddress(request.getChamberAddress().trim());

        if (request.getSpecializationIds() != null) {
            Set<LegalSpecialization> specs = new HashSet<>(specializationRepository.findAllById(request.getSpecializationIds()));
            profile.setSpecializations(specs);
        }

        LawyerProfile saved = lawyerProfileRepository.save(profile);
        log.info("Updated professional lawyer profile for user: {}", username);
        return enrichWithFirmInfo(saved);
    }

    @Transactional
    public LawyerProfileDto updateProfilePhoto(String userPublicId, String photoUrl) {
        LawyerProfile profile = lawyerProfileRepository.findByUserPublicId(userPublicId)
                .orElseThrow(() -> new ApiException("Lawyer profile not found", HttpStatus.NOT_FOUND, "LAWYER_NOT_FOUND"));
        profile.setProfileImageUrl(photoUrl);
        LawyerProfile saved = lawyerProfileRepository.save(profile);
        return enrichWithFirmInfo(saved);
    }

    @Transactional
    public boolean toggleMessaging(String userPublicId, boolean enabled) {
        LawyerProfile profile = lawyerProfileRepository.findByUserPublicId(userPublicId)
                .orElseThrow(() -> new ApiException("Lawyer profile not found", HttpStatus.NOT_FOUND, "LAWYER_NOT_FOUND"));
        profile.setMessagingEnabled(enabled);
        lawyerProfileRepository.save(profile);
        log.info("Messaging toggled to {} for lawyer: {}", enabled, profile.getUsername());
        return enabled;
    }

    @Transactional
    public LegalServiceDto addLegalService(String userPublicId, CreateLegalServiceRequest request) {
        LawyerProfile profile = lawyerProfileRepository.findByUserPublicId(userPublicId)
                .orElseThrow(() -> new ApiException("Lawyer profile not found", HttpStatus.NOT_FOUND, "LAWYER_NOT_FOUND"));

        LegalService existing = profile.getServices() != null
                ? profile.getServices().stream()
                        .filter(s -> s.getConsultationType() == request.getConsultationType() && s.isActive())
                        .findFirst()
                        .orElse(null)
                : null;

        if (existing != null) {
            existing.setServiceName(request.getServiceName().trim());
            if (request.getDescription() != null) {
                existing.setDescription(request.getDescription());
            }
            existing.setDurationMinutes(request.getDurationMinutes());
            existing.setConsultationFee(request.getConsultationFee());
            existing.setCurrency(request.getCurrency());
            return LegalServiceDto.fromEntity(legalServiceRepository.save(existing));
        }

        LegalService service = LegalService.builder()
                .lawyerProfile(profile)
                .serviceName(request.getServiceName().trim())
                .description(request.getDescription())
                .consultationType(request.getConsultationType())
                .durationMinutes(request.getDurationMinutes())
                .consultationFee(request.getConsultationFee())
                .currency(request.getCurrency())
                .isActive(true)
                .build();

        LegalService saved = legalServiceRepository.save(service);
        return LegalServiceDto.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public LawyerProfileDto getLawyerPublicProfile(String identifier) {
        LawyerProfile profile = lawyerProfileRepository.findBySlugIgnoreCase(identifier)
                .or(() -> lawyerProfileRepository.findByUsernameIgnoreCase(identifier))
                .or(() -> lawyerProfileRepository.findByShortUid(identifier))
                .or(() -> lawyerProfileRepository.findByUserPublicId(identifier))
                .orElseThrow(() -> new ApiException("Lawyer profile not found: " + identifier, HttpStatus.NOT_FOUND, "LAWYER_NOT_FOUND"));

        return enrichWithFirmInfo(profile);
    }

    @Transactional(readOnly = true)
    public List<LegalServiceDto> getLawyerServices(String identifier) {
        LawyerProfile profile = lawyerProfileRepository.findBySlugIgnoreCase(identifier)
                .or(() -> lawyerProfileRepository.findByUsernameIgnoreCase(identifier))
                .or(() -> lawyerProfileRepository.findByShortUid(identifier))
                .or(() -> lawyerProfileRepository.findByUserPublicId(identifier))
                .orElse(null);

        if (profile == null) {
            return List.of();
        }

        return legalServiceRepository.findAllByLawyerProfileIdAndIsActiveTrue(profile.getId())
                .stream()
                .map(LegalServiceDto::fromEntity)
                .toList();
    }

    @Transactional
    public LawyerProfileDto submitVerificationRequest(String userPublicId, VerificationRequestDto request) {
        LawyerProfile profile = lawyerProfileRepository.findByUserPublicId(userPublicId)
                .orElseThrow(() -> new ApiException("Lawyer profile not found", HttpStatus.NOT_FOUND, "LAWYER_NOT_FOUND"));

        if (request.getBarCouncil() != null && !request.getBarCouncil().isBlank()) {
            profile.setBarCouncil(request.getBarCouncil().trim());
        }
        if (request.getEnrollmentNumber() != null && !request.getEnrollmentNumber().isBlank()) {
            profile.setEnrollmentNumber(request.getEnrollmentNumber().trim());
        }
        if (request.getEnrollmentYear() != null) {
            profile.setEnrollmentYear(request.getEnrollmentYear());
            int derived = Math.max(0, Year.now().getValue() - request.getEnrollmentYear());
            profile.setExperienceYears(derived);
        }
        if (request.getDriveLink() != null) {
            profile.setVerificationDriveLink(request.getDriveLink().trim());
        }
        if (request.getReason() != null) {
            profile.setVerificationNotes(request.getReason().trim());
        }
        profile.setVerificationStatus(VerificationStatus.PENDING);
        profile.setVerificationRequestedAt(Instant.now());

        LawyerProfile saved = lawyerProfileRepository.save(profile);

        dispatchNotification(
                platformAdminUserPublicId,
                "SYSTEM_ALERT",
                "Advocate Verification Requested",
                String.format("Advocate %s (@%s) requested Bar Council verification (%s / %s).",
                        saved.getFullName() != null ? saved.getFullName() : saved.getUsername(),
                        saved.getUsername(),
                        saved.getBarCouncil() != null ? saved.getBarCouncil() : "Bar Council",
                        saved.getEnrollmentNumber() != null ? saved.getEnrollmentNumber() : "Roll ID"),
                "LAWYER_PROFILE",
                saved.getUserPublicId()
        );

        return enrichWithFirmInfo(saved);
    }

    public void dispatchNotification(String recipientUserPublicId, String type, String title,
                                     String message, String referenceType, String referenceId) {
        if (recipientUserPublicId == null || recipientUserPublicId.isBlank()) return;
        try {
            Map<String, Object> req = new HashMap<>();
            req.put("recipientUserPublicId", recipientUserPublicId);
            req.put("type", type);
            req.put("title", title);
            req.put("message", message);
            req.put("relatedEntityType", referenceType);
            req.put("relatedEntityPublicId", referenceId);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(req, headers);
            new RestTemplate().postForEntity(notificationServiceUrl + "/api/notifications/events", entity, String.class);
        } catch (Exception e) {
            log.warn("Notification dispatch skipped or unreachable ({}): {}", notificationServiceUrl, e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public Page<LawyerProfileDto> getPublicLawyers(Pageable pageable) {
        return lawyerProfileRepository.findAllByVerificationStatusAndPublicProfileStatus(
                VerificationStatus.VERIFIED, ProfileStatus.PUBLISHED, pageable
        ).map(this::enrichWithFirmInfo);
    }

    private LawyerProfileDto enrichWithFirmInfo(LawyerProfile profile) {
        LawyerProfileDto dto = LawyerProfileDto.fromEntity(profile);
        List<FirmMember> memberships = firmMemberRepository
                .findAllByLawyerUserPublicId(profile.getUserPublicId());

        memberships.stream()
                .filter(m -> m.getMembershipStatus() == MembershipStatus.ACCEPTED)
                .findFirst()
                .ifPresent(m -> {
                    dto.setAssociatedFirmName(m.getFirm().getFirmName());
                    dto.setAssociatedFirmSlug(m.getFirm().getSlug());
                });

        return dto;
    }

    private String generateSlug(String username) {
        String base = username.trim().toLowerCase().replaceAll("[^a-z0-9]", "-");
        String candidate = base;
        int count = 1;
        while (lawyerProfileRepository.existsBySlugIgnoreCase(candidate)) {
            candidate = base + "-" + count++;
        }
        return candidate;
    }
}
