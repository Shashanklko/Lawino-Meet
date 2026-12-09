package com.lawinomeet.user.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.core.ResponseInputStream;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Slf4j
@Service
public class StorageService {

    @Value("${app.s3.bucket-name:lawinomeet-assests}")
    private String bucketName;

    @Value("${app.s3.region:us-east-1}")
    private String region;

    @Value("${app.s3.access-key:}")
    private String accessKey;

    @Value("${app.s3.secret-key:}")
    private String secretKey;

    @Value("${app.storage.local-dir:./uploads}")
    private String localStorageDir;

    public String storeProfilePhoto(MultipartFile file, String userPublicId) {
        return storeProfilePhoto(file, userPublicId, false);
    }

    public String storeLawyerProfilePhoto(MultipartFile file, String userPublicId) {
        return storeProfilePhoto(file, userPublicId, true);
    }

    private String storeProfilePhoto(MultipartFile file, String userPublicId, boolean lawyerPhoto) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Cannot upload empty file");
        }

        String originalFilename = file.getOriginalFilename();
        String extension = "";
        if (originalFilename != null && originalFilename.contains(".")) {
            extension = originalFilename.substring(originalFilename.lastIndexOf(".")).toLowerCase();
        } else {
            extension = ".jpg";
        }

        String uniqueFileName = "avatar_" + UUID.randomUUID().toString().substring(0, 8) + extension;
        String s3Key = "profiles/" + userPublicId + "/" + uniqueFileName;

        // Try S3 first (supporting both explicit credentials and EC2 IAM role / default credential provider chain)
        if (isS3Configured()) {
            try {
                uploadToS3(file, s3Key);
                return lawyerPhoto ? lawyerPhotoUrl(userPublicId, uniqueFileName)
                        : String.format("https://%s.s3.%s.amazonaws.com/%s", bucketName, region, s3Key);
            } catch (Exception e) {
                log.warn("S3 upload failed, falling back to local storage: {}", e.getMessage());
            }
        }

        // Local storage fallback
        uploadToLocalStorage(file, "profiles/" + userPublicId, uniqueFileName);
        return lawyerPhoto ? lawyerPhotoUrl(userPublicId, uniqueFileName)
                : "/api/users/files/profiles/" + userPublicId + "/" + uniqueFileName;
    }

    private String lawyerPhotoUrl(String userPublicId, String fileName) {
        return "/api/lawyers/profile-photos/" + userPublicId + "/" + fileName;
    }

    public byte[] readLawyerProfilePhoto(String userPublicId, String fileName) throws IOException {
        if (userPublicId == null || !userPublicId.matches("[A-Za-z0-9-]{1,64}") ||
                fileName == null || !fileName.matches("avatar_[A-Za-z0-9-]{1,40}\\.(png|jpe?g|webp)")) {
            throw new IOException("Invalid profile photo path");
        }
        String key = "profiles/" + userPublicId + "/" + fileName;
        if (isS3Configured()) {
            try (S3Client s3Client = S3Client.builder()
                    .region(Region.of(region != null && !region.isBlank() ? region : "us-east-1"))
                    .credentialsProvider(resolveCredentialsProvider()).build();
                 ResponseInputStream<GetObjectResponse> stream = s3Client.getObject(GetObjectRequest.builder()
                         .bucket(bucketName).key(key).build())) {
                return stream.readAllBytes();
            } catch (Exception e) {
                log.debug("S3 profile photo read failed; trying local storage: {}", e.getMessage());
            }
        }
        for (Path base : new Path[]{Paths.get(localStorageDir), Paths.get("/tmp/uploads")}) {
            Path candidate = base.resolve(key).normalize();
            if (candidate.startsWith(base.normalize()) && Files.isRegularFile(candidate)) {
                return Files.readAllBytes(candidate);
            }
        }
        throw new IOException("Profile photo not found");
    }

    private boolean isS3Configured() {
        return bucketName != null && !bucketName.trim().isEmpty();
    }

    private AwsCredentialsProvider resolveCredentialsProvider() {
        if (accessKey != null && !accessKey.trim().isEmpty() &&
            secretKey != null && !secretKey.trim().isEmpty()) {
            return StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey));
        }
        return DefaultCredentialsProvider.create();
    }

    private String uploadToS3(MultipartFile file, String key) throws IOException {
        try (S3Client s3Client = S3Client.builder()
                .region(Region.of(region != null && !region.isBlank() ? region : "us-east-1"))
                .credentialsProvider(resolveCredentialsProvider())
                .build()) {

            PutObjectRequest putRequest = PutObjectRequest.builder()
                    .bucket(bucketName)
                    .key(key)
                    .contentType(file.getContentType())
                    .build();

            s3Client.putObject(putRequest, RequestBody.fromInputStream(file.getInputStream(), file.getSize()));
            log.info("Successfully uploaded profile image to S3: {}/{}", bucketName, key);
            return String.format("https://%s.s3.%s.amazonaws.com/%s", bucketName, region, key);
        }
    }

    private String uploadToLocalStorage(MultipartFile file, String subfolder, String fileName) {
        try {
            Path targetDir = Paths.get(localStorageDir, subfolder);
            if (!Files.exists(targetDir)) {
                Files.createDirectories(targetDir);
            }

            Path targetFile = targetDir.resolve(fileName);
            Files.copy(file.getInputStream(), targetFile, StandardCopyOption.REPLACE_EXISTING);
            log.info("Saved profile image to local storage: {}", targetFile.toAbsolutePath());
            return "/api/users/files/" + subfolder + "/" + fileName;
        } catch (Exception e) {
            log.warn("Failed to store file in {}, falling back to /tmp/uploads: {}", localStorageDir, e.getMessage());
            try {
                Path fallbackDir = Paths.get("/tmp/uploads", subfolder);
                if (!Files.exists(fallbackDir)) {
                    Files.createDirectories(fallbackDir);
                }
                Path fallbackFile = fallbackDir.resolve(fileName);
                Files.copy(file.getInputStream(), fallbackFile, StandardCopyOption.REPLACE_EXISTING);
                log.info("Saved profile image to fallback storage: {}", fallbackFile.toAbsolutePath());
                return "/api/users/files/" + subfolder + "/" + fileName;
            } catch (IOException ex) {
                log.error("Failed to store file in fallback storage", ex);
                throw new RuntimeException("Failed to store file: " + ex.getMessage(), ex);
            }
        }
    }
}
