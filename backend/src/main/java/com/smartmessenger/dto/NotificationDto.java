package com.smartmessenger.dto;

import com.smartmessenger.model.UserNotification;
import java.time.Instant;

public record NotificationDto(
    Long id, String title, String body, Long conversationId, Instant createdAt, Instant readAt) {
  public static NotificationDto from(UserNotification n) {
    return new NotificationDto(
        n.getId(),
        n.getTitle(),
        n.getBody(),
        n.getConversationId(),
        n.getCreatedAt(),
        n.getReadAt());
  }
}
