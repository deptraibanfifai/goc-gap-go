package com.smartmessenger.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartmessenger.dto.*;
import com.smartmessenger.model.AiMessage;
import com.smartmessenger.model.Message;
import com.smartmessenger.model.MessageType;
import com.smartmessenger.repository.AiMessageRepository;
import com.smartmessenger.repository.MessageRepository;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.*;
import org.springframework.web.server.ResponseStatusException;

import javax.net.ssl.SSLException;
import java.net.*;
import java.util.*;

@Service
@Slf4j
public class AiService {
    private static final String SYSTEM = "Bạn là AI trong Smart Messenger. Trả lời bằng tiếng Việt, rõ ràng và hữu ích. "
            + "Chỉ hỗ trợ hỏi đáp, giải thích, gợi ý và viết nội dung; không giả vờ đã thực hiện hành động ngoài hệ thống.";
    private final MessageRepository messageRepository;
    private final ChatService chatService;
    private final AiMessageRepository aiMessageRepository;
    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper mapper = new ObjectMapper();

    @Autowired
    public AiService(MessageRepository messageRepository, ChatService chatService, AiMessageRepository aiMessageRepository) {
        this.messageRepository = messageRepository;
        this.chatService = chatService;
        this.aiMessageRepository = aiMessageRepository;
    }

    public AiService(MessageRepository messageRepository, ChatService chatService) {
        this(messageRepository, chatService, null);
    }

    @Value("${app.ai.provider:ollama}")
    private String provider = "ollama";
    @Value("${app.ai.api-key:${app.groq.api-key:}}")
    private String apiKey;
    @Value("${app.ai.api-url:http://127.0.0.1:11434/v1/chat/completions}")
    private String apiUrl;
    @Value("${app.ai.model:qwen3:1.7b}")
    private String model;
    @Value("${app.ai.connect-timeout-ms:10000}")
    private int connectTimeoutMs = 10000;
    @Value("${app.ai.read-timeout-ms:120000}")
    private int readTimeoutMs = 120000;

    @PostConstruct
    void configureTimeouts() {
        if (!Set.of("ollama", "groq").contains(provider)) throw new IllegalArgumentException("AI_PROVIDER must be ollama or groq");
        if (connectTimeoutMs <= 0 || readTimeoutMs <= 0) throw new IllegalArgumentException("AI timeouts must be positive");
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(connectTimeoutMs);
        factory.setReadTimeout(readTimeoutMs);
        restTemplate.setRequestFactory(factory);
    }

