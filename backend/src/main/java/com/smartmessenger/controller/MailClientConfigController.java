package com.smartmessenger.controller;

import com.smartmessenger.service.DevelopmentMail;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class MailClientConfigController {
    private final Environment environment;
    @Value("${MAIL_DEV_CONSOLE:false}") private boolean requested;
    @Value("${app.mail.from:}") private String from;
    @Value("${spring.mail.host:}") private String host;
    @GetMapping("/api/auth/mail/config")
    public ResponseEntity<Map<String, Object>> config() {
        boolean console = DevelopmentMail.enabled(requested, environment);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(Map.of("consoleMode", console, "smtpConfigured", !from.isBlank() && !host.isBlank()));
    }
}
