package com.smartmessenger.dto;

import java.time.LocalDateTime;

public record SavedMessageDto(ChatMessageDto message, String conversationTitle, LocalDateTime savedAt) {}
