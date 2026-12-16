package com.smartmessenger.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import java.util.Map;

/** The OAuth web client ID is public; no client secret or credentials are exposed. */
@RestController
public class GoogleClientConfigController {
    @Value("${app.google.client-id:}") private String clientId;
    @GetMapping("/api/auth/google/config")
    public ResponseEntity<Map<String, Object>> config() {
        String value = clientId == null ? "" : clientId.trim();
        boolean enabled = value.matches("[a-zA-Z0-9_-]+\\.apps\\.googleusercontent\\.com");
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(Map.of("enabled", enabled, "clientId", enabled ? value : ""));
    }
}