    public AiResponseDto chatWithAi(AiChatRequest request, Long userId) {
        if (request.getPrompt() == null || request.getPrompt().isBlank() || request.getPrompt().length() > 4000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Câu hỏi phải có 1–4000 ký tự");
        String trimmedPrompt = request.getPrompt().trim();
        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(turn("system", SYSTEM));
        if (request.getConversationId() != null) {
            chatService.requireMember(request.getConversationId(), userId);
            messages.addAll(recentTurns(request.getConversationId(), null));
        } else if (aiMessageRepository != null && userId != null) {
            messages.addAll(recentAiTurns(userId));
        }
        messages.add(turn("user", trimmedPrompt));
        AiResponseDto result = answer(messages);
        if (request.getConversationId() == null && aiMessageRepository != null && userId != null) {
            aiMessageRepository.save(AiMessage.builder().userId(userId).role("user").content(trimmedPrompt).model(result.getModel()).build());
            aiMessageRepository.save(AiMessage.builder().userId(userId).role("assistant").content(result.getResponse()).model(result.getModel()).build());
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<AiMessageDto> getHistory(Long userId) {
        if (aiMessageRepository == null || userId == null) return List.of();
        return aiMessageRepository.findByUserIdOrderByCreatedAtAscIdAsc(userId).stream()
                .map(AiMessageDto::from)
                .toList();
    }

    @Transactional
    public void clearHistory(Long userId) {
        if (aiMessageRepository != null && userId != null) {
            aiMessageRepository.deleteByUserId(userId);
        }
    }

    private List<Map<String, String>> recentAiTurns(Long userId) {
        List<AiMessage> recent = aiMessageRepository.findTop16ByUserIdOrderByCreatedAtDescIdDesc(userId);
        List<Map<String, String>> turns = new ArrayList<>();
        int remaining = 6000;
        for (AiMessage item : recent) {
            if (item.getContent() == null || item.getContent().isBlank()) continue;
            String role = "assistant".equals(item.getRole()) ? "assistant" : "user";
            String content = item.getContent();
            if (content.length() > remaining) {
                if (turns.isEmpty()) content = content.substring(0, remaining);
                else break;
            }
            turns.add(turn(role, content));
            remaining -= content.length();
        }
        Collections.reverse(turns);
        return turns;
    }

    public AiResponseDto draftCommunityPost(String topic) {
        if (topic == null || topic.isBlank() || topic.length() > 300)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chủ đề phải có 1–300 ký tự");
        String prompt = "Viết một bài đăng cộng đồng gặp gỡ bằng tiếng Việt dựa trên chủ đề sau. "
                + "Chỉ trả về đúng nội dung bài, dài từ 50 đến 60 từ (đếm từ bằng khoảng trắng), "
                + "tự nhiên, tôn trọng sự đồng ý, không bịa chuyện cá nhân hay thông tin liên hệ. Chủ đề: " + topic.trim();
        AiResponseDto draft = answer(List.of(turn("system", SYSTEM), turn("user", prompt)));
        if (wordCount(draft.getResponse()) >= 50 && wordCount(draft.getResponse()) <= 60) return draft;
        AiResponseDto corrected = answer(List.of(turn("system", SYSTEM), turn("user", prompt),
                turn("assistant", draft.getResponse()),
                turn("user", "Viết lại với đúng 50 đến 60 từ, chỉ nội dung bài, không thêm lời dẫn.")));
        if (wordCount(corrected.getResponse()) < 50 || wordCount(corrected.getResponse()) > 60)
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI chưa tạo đúng 50–60 từ. Hãy thử lại.");
        return corrected;
    }

    private int wordCount(String text) { return text.trim().split("\\s+").length; }

    public AiResponseDto summarizeConversation(AiSummaryRequest request, Long userId) {
        chatService.requireMember(request.getConversationId(), userId);
        List<Message> recent = messageRepository.findByConversationIdOrderByCreatedAtDesc(
                request.getConversationId(), PageRequest.of(0, 30)).getContent();
        List<String> lines = new ArrayList<>();
        int remaining = 6000;
        for (Message message : recent) {
            if (message.isDeleted() || message.getMessageType() != MessageType.TEXT ||
                    message.getContent() == null || message.getContent().isBlank()) continue;
            String name = message.getSender() == null ? "Thành viên" : message.getSender().getFullName();
            String line = (name == null ? "Thành viên" : name) + ": " + message.getContent().replace('\n', ' ');
            if (lines.isEmpty() && line.length() > remaining) line = line.substring(0, remaining);
            if (line.length() > remaining) break;
            lines.add(line);
            remaining -= line.length() + 1;
        }
        if (lines.isEmpty()) return AiResponseDto.builder()
                .response("Cuộc trò chuyện chưa có tin nhắn văn bản để tóm tắt.").model(model).build();
        Collections.reverse(lines);
        return answer(List.of(turn("system", SYSTEM),
                turn("user", "Tóm tắt ngắn gọn các ý chính của đoạn chat sau theo gạch đầu dòng, không tự bịa thông tin:\n\n"
                        + String.join("\n", lines))));
    }

    public String respondToMention(Long conversationId, Long actorId, Long triggeringMessageId, String question) {
        chatService.requireCanSend(conversationId, actorId);
        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(turn("system", SYSTEM + " Bạn đang được nhắc bằng @AI trong đoạn chat. "
                + "Trả lời câu hỏi mới nhất, dùng lịch sử gần đây khi hữu ích, không tiết lộ nội dung ngoài đoạn chat."));
        messages.addAll(recentTurns(conversationId, triggeringMessageId));
        messages.add(turn("user", question.isBlank() ? "Hãy giúp tôi trong đoạn chat này." : question));
        return answer(messages).getResponse();
    }

    private List<Map<String, String>> recentTurns(Long conversationId, Long excludeId) {
        List<Message> recent = messageRepository.findByConversationIdOrderByCreatedAtDesc(
                conversationId, PageRequest.of(0, 16)).getContent();
        List<Map<String, String>> selected = new ArrayList<>();
        int remaining = 5000;
        for (Message message : recent) {
            if (Objects.equals(message.getId(), excludeId) || message.isDeleted()
                    || (message.getMessageType() != MessageType.TEXT && message.getMessageType() != MessageType.AI)
                    || message.getContent() == null || message.getContent().isBlank()) continue;
            String content = message.getContent();
            if (message.getMessageType() == MessageType.TEXT) {
                String name = message.getSender() == null ? "Thành viên" : message.getSender().getFullName();
                content = (name == null ? "Thành viên" : name) + ": " + content;
            }
            if (selected.isEmpty() && content.length() > remaining) content = content.substring(0, remaining);
            if (content.length() > remaining) break;
            selected.add(turn(message.getMessageType() == MessageType.AI ? "assistant" : "user", content));
            remaining -= content.length();
        }
        Collections.reverse(selected);
        return selected;
    }

    private static Map<String, String> turn(String role, String content) {
        return Map.of("role", role, "content", content);
    }

    private AiResponseDto answer(List<Map<String, String>> messages) {
        boolean ollama = "ollama".equals(provider);
        String providerName = ollama ? "Ollama" : "Groq";
        if (!ollama && (apiKey == null || apiKey.isBlank()))
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Chưa cấu hình AI_API_KEY (hoặc GROQ_API_KEY) cho Groq.");
        if (model == null || model.isBlank())
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Chưa cấu hình AI_MODEL.");
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            if (!ollama) headers.setBearerAuth(apiKey.trim());
            Map<String, Object> body = new HashMap<>();
            body.put("model", model.trim());
            body.put("messages", messages);
            body.put(ollama ? "max_tokens" : "max_completion_tokens", 2048);
            body.put("stream", false);
            if (ollama) body.put("reasoning_effort", "none");
            body.put("temperature", 0.5);
            if (!ollama && model.trim().startsWith("openai/gpt-oss-")) {
                body.put("reasoning_effort", "low");
                body.put("include_reasoning", false);
            }
            ResponseEntity<String> response = restTemplate.postForEntity(
                    apiUrl.trim(), new HttpEntity<>(body, headers), String.class);
            if (response.getBody() == null || response.getBody().isBlank())
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, providerName + " trả về nội dung rỗng.");
            JsonNode choice = mapper.readTree(response.getBody()).path("choices").path(0).path("message").path("content");
            String text = choice.asText("").trim();
            if (text.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, providerName + " trả về nội dung rỗng. Hãy thử lại hoặc kiểm tra AI_MODEL.");
            return AiResponseDto.builder().response(text).model(model).build();
        } catch (HttpStatusCodeException error) {
            int status = error.getStatusCode().value();
            String detail = "";
            try { detail = mapper.readTree(error.getResponseBodyAsString()).path("error").path("message").asText("").toLowerCase(Locale.ROOT); }
            catch (Exception ignored) { /* Unexpected provider error format */ }
            log.warn(providerName + " responded with HTTP {} (details omitted)", status);
            String reason = ollama ? (status == 404
                    ? "Ollama chưa có model " + model + ". Chạy: ollama pull " + model
                    : "Ollama trả lỗi HTTP " + status + ". Kiểm tra model và AI_API_URL.")
                    : status == 429 ? "Groq đang giới hạn lượt gọi. Hãy thử lại sau."
                    : status == 401 || status == 403 ? "Groq API key không hợp lệ hoặc chưa được cấp quyền."
                    : status == 404 || (status == 400 && detail.contains("model")) ? "Không tìm thấy mô hình Groq. Kiểm tra AI_MODEL."
                    : status == 400 ? "Yêu cầu Groq không hợp lệ (400). Kiểm tra cấu hình mô hình."
                    : "Groq gặp lỗi HTTP " + status + ". Hãy thử lại.";
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, reason);
        } catch (ResourceAccessException error) {
            Throwable cause = error;
            String reason = "Không kết nối được " + providerName + ". Kiểm tra dịch vụ đang chạy và AI_API_URL.";
            while (cause != null) {
                if (cause instanceof SSLException) reason = "Lỗi TLS khi kết nối " + providerName + ".";
                else if (cause instanceof UnknownHostException) reason = "Không phân giải được địa chỉ " + providerName + ". Kiểm tra DNS và AI_API_URL.";
                else if (cause instanceof SocketTimeoutException) reason = providerName + " chưa phản hồi trong thời gian chờ. Kiểm tra AI_READ_TIMEOUT_MS.";
                else if (cause instanceof ConnectException) reason = "Không mở được kết nối tới " + providerName + ". Hãy khởi động dịch vụ và kiểm tra AI_API_URL.";
                cause = cause.getCause();
            }
            log.warn(providerName + " transport error: {}", error.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, reason);
        } catch (ResponseStatusException error) {
            throw error;
        } catch (Exception error) {
            log.warn(providerName + " response parse failed: {}", error.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Không đọc được phản hồi " + providerName + ".");
        }
    }
}
