package com.smartmessenger.controller;

import com.smartmessenger.service.CommunityMediaStorage;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import java.io.IOException;

@RestController
@RequiredArgsConstructor
public class CommunityMediaController {
    private final CommunityMediaStorage storage;

    @GetMapping("/api/community/media/{id}")
    public ResponseEntity<Resource> read(@PathVariable String id) throws IOException {
        return storage.read(id);
    }
}
