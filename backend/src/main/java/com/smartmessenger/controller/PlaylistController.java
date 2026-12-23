package com.smartmessenger.controller;

import com.smartmessenger.dto.PlaylistTrackDto;
import com.smartmessenger.security.UserDetailsImpl;
import com.smartmessenger.service.PlaylistService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/conversations/{conversationId}/playlist")
@RequiredArgsConstructor
public class PlaylistController {
    private final PlaylistService playlist;
    public record AddTrack(String title, String url) {}

    @GetMapping
    public List<PlaylistTrackDto> list(@PathVariable Long conversationId,
                                      @AuthenticationPrincipal UserDetailsImpl user) {
        return playlist.list(conversationId, user.getId());
    }

    @PostMapping
    public ResponseEntity<Void> add(@PathVariable Long conversationId, @RequestBody AddTrack body,
                                     @AuthenticationPrincipal UserDetailsImpl user) {
        playlist.add(conversationId, user.getId(), body.title(), body.url());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{trackId}/vote")
    public ResponseEntity<Void> vote(@PathVariable Long conversationId, @PathVariable Long trackId,
                                     @AuthenticationPrincipal UserDetailsImpl user) {
        playlist.vote(conversationId, user.getId(), trackId, true);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{trackId}/vote")
    public ResponseEntity<Void> unvote(@PathVariable Long conversationId, @PathVariable Long trackId,
                                       @AuthenticationPrincipal UserDetailsImpl user) {
        playlist.vote(conversationId, user.getId(), trackId, false);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{trackId}")
    public ResponseEntity<Void> remove(@PathVariable Long conversationId, @PathVariable Long trackId,
                                      @AuthenticationPrincipal UserDetailsImpl user) {
        playlist.remove(conversationId, user.getId(), trackId);
        return ResponseEntity.noContent().build();
    }
}
