package com.smartmessenger.controller;

import com.smartmessenger.dto.ChatMessageDto;
import com.smartmessenger.security.UserDetailsImpl;
import com.smartmessenger.service.PinnedMessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/conversations/{id}/pins")
@RequiredArgsConstructor
public class PinnedMessageController {
    private final PinnedMessageService service;

    @GetMapping
    public List<ChatMessageDto> list(@PathVariable Long id, @AuthenticationPrincipal UserDetailsImpl user) {
        return service.list(id, user.getId());
    }
    @PutMapping("/{messageId}")
    public ResponseEntity<Void> pin(@PathVariable Long id, @PathVariable Long messageId, @AuthenticationPrincipal UserDetailsImpl user) {
        service.set(id, user.getId(), messageId, true);
        return ResponseEntity.noContent().build();
    }
    @DeleteMapping("/{messageId}")
    public ResponseEntity<Void> unpin(@PathVariable Long id, @PathVariable Long messageId, @AuthenticationPrincipal UserDetailsImpl user) {
        service.set(id, user.getId(), messageId, false);
        return ResponseEntity.noContent().build();
    }
}
