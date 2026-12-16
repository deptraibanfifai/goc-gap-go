package com.smartmessenger.service;

import org.springframework.context.event.EventListener;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** In-memory operational view for the admin dashboard. Data resets when the app restarts. */
@Service
public class AdminMonitorService {
    private static final int MAX_EVENTS = 500;
    private final LinkedHashMap<String, Map<String, Object>> connections = new LinkedHashMap<>();
    private final ArrayDeque<Map<String, Object>> events = new ArrayDeque<>();
    private Instant startedAt = Instant.now();

    @Value("${server.port:8081}")
    private int serverPort;

    @EventListener(ApplicationReadyEvent.class)
    public synchronized void onApplicationReady() {
        startedAt = Instant.now();
        addEvent("SYSTEM", "Backend ứng dụng đã khởi động", null, null);
    }

    public synchronized void connected(String sessionId, Long userId, String username) {
        if (sessionId == null) return;
        Instant now = Instant.now();
        connections.put(sessionId, Map.of(
                "sessionId", sessionId,
                "userId", userId,
                "username", username,
                "connectedAt", now
        ));
        addEvent("CONNECT", username + " kết nối realtime", username, sessionId);
    }

    public synchronized void disconnected(String sessionId) {
        Map<String, Object> connection = connections.remove(sessionId);
        if (connection == null) return;
        String username = String.valueOf(connection.get("username"));
        addEvent("DISCONNECT", username + " ngắt kết nối realtime", username, sessionId);
    }

    public synchronized void messageSent(String username) {
        addEvent("MESSAGE", username + " gửi tin nhắn", username, null);
    }

    public synchronized void accountStatusChanged(String username, String status) {
        addEvent("ADMIN", "Admin đổi trạng thái tài khoản " + username + " thành " + status, username, null);
    }

    public synchronized Map<String, Object> snapshot() {
        List<Map<String, Object>> connectionList = new ArrayList<>(connections.values());
        List<Map<String, Object>> eventList = new ArrayList<>(events);
        return Map.of(
                "status", "RUNNING",
                "protocol", "HTTP + WebSocket",
                "port", serverPort,
                "startedAt", startedAt,
                "uptimeSeconds", Math.max(0, Instant.now().getEpochSecond() - startedAt.getEpochSecond()),
                "connectionCount", connectionList.size(),
                "connections", connectionList,
                "events", eventList
        );
    }

    private void addEvent(String type, String message, String username, String sessionId) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("time", Instant.now());
        event.put("type", type);
        event.put("message", message);
        event.put("username", username == null ? "" : username);
        event.put("sessionId", sessionId == null ? "" : sessionId);
        events.addFirst(event);
        while (events.size() > MAX_EVENTS) events.removeLast();
    }
}
