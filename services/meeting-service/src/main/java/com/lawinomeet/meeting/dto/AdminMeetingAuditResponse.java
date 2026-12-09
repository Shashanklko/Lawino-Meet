package com.lawinomeet.meeting.dto;

import com.lawinomeet.meeting.entity.MeetingParticipant;
import com.lawinomeet.meeting.entity.MeetingRoom;
import lombok.Builder;
import lombok.Value;

import java.time.Instant;
import java.util.List;

@Value
@Builder
public class AdminMeetingAuditResponse {
    String appointmentPublicId;
    String roomPublicId;
    String roomStatus;
    Instant roomCreatedAt;
    Instant actualStartedAt;
    Instant actualEndedAt;
    Long durationSeconds;
    List<ParticipantSession> participantSessions;

    public static AdminMeetingAuditResponse from(MeetingRoom room, List<MeetingParticipant> participants) {
        return AdminMeetingAuditResponse.builder()
                .appointmentPublicId(room.getAppointmentPublicId())
                .roomPublicId(room.getPublicId())
                .roomStatus(room.getRoomStatus() != null ? room.getRoomStatus().name() : "UNKNOWN")
                .roomCreatedAt(room.getCreatedAt())
                .actualStartedAt(room.getStartedAt())
                .actualEndedAt(room.getEndedAt())
                .durationSeconds(room.getDurationSeconds())
                .participantSessions(participants.stream()
                        .map(ParticipantSession::from)
                        .toList())
                .build();
    }

    @Value
    @Builder
    public static class ParticipantSession {
        String sessionPublicId;
        String userPublicId;
        String username;
        String role;
        Instant joinedAt;
        Instant leftAt;

        static ParticipantSession from(MeetingParticipant participant) {
            return ParticipantSession.builder()
                    .sessionPublicId(participant.getPublicId())
                    .userPublicId(participant.getUserPublicId())
                    .username(participant.getUsername())
                    .role(participant.getRole())
                    .joinedAt(participant.getJoinedAt())
                    .leftAt(participant.getLeftAt())
                    .build();
        }
    }
}
