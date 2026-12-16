package com.smartmessenger.call;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartmessenger.security.UserDetailsImpl;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/calls")
@RequiredArgsConstructor
@EnableScheduling
public class CallController {
    private final CallService calls;
    private final ObjectMapper mapper;
    @Value("${CALL_ICE_SERVERS_JSON:}") private String iceServersJson;

    @PostMapping("/signal")
    public ResponseEntity<Void> signal(@RequestBody CallService.Signal request,
                                       @AuthenticationPrincipal UserDetailsImpl user) {
        calls.signal(user.getId(), request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/ice")
    public JsonNode ice() {
        try {
            JsonNode servers = mapper.readTree(iceServersJson.isBlank()
                    ? "[{\"urls\":\"stun:stun.l.google.com:19302\"}]" : iceServersJson);
            if (!servers.isArray()) throw new IllegalArgumentException();
            return servers;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Cấu hình máy chủ ICE không hợp lệ");
        }
    }
}
