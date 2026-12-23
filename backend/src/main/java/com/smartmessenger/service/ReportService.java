package com.smartmessenger.service;
import com.smartmessenger.dto.UserReportDto;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.data.domain.*;
import java.time.LocalDateTime;
import java.util.Objects;

@Service @RequiredArgsConstructor
public class ReportService {
    private final UserReportRepository reports;
    private final UserRepository users;
    private final MessageRepository messages;
    private final ChatService chat;
    private final EntityManager entityManager;
    private ResponseStatusException bad(String text) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, text);
    }
    private User user(Long id) {
        return users.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
    }
    private void admin(User actor) {
        if (actor.getRole() != Role.ROLE_ADMIN || actor.getStatus() != UserStatus.ACTIVE)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }
    private String limited(String text) {
        if (text != null && text.length() > 2000) throw bad("Nội dung tối đa 2000 ký tự");
        return text == null ? "" : text.trim();
    }
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void create(Long actorId, UserReportDto.Create body) {
        User reporter = user(actorId);
        if (reporter.getRole() != Role.ROLE_USER || reporter.getStatus() != UserStatus.ACTIVE)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (body == null || (body.targetUserId() == null && body.messageId() == null)) throw bad("Hãy chọn người dùng hoặc tin nhắn");
        UserReport.Reason reason;
        try { reason = UserReport.Reason.valueOf(body.reason()); } catch (RuntimeException e) { throw bad("Lý do không hợp lệ"); }
        String details = limited(body.details());
        Long targetId = body.targetUserId();
        Message message = null;
        if (body.messageId() != null) {
            message = messages.findById(body.messageId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
            chat.requireMember(message.getConversation().getId(), actorId);
            if (message.isDeleted() || message.getSender() == null || (message.getMessageType() == MessageType.SYSTEM || message.getMessageType() == MessageType.AI)) throw bad("Không thể báo cáo tin nhắn này");
            if (targetId != null && !targetId.equals(message.getSender().getId())) throw bad("Người dùng không khớp tin nhắn");
            targetId = message.getSender().getId();
        }
        User target = user(targetId);
        if (actorId.equals(targetId) || target.getRole() != Role.ROLE_USER) throw bad("Không thể báo cáo tài khoản này");
        // Serialize the per-reporter count and insertion, including across server instances.
        entityManager.lock(reporter, LockModeType.PESSIMISTIC_WRITE);
        LocalDateTime now = LocalDateTime.now();
        if (reports.countByReporterIdAndCreatedAtAfter(actorId, now.minusHours(1)) >= 5)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Bạn đã gửi 5 báo cáo trong giờ qua. Vui lòng thử lại sau.");
        UserReport report = new UserReport();
        report.setReporter(reporter);
        report.setTarget(target);
        report.setReason(reason);
        report.setDetails(details);
        report.setCreatedAt(now);
        if (message != null) {
            report.setMessageId(message.getId());
            String content = message.getContent();
            report.setMessageSnapshot(content == null ? "" : content.substring(0, Math.min(4000, content.length())));
        }
        reports.save(report);
    }
    @Transactional(readOnly=true)
    public Page<UserReportDto> list(Long actorId, String status, int page, int size) {
        admin(user(actorId));
        if (page < 0 || size < 1 || size > 100) throw bad("Phân trang không hợp lệ");
        UserReport.Status parsed;
        try { parsed = UserReport.Status.valueOf(status); } catch (RuntimeException e) { throw bad("Trạng thái không hợp lệ"); }
        return reports.findByStatus(parsed, PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")))).map(UserReportDto::from);
    }
    @Transactional
    public UserReportDto decide(Long actorId, Long id, UserReportDto.Decision body) {
        User reviewer = user(actorId);
        admin(reviewer);
        if (body == null || !("RESOLVED".equals(body.status()) || "DISMISSED".equals(body.status()))) throw bad("Chỉ chấp nhận RESOLVED hoặc DISMISSED");
        String note = limited(body.note());
        UserReport.Status status = UserReport.Status.valueOf(body.status());
        UserReport report = reports.findForReview(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (report.getStatus() != UserReport.Status.OPEN) {
            if (report.getStatus() == status && Objects.equals(report.getAdminNote(), note)) return UserReportDto.from(report);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Báo cáo đã được xử lý. Hãy tải lại danh sách.");
        }
        report.setStatus(status);
        report.setAdminNote(note);
        report.setReviewer(reviewer);
        report.setReviewedAt(LocalDateTime.now());
        return UserReportDto.from(report);
    }
}
