package com.smartmessenger.controller;

import com.smartmessenger.dto.AiChatRequest;
import com.smartmessenger.dto.AiMessageDto;
import com.smartmessenger.dto.AiResponseDto;
import com.smartmessenger.dto.AiSummaryRequest;
import com.smartmessenger.service.AiService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.smartmessenger.security.UserDetailsImpl;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiController {

    private final AiService aiService;
    @Value("${app.ai.provider:ollama}") private String provider;
    @Value("${app.ai.model:qwen3:1.7b}") private String model;

    @GetMapping("/config")
    public Map<String, String> config() {
        return Map.of("provider", provider, "model", model);
    }

    @PostMapping("/post-draft")
    public ResponseEntity<AiResponseDto> draft(@RequestBody Map<String, String> body,
                                               @AuthenticationPrincipal UserDetailsImpl principal) {
        return ResponseEntity.ok(aiService.draftCommunityPost(body.get("topic")));
    }

    @GetMapping("/history")
    public ResponseEntity<List<AiMessageDto>> history(@AuthenticationPrincipal UserDetailsImpl principal) {
        return ResponseEntity.ok(aiService.getHistory(principal.getId()));
    }

    @DeleteMapping("/history")
    public ResponseEntity<Void> clearHistory(@AuthenticationPrincipal UserDetailsImpl principal) {
        aiService.clearHistory(principal.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/chat")
    public ResponseEntity<AiResponseDto> chatWithAi(@Valid @RequestBody AiChatRequest request,
                                                    @AuthenticationPrincipal UserDetailsImpl principal) {
        return ResponseEntity.ok(aiService.chatWithAi(request, principal.getId()));
    }

    @PostMapping("/summary")
    public ResponseEntity<AiResponseDto> summarizeConversation(@Valid @RequestBody AiSummaryRequest request,
                                                                @AuthenticationPrincipal UserDetailsImpl principal) {
        return ResponseEntity.ok(aiService.summarizeConversation(request, principal.getId()));
    }
}
