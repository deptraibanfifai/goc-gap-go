package com.smartmessenger.dto;

import java.time.Instant;

public record ReminderDto(
    Long id,
    String title,
    Instant dueAt,
    Long creatorId,
    Instant createdAt,
    Instant deliveredAt,
    boolean canCancel) {}
