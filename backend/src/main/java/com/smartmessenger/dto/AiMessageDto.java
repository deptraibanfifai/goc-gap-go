package com.smartmessenger.dto;

import com.smartmessenger.model.AiMessage;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class AiMessageDto {
    private Long id;
    private String role;
    private String content;
    private String model;
    private LocalDateTime createdAt;

    public static AiMessageDto from(AiMessage message) {
        return AiMessageDto.builder()
                .id(message.getId())
                .role(message.getRole())
                .content(message.getContent())
                .model(message.getModel())
                .createdAt(message.getCreatedAt())
                .build();
    }
}
