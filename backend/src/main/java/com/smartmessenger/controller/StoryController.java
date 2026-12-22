package com.smartmessenger.controller;

import com.smartmessenger.dto.StoryDto;
import com.smartmessenger.security.UserDetailsImpl;
import com.smartmessenger.service.StoryService;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api/stories")
public class StoryController {
    private final StoryService storyService;

    public StoryController(StoryService storyService) {
        this.storyService = storyService;
    }

    @GetMapping
    public List<StoryDto> feed(@AuthenticationPrincipal UserDetailsImpl user) {
        return storyService.feed(user.getId());
    }

    @PostMapping(consumes = "multipart/form-data")
    public StoryDto create(@AuthenticationPrincipal UserDetailsImpl user,
                           @RequestParam("images") List<MultipartFile> images,
                           @RequestParam(value = "caption", defaultValue = "") String caption) throws IOException {
        return storyService.create(user.getId(), images, caption);
    }

    @GetMapping("/{storyId}/media/{mediaId}")
    public ResponseEntity<Resource> media(@AuthenticationPrincipal UserDetailsImpl user,
                                          @PathVariable Long storyId,
                                          @PathVariable String mediaId) throws IOException {
        return storyService.readMedia(user.getId(), storyId, mediaId);
    }
}
