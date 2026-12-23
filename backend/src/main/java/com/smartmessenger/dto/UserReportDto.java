package com.smartmessenger.dto;
import com.smartmessenger.model.UserReport;
import java.time.LocalDateTime;
public record UserReportDto(Long id, Long reporterId, String reporterName, Long targetUserId,
        String targetName, Long messageId, String messageSnapshot, UserReport.Reason reason,
        String details, UserReport.Status status, String adminNote, Long reviewerId,
        LocalDateTime createdAt, LocalDateTime reviewedAt) {
    public record Create(Long targetUserId, Long messageId, String reason, String details) {}
    public record Decision(String status, String note) {}
    public static UserReportDto from(UserReport r) {
        return new UserReportDto(r.getId(), r.getReporter().getId(), r.getReporter().getFullName(),
            r.getTarget().getId(), r.getTarget().getFullName(), r.getMessageId(), r.getMessageSnapshot(),
            r.getReason(), r.getDetails(), r.getStatus(), r.getAdminNote(),
            r.getReviewer() == null ? null : r.getReviewer().getId(), r.getCreatedAt(), r.getReviewedAt());
    }
}
