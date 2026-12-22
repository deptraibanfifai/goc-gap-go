package com.smartmessenger.service;

import com.smartmessenger.dto.AiChatRequest;
import com.smartmessenger.dto.AiSummaryRequest;
import com.smartmessenger.model.AiMessage;
import com.smartmessenger.model.Message;
import com.smartmessenger.model.MessageType;
import com.smartmessenger.repository.AiMessageRepository;
import com.smartmessenger.repository.MessageRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class AiServiceTest {
    private static final String URL = "https://api.groq.com/openai/v1/chat/completions";
    private AiService service;
    private MockRestServiceServer server;

    @BeforeEach
    void setUp() {
        service = new AiService(null, null);
        ReflectionTestUtils.setField(service, "provider", "groq");
        ReflectionTestUtils.setField(service, "apiUrl", URL);
        ReflectionTestUtils.setField(service, "model", "openai/gpt-oss-120b");
        server = MockRestServiceServer.createServer((RestTemplate) ReflectionTestUtils.getField(service, "restTemplate"));
    }

    private AiChatRequest question() {
        AiChatRequest request = new AiChatRequest();
        request.setPrompt("Chào bạn");
        return request;
    }

    @Test
    void missingKeyShowsConfigurationError() {
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.chatWithAi(question(), 1L));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, error.getStatusCode());
        assertTrue(error.getReason().contains("GROQ_API_KEY"));
        server.verify();
    }

    @Test
    void chatUsesBearerAndGroqFormat() {
        ReflectionTestUtils.setField(service, "apiKey", "private-test-key");
        server.expect(requestTo(URL)).andExpect(header("Authorization", "Bearer private-test-key"))
                .andExpect(content().string(containsString("openai/gpt-oss-120b")))
                .andExpect(content().string(containsString("Chào bạn")))
                .andRespond(withSuccess("{\"choices\":[{\"message\":{\"content\":\"Xin chào!\"}}]}",
                        org.springframework.http.MediaType.APPLICATION_JSON));
        assertEquals("Xin chào!", service.chatWithAi(question(), 1L).getResponse());
        server.verify();
    }

    @Test
    void keyErrorDoesNotRevealSecret() {
        ReflectionTestUtils.setField(service, "apiKey", "private-test-key");
        server.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                .body("{\"error\":{\"message\":\"private-test-key invalid\"}}"));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.chatWithAi(question(), 1L));
        assertEquals(HttpStatus.BAD_GATEWAY, error.getStatusCode());
        assertFalse(error.getReason().contains("private-test-key"));
        server.verify();
    }

    private void ollama() {
        ReflectionTestUtils.setField(service, "provider", "ollama");
        ReflectionTestUtils.setField(service, "model", "qwen3:1.7b");
    }

    @Test
    void ollamaNeedsNoKeyAndUsesCompatiblePayload() {
        ollama();
        server.expect(requestTo(URL)).andExpect(headerDoesNotExist("Authorization"))
                .andExpect(jsonPath("$.model").value("qwen3:1.7b"))
                .andExpect(jsonPath("$.max_tokens").value(2048))
                .andExpect(jsonPath("$.stream").value(false))
                .andExpect(jsonPath("$.reasoning_effort").value("none"))
                .andRespond(withSuccess("{\"choices\":[{\"message\":{\"content\":\"Xin chào\"}}]}",
                        org.springframework.http.MediaType.APPLICATION_JSON));
        assertEquals("Xin chào", service.chatWithAi(question(), 1L).getResponse());
        server.verify();
    }

    @Test
    void missingOllamaModelExplainsPullCommand() {
        ollama();
        server.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.NOT_FOUND));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.chatWithAi(question(), 1L));
        assertTrue(error.getReason().contains("ollama pull qwen3:1.7b"));
        server.verify();
    }

    @Test
    void stoppedOllamaExplainsConnectionFailure() {
        ollama();
        server.expect(requestTo(URL)).andRespond(withException(new java.net.ConnectException("refused")));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.chatWithAi(question(), 1L));
        assertEquals(HttpStatus.GATEWAY_TIMEOUT, error.getStatusCode());
        assertTrue(error.getReason().contains("Ollama"));
        assertTrue(error.getReason().contains("AI_API_URL"));
        server.verify();
    }

    @Test
    void emptyOllamaAnswerIsRejected() {
        ollama();
        server.expect(requestTo(URL)).andRespond(withSuccess(
                "{\"choices\":[{\"message\":{\"content\":\"  \"}}]}", org.springframework.http.MediaType.APPLICATION_JSON));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.chatWithAi(question(), 1L));
        assertEquals(HttpStatus.BAD_GATEWAY, error.getStatusCode());
        assertTrue(error.getReason().contains("rỗng"));
        server.verify();
    }

    @Test
    void conversationAccessIsCheckedBeforeCallingProvider() {
        ChatService chats = mock(ChatService.class);
        AiService guarded = new AiService(mock(MessageRepository.class), chats);
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireMember(7L, 1L);
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireCanSend(7L, 1L);
        AiChatRequest chat = question(); chat.setConversationId(7L);
        AiSummaryRequest summary = new AiSummaryRequest(); summary.setConversationId(7L);
        assertThrows(ResponseStatusException.class, () -> guarded.chatWithAi(chat, 1L));
        assertThrows(ResponseStatusException.class, () -> guarded.summarizeConversation(summary, 1L));
        assertThrows(ResponseStatusException.class, () -> guarded.respondToMention(7L, 1L, 9L, "Hi"));
    }

    @Test
    void ollamaMentionPreservesSendPermissionAndContext() {
        MessageRepository repository = mock(MessageRepository.class);
        ChatService chats = mock(ChatService.class);
        AiService mention = new AiService(repository, chats);
        ReflectionTestUtils.setField(mention, "apiUrl", URL);
        ReflectionTestUtils.setField(mention, "model", "qwen3:1.7b");
        when(repository.findByConversationIdOrderByCreatedAtDesc(eq(7L), any()))
                .thenReturn(new PageImpl<>(List.of()));
        MockRestServiceServer mentionServer = MockRestServiceServer.createServer(
                (RestTemplate) ReflectionTestUtils.getField(mention, "restTemplate"));
        mentionServer.expect(requestTo(URL)).andRespond(withSuccess(
                "{\"choices\":[{\"message\":{\"content\":\"Chào bạn\"}}]}", org.springframework.http.MediaType.APPLICATION_JSON));
        assertEquals("Chào bạn", mention.respondToMention(7L, 1L, 9L, "Hi"));
        verify(chats).requireCanSend(7L, 1L);
        mentionServer.verify();
    }

    @Test
    void ollamaDraftKeepsWordLimitAndCorrection() {
        ollama();
        String draft = String.join(" ", java.util.Collections.nCopies(55, "chào"));
        server.expect(requestTo(URL)).andRespond(withSuccess(
                "{\"choices\":[{\"message\":{\"content\":\"Ngắn quá\"}}]}", org.springframework.http.MediaType.APPLICATION_JSON));
        server.expect(requestTo(URL)).andRespond(withSuccess(
                "{\"choices\":[{\"message\":{\"content\":\"" + draft + "\"}}]}", org.springframework.http.MediaType.APPLICATION_JSON));
        assertEquals(draft, service.draftCommunityPost("Kết bạn").getResponse());
        server.verify();
    }

    @Test
    void summaryUsesRecentTextChronologicallyAndSkipsFiles() {
        MessageRepository repository = mock(MessageRepository.class);
        ChatService chats = mock(ChatService.class);
        AiService summaryService = new AiService(repository, chats);
        ReflectionTestUtils.setField(summaryService, "provider", "ollama");
        ReflectionTestUtils.setField(summaryService, "apiUrl", URL);
        ReflectionTestUtils.setField(summaryService, "apiKey", "private-test-key");
        ReflectionTestUtils.setField(summaryService, "model", "openai/gpt-oss-120b");
        MockRestServiceServer summaryServer = MockRestServiceServer.createServer(
                (RestTemplate) ReflectionTestUtils.getField(summaryService, "restTemplate"));
        when(repository.findByConversationIdOrderByCreatedAtDesc(eq(7L), any()))
                .thenReturn(new PageImpl<>(List.of(
                        Message.builder().content("tin mới").messageType(MessageType.TEXT).build(),
                        Message.builder().content("file.png").messageType(MessageType.IMAGE).build(),
                        Message.builder().content("tin cũ").messageType(MessageType.TEXT).build())));
        summaryServer.expect(requestTo(URL))
                .andExpect(content().string(containsString("Thành viên: tin cũ\\nThành viên: tin mới")))
                .andExpect(content().string(not(containsString("file.png"))))
                .andRespond(withSuccess("{\"choices\":[{\"message\":{\"content\":\"Tóm tắt\"}}]}",
                        org.springframework.http.MediaType.APPLICATION_JSON));
        AiSummaryRequest request = new AiSummaryRequest();
        request.setConversationId(7L);
        assertEquals("Tóm tắt", summaryService.summarizeConversation(request, 1L).getResponse());
        verify(chats).requireMember(7L, 1L);
        summaryServer.verify();
    }

    @Test
    void chatPersistsAndReusesHistoryFromDatabase() {
        AiMessageRepository historyRepo = mock(AiMessageRepository.class);
        AiService historyService = new AiService(null, null, historyRepo);
        ReflectionTestUtils.setField(historyService, "provider", "ollama");
        ReflectionTestUtils.setField(historyService, "apiUrl", URL);
        ReflectionTestUtils.setField(historyService, "model", "qwen3:1.7b");
        MockRestServiceServer historyServer = MockRestServiceServer.createServer(
                (RestTemplate) ReflectionTestUtils.getField(historyService, "restTemplate"));

        when(historyRepo.findTop16ByUserIdOrderByCreatedAtDescIdDesc(9L)).thenReturn(List.of(
                AiMessage.builder().id(2L).userId(9L).role("assistant").content("Tôi nhớ tên bạn là Minh.").build(),
                AiMessage.builder().id(1L).userId(9L).role("user").content("Tôi tên Minh").build()));
        historyServer.expect(requestTo(URL))
                .andExpect(content().string(containsString("Tôi tên Minh")))
                .andExpect(content().string(containsString("Tôi nhớ tên bạn là Minh.")))
                .andExpect(content().string(containsString("Tôi tên gì?")))
                .andRespond(withSuccess("{\"choices\":[{\"message\":{\"content\":\"Bạn tên Minh.\"}}]}",
                        org.springframework.http.MediaType.APPLICATION_JSON));

        AiChatRequest req = new AiChatRequest();
        req.setPrompt("Tôi tên gì?");
        assertEquals("Bạn tên Minh.", historyService.chatWithAi(req, 9L).getResponse());

        verify(historyRepo, times(2)).save(any(AiMessage.class));
        historyService.clearHistory(9L);
        verify(historyRepo).deleteByUserId(9L);
        historyServer.verify();
    }
}
