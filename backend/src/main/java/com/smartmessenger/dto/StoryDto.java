package com.smartmessenger.dto;

import java.time.LocalDateTime;
import java.util.List;

public record StoryDto(
        Long id,
        Long userId,
        String username,
        String fullName,
        String avatarUrl,
        String caption,
        List<String> images,
        LocalDateTime createdAt,
        LocalDateTime expiresAt) {}
