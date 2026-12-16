package com.smartmessenger.call;

import com.fasterxml.jackson.databind.JsonNode;
import com.smartmessenger.model.ConversationType;
import com.smartmessenger.model.User;
import com.smartmessenger.repository.ConversationMemberRepository;
import com.smartmessenger.repository.ConversationRepository;
import com.smartmessenger.repository.UserRepository;
import com.smartmessenger.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Signaling only: camera/microphone media travels over WebRTC, never through this API. */
@Service
@RequiredArgsConstructor
public class CallService {
    public record Signal(String callId, Long conversationId, String type, String clientId, JsonNode data) {}
    private record Party(Long id, String username, String name, String avatarUrl) {}
    private static class Session {
        String id, callerClient, calleeClient, mode;
        Long conversationId;
        Party caller, callee;
        boolean answered;
        Instant expires, answeredAt;
    }
    private final ChatService chats;
    private final ConversationRepository conversations;
    private final ConversationMemberRepository members;
    private final UserRepository users;
    private final SimpMessagingTemplate broker;
    private final Map<String, Session> calls = new HashMap<>();
    private final Map<Long, String> occupied = new HashMap<>();
    private static final Set<String> TYPES = Set.of("invite", "answer", "ice", "end", "reject");

    public synchronized void signal(Long actor, Signal request) {
        if (request == null || request.callId() == null || request.type() == null
                || !TYPES.contains(request.type()) || request.conversationId() == null
                || request.clientId() == null || request.clientId().length() > 80)
            throw error(HttpStatus.BAD_REQUEST, "Tín hiệu cuộc gọi không hợp lệ");
        try { UUID.fromString(request.callId()); }
        catch (IllegalArgumentException e) { throw error(HttpStatus.BAD_REQUEST, "Mã cuộc gọi không hợp lệ"); }
        if (request.data() != null && request.data().toString().length() > 70000)
            throw error(HttpStatus.BAD_REQUEST, "Tín hiệu quá lớn");
        if (request.type().equals("invite")) { invite(actor, request); return; }
        Session call = calls.get(request.callId());
        if (call == null) {
            if (request.type().equals("end") || request.type().equals("reject")) return;
            throw error(HttpStatus.GONE, "Cuộc gọi đã kết thúc");
        }
        if (!call.conversationId.equals(request.conversationId())
                || (!call.caller.id.equals(actor) && !call.callee.id.equals(actor)))
            throw error(HttpStatus.FORBIDDEN, "Bạn không thuộc cuộc gọi này");
        boolean caller = call.caller.id.equals(actor);
        if (caller && !call.callerClient.equals(request.clientId()))
            throw error(HttpStatus.CONFLICT, "Cuộc gọi đang mở ở tab khác");
        if (!caller && call.calleeClient != null && !call.calleeClient.equals(request.clientId()))
            throw error(HttpStatus.CONFLICT, "Cuộc gọi đã được nhận ở tab khác");
        if (request.type().equals("end") || request.type().equals("reject")) {
            finish(call, request.type(), "Cuộc gọi đã kết thúc");
            return;
        }
        // Recheck friendship/member authorization for SDP and candidate forwarding.
        chats.requireCanSend(call.conversationId, actor);
        if (request.type().equals("answer")) {
            if (caller || call.answered) throw error(HttpStatus.CONFLICT, "Cuộc gọi đã được xử lý");
            description(request.data(), "answer");
            call.calleeClient = request.clientId();
            call.answered = true;
            call.answeredAt = Instant.now();
            call.expires = Instant.now().plusSeconds(7200);
            emit(call.callee, call, "accepted", call.callee, Map.of("clientId", request.clientId()));
        } else {
            if (request.data() == null || !request.data().isObject()
                    || request.data().path("candidate").asText().length() > 4096)
                throw error(HttpStatus.BAD_REQUEST, "ICE candidate không hợp lệ");
            if (!caller && !call.answered) throw error(HttpStatus.CONFLICT, "Chưa nhận cuộc gọi");
        }
        emit(caller ? call.callee : call.caller, call, request.type(),
                caller ? call.caller : call.callee, request.data());
    }

