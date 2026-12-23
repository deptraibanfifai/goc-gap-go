package com.smartmessenger.controller;

import com.smartmessenger.dto.PollDto;
import com.smartmessenger.security.UserDetailsImpl;
import com.smartmessenger.service.PollService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/conversations/{conversationId}/polls")
@RequiredArgsConstructor
public class PollController {
    private final PollService polls;
    public record CreatePoll(String question, List<String> options) {}
    public record Vote(Integer optionIndex) {}
    @GetMapping
    public List<PollDto> list(@PathVariable Long conversationId, @RequestParam(defaultValue = "0") int page,
                             @AuthenticationPrincipal UserDetailsImpl user) {
        return polls.list(conversationId, user.getId(), page);
    }
    @PostMapping
    public ResponseEntity<Void> create(@PathVariable Long conversationId, @RequestBody CreatePoll body,
                                       @AuthenticationPrincipal UserDetailsImpl user) {
        polls.create(conversationId, user.getId(), body.question(), body.options());
        return ResponseEntity.noContent().build();
    }
    @PutMapping("/{pollId}/vote")
    public ResponseEntity<Void> vote(@PathVariable Long conversationId, @PathVariable Long pollId,
                                     @RequestBody Vote body, @AuthenticationPrincipal UserDetailsImpl user) {
        polls.vote(conversationId, user.getId(), pollId, body.optionIndex());
        return ResponseEntity.noContent().build();
    }
    @PutMapping("/{pollId}/close")
    public ResponseEntity<Void> close(@PathVariable Long conversationId, @PathVariable Long pollId,
                                     @AuthenticationPrincipal UserDetailsImpl user) {
        polls.close(conversationId, user.getId(), pollId);
        return ResponseEntity.noContent().build();
    }
}
