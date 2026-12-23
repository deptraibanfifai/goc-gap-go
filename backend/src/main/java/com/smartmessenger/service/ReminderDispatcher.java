package com.smartmessenger.service;

import com.smartmessenger.dto.NotificationDto;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.transaction.support.*;

@Service
@RequiredArgsConstructor
public class ReminderDispatcher {
  private final GroupReminderRepository reminders;
  private final ConversationMemberRepository members;
  private final UserNotificationRepository notifications;
  private final SimpMessagingTemplate messaging;

  @Configuration
  @EnableScheduling
  public static class Scheduling {}

  @Scheduled(fixedDelay = 15000)
  @Transactional(isolation = Isolation.READ_COMMITTED)
  public void dispatch() {
    Instant now = Instant.now();
    for (GroupReminder r : reminders.lockDue(now, PageRequest.of(0, 50))) {
      for (ConversationMember member : members.findByConversationId(r.getConversation().getId())) {
        User u = member.getUser();
        if (u.getStatus() != UserStatus.ACTIVE || u.getRole() != Role.ROLE_USER) continue;
        UserNotification n = new UserNotification();
        n.setReminder(r);
        n.setUser(u);
        n.setTitle(r.getTitle());
        n.setBody("Lời nhắc nhóm: " + r.getConversation().getTitle());
        n.setConversationId(r.getConversation().getId());
        n.setCreatedAt(now);
        notifications.saveAndFlush(n);
        NotificationDto dto = NotificationDto.from(n);
        String username = u.getUsername();
        TransactionSynchronizationManager.registerSynchronization(
            new TransactionSynchronization() {
              @Override
              public void afterCommit() {
                try {
                  messaging.convertAndSendToUser(username, "/queue/notifications", dto);
                } catch (RuntimeException ex) {
                  LoggerFactory.getLogger(ReminderDispatcher.class)
                      .warn("Notification remains available in inbox after websocket failure", ex);
                }
              }
            });
      }
      r.setDeliveredAt(now);
    }
  }
}