    private void invite(Long actor, Signal request) {
        expire();
        chats.requireCanSend(request.conversationId(), actor);
        var conversation = conversations.findById(request.conversationId())
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Không tìm thấy cuộc trò chuyện"));
        if (conversation.getType() != ConversationType.DIRECT)
            throw error(HttpStatus.BAD_REQUEST, "Hiện hỗ trợ gọi riêng giữa hai người");
        var people = members.findByConversationId(request.conversationId());
        if (people.size() != 2) throw error(HttpStatus.BAD_REQUEST, "Cuộc trò chuyện không hợp lệ");
        User callee = people.stream().map(m -> m.getUser()).filter(u -> !u.getId().equals(actor))
                .findFirst().orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "Không thể tự gọi"));
        if (callee.getStatus() != com.smartmessenger.model.UserStatus.ACTIVE)
            throw error(HttpStatus.FORBIDDEN, "Tài khoản không khả dụng");
        description(request.data(), "offer");
        if (calls.containsKey(request.callId()) || occupied.containsKey(actor))
            throw error(HttpStatus.CONFLICT, "Bạn đang có cuộc gọi khác");
        if (occupied.containsKey(callee.getId()))
            throw error(HttpStatus.CONFLICT, "Người nhận đang bận");
        User me = users.findById(actor).orElseThrow();
        Session call = new Session();
        call.id = request.callId(); call.conversationId = request.conversationId();
        call.mode = request.data().path("mode").asText("audio");
        call.caller = party(me); call.callee = party(callee);
        call.callerClient = request.clientId(); call.expires = Instant.now().plusSeconds(45);
        calls.put(call.id, call); occupied.put(actor, call.id); occupied.put(callee.getId(), call.id);
        emit(call.callee, call, "invite", call.caller, request.data());
    }

    private void description(JsonNode data, String expected) {
        if (data == null || !expected.equals(data.path("type").asText())
                || data.path("sdp").asText().isBlank() || data.path("sdp").asText().length() > 64000
                || (!data.path("mode").asText("audio").equals("audio")
                && !data.path("mode").asText().equals("video")))
            throw error(HttpStatus.BAD_REQUEST, "Thông tin kết nối không hợp lệ");
    }

    @Scheduled(fixedDelay = 5000)
    public synchronized void expire() {
        for (Session call : calls.values().toArray(Session[]::new))
            if (call.expires.isBefore(Instant.now())) finish(call, "end", "Cuộc gọi hết thời gian chờ");
    }

    private void finish(Session call, String type, String reason) {
        calls.remove(call.id); occupied.remove(call.caller.id); occupied.remove(call.callee.id);
        emit(call.caller, call, type, call.callee, Map.of("reason", reason));
        emit(call.callee, call, type, call.caller, Map.of("reason", reason));
        try {
            chats.saveCallLogMessage(call.conversationId, call.caller.id, formatCallSummary(call, type));
        } catch (Exception ignored) {
            // Avoid failing call teardown if conversation/message persistence throws.
        }
    }

    private String formatCallSummary(Session call, String type) {
        String label = "video".equals(call.mode) ? "Cuộc gọi video" : "Cuộc gọi thoại";
        if (call.answered && call.answeredAt != null) {
            long secs = Math.max(0, Duration.between(call.answeredAt, Instant.now()).getSeconds());
            long hrs = secs / 3600;
            long mins = (secs % 3600) / 60;
            long rem = secs % 60;
            String dur = hrs > 0
                    ? String.format("%d:%02d:%02d", hrs, mins, rem)
                    : String.format("%02d:%02d", mins, rem);
            return label + " · " + dur;
        }
        if ("reject".equals(type)) return label + " đã bị từ chối";
        return label + " nhỡ";
    }
    private void emit(Party target, Session call, String type, Party sender, Object data) {
        Map<String, Object> event = new HashMap<>();
        event.put("callId", call.id); event.put("conversationId", call.conversationId);
        event.put("type", type); event.put("from", sender); event.put("data", data);
        broker.convertAndSendToUser(target.username, "/queue/calls", event);
    }
    private Party party(User user) { return new Party(user.getId(), user.getUsername(), user.getFullName(), user.getAvatarUrl()); }
    private ResponseStatusException error(HttpStatus status, String message) { return new ResponseStatusException(status, message); }
}
