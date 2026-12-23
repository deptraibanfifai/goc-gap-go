package com.smartmessenger.controller;

import com.smartmessenger.dto.ChatMessageDto;
import com.smartmessenger.security.UserDetailsImpl;
import com.smartmessenger.service.MessageForwardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;

@RestController
@RequestMapping("/api/messages")
@RequiredArgsConstructor
public class MessageForwardController {
    private final MessageForwardService forward;
    public record Destination(Long conversationId) {}

    @PostMapping("/{id}/forward")
    public ChatMessageDto forward(@PathVariable Long id, @RequestBody Destination body,
                                  @AuthenticationPrincipal UserDetailsImpl user) throws IOException {
        if (body.conversationId() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return forward.forward(id, user.getId(), body.conversationId());
    }
}
