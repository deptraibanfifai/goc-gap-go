package com.smartmessenger.controller;

import com.smartmessenger.dto.SavedMessageDto;
import com.smartmessenger.security.UserDetailsImpl;
import com.smartmessenger.service.SavedMessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/messages/saved")
@RequiredArgsConstructor
public class SavedMessageController {
    private final SavedMessageService savedMessages;

    @GetMapping
    public List<SavedMessageDto> list(@AuthenticationPrincipal UserDetailsImpl user,
                                     @RequestParam(defaultValue = "0") int page) {
        return savedMessages.list(user.getId(), page);
    }

    @GetMapping("/ids")
    public List<Long> ids(@AuthenticationPrincipal UserDetailsImpl user, @RequestParam Long conversationId) {
        return savedMessages.ids(user.getId(), conversationId);
    }

    @PutMapping("/{messageId}")
    public ResponseEntity<Void> save(@AuthenticationPrincipal UserDetailsImpl user, @PathVariable Long messageId) {
        savedMessages.save(user.getId(), messageId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{messageId}")
    public ResponseEntity<Void> remove(@AuthenticationPrincipal UserDetailsImpl user, @PathVariable Long messageId) {
        savedMessages.remove(user.getId(), messageId);
        return ResponseEntity.noContent().build();
    }
}
