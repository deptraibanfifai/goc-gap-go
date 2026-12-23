package com.smartmessenger.service;

import com.smartmessenger.dto.*;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class ReminderService {
  private final ChatService chat;
  private final ConversationRepository conversations;
  private final ConversationMemberRepository members;
  private final GroupReminderRepository reminders;
  private final UserNotificationRepository notifications;
  private final ConversationPreferenceRepository preferences;

  private Conversation lock(Long id, Long actor, boolean group) {
    Conversation c =
        conversations
            .findForPlaylist(id)
            .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Không tìm thấy cuộc trò chuyện"));
    chat.requireMember(id, actor);
    if (group && c.getType() != ConversationType.GROUP)
      throw error(HttpStatus.BAD_REQUEST, "Chỉ dùng lời nhắc trong nhóm");
    return c;
  }

  private static ResponseStatusException error(HttpStatus status, String text) {
    return new ResponseStatusException(status, text);
  }

  private boolean canCancel(GroupReminder r, Long actor) {
    return r.getDeliveredAt() == null
        && (r.getCreator().getId().equals(actor)
            || members
                .findByConversationIdAndUserId(r.getConversation().getId(), actor)
                .map(m -> m.getRole() == MemberRole.OWNER)
                .orElse(false));
  }

  private ReminderDto dto(GroupReminder r, Long actor) {
    return new ReminderDto(
        r.getId(),
        r.getTitle(),
        r.getDueAt(),
        r.getCreator().getId(),
        r.getCreatedAt(),
        r.getDeliveredAt(),
        canCancel(r, actor));
  }

  public List<ReminderDto> list(Long id, Long actor, int page) {
    lock(id, actor, true);
    if (page < 0 || page > 10000) throw error(HttpStatus.BAD_REQUEST, "Trang không hợp lệ");
    return reminders
        .findByConversationIdOrderByCreatedAtDescIdDesc(id, PageRequest.of(page, 20))
        .stream()
        .map(r -> dto(r, actor))
        .toList();
  }

  public ReminderDto create(Long id, Long actor, String title, String dueAt) {
    Conversation c = lock(id, actor, true);
    Instant due;
    try {
      due = Instant.parse(dueAt);
    } catch (Exception ex) {
      throw error(HttpStatus.BAD_REQUEST, "Thời gian phải có múi giờ hợp lệ");
    }
    Instant now = Instant.now();
    if (title == null
        || title.isBlank()
        || title.strip().length() > 160
        || due.isBefore(now.plus(1, ChronoUnit.MINUTES))
        || due.isAfter(now.plus(365, ChronoUnit.DAYS)))
      throw error(
          HttpStatus.BAD_REQUEST, "Nhập tiêu đề tối đa 160 ký tự và thời gian từ 1 phút đến 1 năm");
    if (reminders.countByConversationIdAndDeliveredAtIsNull(id) >= 50)
      throw error(HttpStatus.CONFLICT, "Nhóm đã có 50 lời nhắc đang chờ");
    GroupReminder r = new GroupReminder();
    r.setConversation(c);
    r.setCreator(members.findByConversationIdAndUserId(id, actor).orElseThrow().getUser());
    r.setTitle(title.strip());
    r.setDueAt(due);
    r.setCreatedAt(now);
    return dto(reminders.save(r), actor);
  }

  public void cancel(Long id, Long reminderId, Long actor) {
    lock(id, actor, true);
    GroupReminder r =
        reminders
            .findByIdAndConversationId(reminderId, id)
            .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Không tìm thấy lời nhắc"));
    if (!canCancel(r, actor)) throw error(HttpStatus.FORBIDDEN, "Không thể hủy lời nhắc này");
    reminders.delete(r);
  }

  public List<NotificationDto> notifications(Long actor) {
    return notifications
        .findByUserIdOrderByCreatedAtDescIdDesc(actor, PageRequest.of(0, 50))
        .stream()
        .map(NotificationDto::from)
        .toList();
  }

  public NotificationDto read(Long id, Long actor) {
    UserNotification n =
        notifications
            .findByIdAndUserId(id, actor)
            .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo"));
    if (n.getReadAt() == null) n.setReadAt(Instant.now());
    return NotificationDto.from(n);
  }

  public List<Long> muted(Long actor) {
    return preferences.muted(actor, Instant.now());
  }

  public void mute(Long id, Long actor, Integer minutes) {
    Conversation c = lock(id, actor, false);
    if (minutes == null || !List.of(0, 60, 480, 1440).contains(minutes))
      throw error(HttpStatus.BAD_REQUEST, "Thời lượng không hợp lệ");
    ConversationPreference p =
        preferences.findByConversationIdAndUserId(id, actor).orElseGet(ConversationPreference::new);
    p.setConversation(c);
    p.setUser(members.findByConversationIdAndUserId(id, actor).orElseThrow().getUser());
    p.setMutedForever(minutes == 0);
    p.setMutedUntil(minutes == 0 ? null : Instant.now().plus(minutes, ChronoUnit.MINUTES));
    preferences.save(p);
  }

  public void unmute(Long id, Long actor) {
    lock(id, actor, false);
    preferences.findByConversationIdAndUserId(id, actor).ifPresent(preferences::delete);
  }
}
